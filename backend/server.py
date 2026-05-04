from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
import uuid
import secrets
import bcrypt
import jwt
import httpx
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Any
from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends, status
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# --------------------------------------------------------------------------------------
# Config & DB
# --------------------------------------------------------------------------------------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@hdbhelper.com")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin@123")
EMERGENT_AUTH_BASE = os.environ.get("EMERGENT_AUTH_BASE", "https://demobackend.emergentagent.com")
JWT_ALG = "HS256"
ACCESS_TOKEN_TTL_MIN = 60 * 24 * 7  # 7 days for mobile

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("hdb")

app = FastAPI(title="HDB-Helper API", version="1.0.0")
api = APIRouter(prefix="/api")


# --------------------------------------------------------------------------------------
# Password & JWT helpers
# --------------------------------------------------------------------------------------
def hash_password(pwd: str) -> str:
    return bcrypt.hashpw(pwd.encode(), bcrypt.gensalt()).decode()


def verify_password(pwd: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pwd.encode(), hashed.encode())
    except Exception:
        return False


def create_access_token(user_id: str, email: str, kind: str = "access") -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": kind,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_TTL_MIN),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


# --------------------------------------------------------------------------------------
# Auth dependency
# --------------------------------------------------------------------------------------
async def get_current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    token = None
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    # Try JWT first
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        # Fall back to Emergent session token
        session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if not session:
            raise HTTPException(status_code=401, detail="Invalid token")
        expires_at = session.get("expires_at")
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at and expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at and expires_at < now_utc():
            raise HTTPException(status_code=401, detail="Session expired")
        user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user


# --------------------------------------------------------------------------------------
# Pydantic models
# --------------------------------------------------------------------------------------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    phone: Optional[str] = None
    pin: Optional[str] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class LoginPinIn(BaseModel):
    identifier: str  # email or phone
    pin: str = Field(min_length=4, max_length=8)


class SetPinIn(BaseModel):
    pin: str = Field(min_length=4, max_length=8)
    phone: Optional[str] = None


class GoogleSessionIn(BaseModel):
    session_id: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class CustomerIn(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    notes: Optional[str] = None
    avatar: Optional[str] = None


class CustomerMemberIn(BaseModel):
    name: str
    relation: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[str] = None  # ISO


class ProductIn(BaseModel):
    name: str
    sku: Optional[str] = None
    price: float
    category_id: Optional[str] = None
    stock: int = 0
    image: Optional[str] = None


class CategoryIn(BaseModel):
    name: str
    icon: Optional[str] = None


class OrderItemIn(BaseModel):
    product_id: str
    name: str
    price: float
    qty: int


class OrderIn(BaseModel):
    customer_id: str
    items: List[OrderItemIn]
    notes: Optional[str] = None
    type: str = "standard"  # or "quick"


class OrderUpdateIn(BaseModel):
    status: Optional[str] = None  # pending, confirmed, fulfilled, cancelled
    notes: Optional[str] = None


class ReminderIn(BaseModel):
    customer_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    remind_at: str  # ISO
    channel: str = "push"  # push, email, sms
    repeat: Optional[str] = None  # daily, weekly, monthly, none


class EventIn(BaseModel):
    title: str
    description: Optional[str] = None
    customer_id: Optional[str] = None
    start_at: str
    end_at: Optional[str] = None
    location: Optional[str] = None
    color: Optional[str] = None


class PushTokenIn(BaseModel):
    token: str
    platform: Optional[str] = None
    device_name: Optional[str] = None


class UploadIn(BaseModel):
    name: str
    mime: str
    data: str  # base64


# --------------------------------------------------------------------------------------
# Auth routes
# --------------------------------------------------------------------------------------
@api.get("/")
async def root():
    return {"message": "HDB-Helper API", "version": "1.0.0", "time": iso(now_utc())}


@api.post("/auth/register", response_model=TokenOut)
async def register(body: RegisterIn):
    email = body.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    doc = {
        "user_id": user_id,
        "email": email,
        "name": body.name,
        "phone": body.phone,
        "password_hash": hash_password(body.password),
        "pin_hash": hash_password(body.pin) if body.pin else None,
        "role": "user",
        "provider": "local",
        "picture": None,
        "created_at": now_utc(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email)
    user_out = {k: v for k, v in doc.items() if k != "password_hash"}
    user_out["created_at"] = iso(user_out["created_at"])
    return {"access_token": token, "token_type": "bearer", "user": user_out}


@api.post("/auth/login", response_model=TokenOut)
async def login(body: LoginIn):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["user_id"], email)
    user_out = {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user.get("name"),
        "role": user.get("role", "user"),
        "provider": user.get("provider", "local"),
        "picture": user.get("picture"),
        "created_at": iso(user.get("created_at")),
    }
    return {"access_token": token, "token_type": "bearer", "user": user_out}


@api.post("/auth/login-pin", response_model=TokenOut)
async def login_pin(body: LoginPinIn):
    ident = body.identifier.strip().lower()
    user = await db.users.find_one({"$or": [{"email": ident}, {"phone": body.identifier.strip()}, {"phone": ident}]})
    if not user or not user.get("pin_hash") or not verify_password(body.pin, user["pin_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token(user["user_id"], user["email"])
    user_out = {
        "user_id": user["user_id"], "email": user["email"], "name": user.get("name"),
        "phone": user.get("phone"), "role": user.get("role", "user"),
        "provider": user.get("provider", "local"), "picture": user.get("picture"),
        "created_at": iso(user.get("created_at")),
    }
    return {"access_token": token, "token_type": "bearer", "user": user_out}


@api.post("/auth/set-pin")
async def set_pin(body: SetPinIn, user=Depends(get_current_user)):
    upd = {"pin_hash": hash_password(body.pin)}
    if body.phone is not None:
        upd["phone"] = body.phone
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": upd})
    return {"ok": True}


@api.post("/auth/google/session", response_model=TokenOut)
async def google_session(body: GoogleSessionIn):
    """Exchange an Emergent session_id for an authenticated user + JWT."""
    async with httpx.AsyncClient(timeout=15) as cx:
        r = await cx.get(
            f"{EMERGENT_AUTH_BASE}/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": body.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google session")
    data = r.json()
    email = data["email"].lower()
    name = data.get("name", "")
    picture = data.get("picture")
    session_token = data["session_token"]

    user = await db.users.find_one({"email": email})
    if not user:
        user_id = f"usr_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "role": "user",
            "provider": "google",
            "picture": picture,
            "created_at": now_utc(),
        })
    else:
        user_id = user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture, "provider": user.get("provider", "google")}},
        )

    # Persist Emergent session token (allows future bearer auth)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": now_utc() + timedelta(days=7),
        "created_at": now_utc(),
    })

    # Issue our own JWT (preferred for mobile)
    jwt_token = create_access_token(user_id, email)
    user_out = {
        "user_id": user_id,
        "email": email,
        "name": name,
        "role": "user",
        "provider": "google",
        "picture": picture,
    }
    return {"access_token": jwt_token, "token_type": "bearer", "user": user_out}


@api.get("/auth/me")
async def auth_me(user=Depends(get_current_user)):
    if isinstance(user.get("created_at"), datetime):
        user["created_at"] = iso(user["created_at"])
    return user


@api.post("/auth/logout")
async def logout(user=Depends(get_current_user)):
    return {"ok": True}


# --------------------------------------------------------------------------------------
# Customers
# --------------------------------------------------------------------------------------
@api.get("/customer")
async def list_customers(q: Optional[str] = None, user=Depends(get_current_user)):
    flt: dict = {"owner_id": user["user_id"]}
    if q:
        flt["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"phone": {"$regex": q}}]
    items = await db.customers.find(flt, {"_id": 0}).sort("created_at", -1).to_list(500)
    for it in items:
        it["created_at"] = iso(it.get("created_at"))
    return items


@api.post("/customer")
async def create_customer(body: CustomerIn, user=Depends(get_current_user)):
    cid = f"cus_{uuid.uuid4().hex[:12]}"
    doc = {
        "customer_id": cid,
        "owner_id": user["user_id"],
        **body.dict(),
        "created_at": now_utc(),
    }
    await db.customers.insert_one(doc)
    doc.pop("_id", None)
    doc["created_at"] = iso(doc["created_at"])
    return doc


@api.get("/customer/{customer_id}")
async def get_customer(customer_id: str, user=Depends(get_current_user)):
    c = await db.customers.find_one({"customer_id": customer_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Customer not found")
    c["created_at"] = iso(c.get("created_at"))
    members = await db.customer_members.find({"customer_id": customer_id}, {"_id": 0}).to_list(200)
    c["members"] = members
    return c


@api.put("/customer/{customer_id}")
async def update_customer(customer_id: str, body: CustomerIn, user=Depends(get_current_user)):
    res = await db.customers.update_one(
        {"customer_id": customer_id, "owner_id": user["user_id"]},
        {"$set": body.dict()},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.delete("/customer/{customer_id}")
async def delete_customer(customer_id: str, user=Depends(get_current_user)):
    await db.customers.delete_one({"customer_id": customer_id, "owner_id": user["user_id"]})
    await db.customer_members.delete_many({"customer_id": customer_id})
    return {"ok": True}


@api.get("/customer/{customer_id}/members")
async def list_members(customer_id: str, user=Depends(get_current_user)):
    return await db.customer_members.find({"customer_id": customer_id}, {"_id": 0}).to_list(200)


@api.post("/customer/{customer_id}/members")
async def add_member(customer_id: str, body: CustomerMemberIn, user=Depends(get_current_user)):
    mid = f"mem_{uuid.uuid4().hex[:12]}"
    doc = {"member_id": mid, "customer_id": customer_id, **body.dict(), "created_at": now_utc()}
    await db.customer_members.insert_one(doc)
    doc.pop("_id", None)
    doc["created_at"] = iso(doc["created_at"])
    return doc


@api.delete("/customer/{customer_id}/members/{member_id}")
async def del_member(customer_id: str, member_id: str, user=Depends(get_current_user)):
    await db.customer_members.delete_one({"member_id": member_id})
    return {"ok": True}


# --------------------------------------------------------------------------------------
# Categories & Products
# --------------------------------------------------------------------------------------
@api.get("/categories")
async def list_categories(user=Depends(get_current_user)):
    return await db.categories.find({}, {"_id": 0}).to_list(200)


@api.post("/categories")
async def create_category(body: CategoryIn, user=Depends(get_current_user)):
    doc = {"category_id": f"cat_{uuid.uuid4().hex[:8]}", **body.dict()}
    await db.categories.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/product")
async def list_products(category_id: Optional[str] = None, q: Optional[str] = None, user=Depends(get_current_user)):
    flt: dict = {}
    if category_id:
        flt["category_id"] = category_id
    if q:
        flt["name"] = {"$regex": q, "$options": "i"}
    return await db.products.find(flt, {"_id": 0}).to_list(500)


@api.post("/product")
async def create_product(body: ProductIn, user=Depends(get_current_user)):
    doc = {"product_id": f"prd_{uuid.uuid4().hex[:8]}", **body.dict()}
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc


# --------------------------------------------------------------------------------------
# Orders
# --------------------------------------------------------------------------------------
def _calc_total(items: List[dict]) -> float:
    return round(sum((i["price"] * i["qty"]) for i in items), 2)


@api.get("/order")
async def list_orders(status_f: Optional[str] = None, user=Depends(get_current_user)):
    flt: dict = {"owner_id": user["user_id"]}
    if status_f:
        flt["status"] = status_f
    items = await db.orders.find(flt, {"_id": 0}).sort("created_at", -1).to_list(500)
    for it in items:
        it["created_at"] = iso(it.get("created_at"))
    return items


@api.post("/order")
async def create_order(body: OrderIn, user=Depends(get_current_user)):
    cust = await db.customers.find_one({"customer_id": body.customer_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not cust:
        raise HTTPException(404, "Customer not found")
    items = [i.dict() for i in body.items]
    total = _calc_total(items)
    oid = f"ord_{uuid.uuid4().hex[:10]}"
    doc = {
        "order_id": oid,
        "owner_id": user["user_id"],
        "customer_id": body.customer_id,
        "customer_name": cust.get("name"),
        "items": items,
        "total": total,
        "status": "pending",
        "type": body.type,
        "notes": body.notes,
        "created_at": now_utc(),
    }
    await db.orders.insert_one(doc)
    doc.pop("_id", None)
    doc["created_at"] = iso(doc["created_at"])
    return doc


@api.get("/order/{order_id}")
async def get_order(order_id: str, user=Depends(get_current_user)):
    o = await db.orders.find_one({"order_id": order_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not o:
        raise HTTPException(404, "Order not found")
    o["created_at"] = iso(o.get("created_at"))
    return o


@api.put("/order/{order_id}")
async def update_order(order_id: str, body: OrderUpdateIn, user=Depends(get_current_user)):
    upd = {k: v for k, v in body.dict().items() if v is not None}
    if not upd:
        return {"ok": True}
    res = await db.orders.update_one({"order_id": order_id, "owner_id": user["user_id"]}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(404, "Order not found")
    if upd.get("status") == "confirmed":
        await db.notifications.insert_one({
            "notification_id": f"ntf_{uuid.uuid4().hex[:10]}",
            "owner_id": user["user_id"],
            "title": "Order Confirmed",
            "body": f"Order {order_id} has been confirmed.",
            "type": "order",
            "ref_id": order_id,
            "read": False,
            "created_at": now_utc(),
        })
    return {"ok": True}


@api.post("/order/{order_id}/confirm")
async def confirm_order(order_id: str, user=Depends(get_current_user)):
    return await update_order(order_id, OrderUpdateIn(status="confirmed"), user)


# --------------------------------------------------------------------------------------
# Reminders
# --------------------------------------------------------------------------------------
@api.get("/reminders")
async def list_reminders(user=Depends(get_current_user)):
    items = await db.reminders.find({"owner_id": user["user_id"]}, {"_id": 0}).sort("remind_at", 1).to_list(500)
    return items


@api.get("/reminders/upcoming")
async def upcoming_reminders(user=Depends(get_current_user)):
    now_iso = now_utc().isoformat()
    items = await db.reminders.find(
        {"owner_id": user["user_id"], "remind_at": {"$gte": now_iso}},
        {"_id": 0},
    ).sort("remind_at", 1).to_list(50)
    return items


@api.post("/reminders")
async def create_reminder(body: ReminderIn, user=Depends(get_current_user)):
    rid = f"rem_{uuid.uuid4().hex[:10]}"
    doc = {
        "reminder_id": rid,
        "owner_id": user["user_id"],
        **body.dict(),
        "active": True,
        "created_at": now_utc(),
    }
    await db.reminders.insert_one(doc)
    doc.pop("_id", None)
    doc["created_at"] = iso(doc["created_at"])
    return doc


@api.put("/reminders/{reminder_id}")
async def update_reminder(reminder_id: str, body: ReminderIn, user=Depends(get_current_user)):
    res = await db.reminders.update_one(
        {"reminder_id": reminder_id, "owner_id": user["user_id"]},
        {"$set": body.dict()},
    )
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.delete("/reminders/{reminder_id}")
async def delete_reminder(reminder_id: str, user=Depends(get_current_user)):
    await db.reminders.delete_one({"reminder_id": reminder_id, "owner_id": user["user_id"]})
    return {"ok": True}


# --------------------------------------------------------------------------------------
# Notifications
# --------------------------------------------------------------------------------------
@api.get("/notifications")
async def list_notifications(user=Depends(get_current_user)):
    items = await db.notifications.find({"owner_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    for it in items:
        it["created_at"] = iso(it.get("created_at"))
    return items


@api.post("/notifications/{notification_id}/read")
async def mark_read(notification_id: str, user=Depends(get_current_user)):
    await db.notifications.update_one(
        {"notification_id": notification_id, "owner_id": user["user_id"]}, {"$set": {"read": True}}
    )
    return {"ok": True}


@api.post("/notifications/read-all")
async def mark_all_read(user=Depends(get_current_user)):
    await db.notifications.update_many({"owner_id": user["user_id"]}, {"$set": {"read": True}})
    return {"ok": True}


@api.post("/notifications/push-token")
async def register_push_token(body: PushTokenIn, user=Depends(get_current_user)):
    await db.push_tokens.update_one(
        {"user_id": user["user_id"], "token": body.token},
        {"$set": {
            "user_id": user["user_id"], "token": body.token,
            "platform": body.platform, "device_name": body.device_name,
            "updated_at": now_utc(),
        }},
        upsert=True,
    )
    return {"ok": True}


# --------------------------------------------------------------------------------------
# Events (Calendar)
# --------------------------------------------------------------------------------------
@api.get("/events")
async def list_events(start: Optional[str] = None, end: Optional[str] = None, user=Depends(get_current_user)):
    flt: dict = {"owner_id": user["user_id"]}
    if start and end:
        flt["start_at"] = {"$gte": start, "$lte": end}
    items = await db.events.find(flt, {"_id": 0}).sort("start_at", 1).to_list(500)
    return items


@api.post("/events")
async def create_event(body: EventIn, user=Depends(get_current_user)):
    eid = f"evt_{uuid.uuid4().hex[:10]}"
    doc = {"event_id": eid, "owner_id": user["user_id"], **body.dict(), "created_at": now_utc()}
    await db.events.insert_one(doc)
    doc.pop("_id", None)
    doc["created_at"] = iso(doc["created_at"])
    return doc


@api.delete("/events/{event_id}")
async def delete_event(event_id: str, user=Depends(get_current_user)):
    await db.events.delete_one({"event_id": event_id, "owner_id": user["user_id"]})
    return {"ok": True}


# --------------------------------------------------------------------------------------
# Upload (base64)
# --------------------------------------------------------------------------------------
@api.post("/upload")
async def upload_file(body: UploadIn, user=Depends(get_current_user)):
    fid = f"upl_{uuid.uuid4().hex[:10]}"
    doc = {"upload_id": fid, "owner_id": user["user_id"], **body.dict(), "created_at": now_utc()}
    await db.uploads.insert_one(doc)
    return {"upload_id": fid, "data_url": f"data:{body.mime};base64,{body.data}"}


# --------------------------------------------------------------------------------------
# Dashboard summary
# --------------------------------------------------------------------------------------
@api.get("/dashboard/summary")
async def dashboard_summary(user=Depends(get_current_user)):
    uid = user["user_id"]
    today = now_utc().replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow = today + timedelta(days=1)
    customer_count = await db.customers.count_documents({"owner_id": uid})
    today_orders = await db.orders.count_documents(
        {"owner_id": uid, "created_at": {"$gte": today, "$lt": tomorrow}}
    )
    pending_orders = await db.orders.count_documents({"owner_id": uid, "status": "pending"})
    upcoming_count = await db.reminders.count_documents(
        {"owner_id": uid, "remind_at": {"$gte": now_utc().isoformat()}}
    )
    revenue_today_cur = db.orders.find(
        {"owner_id": uid, "created_at": {"$gte": today, "$lt": tomorrow}}, {"_id": 0, "total": 1}
    )
    revenue_today = 0.0
    async for o in revenue_today_cur:
        revenue_today += float(o.get("total") or 0)

    recent_customers = await db.customers.find({"owner_id": uid}, {"_id": 0}).sort("created_at", -1).limit(5).to_list(5)
    for c in recent_customers:
        c["created_at"] = iso(c.get("created_at"))
    upcoming = await db.reminders.find(
        {"owner_id": uid, "remind_at": {"$gte": now_utc().isoformat()}},
        {"_id": 0},
    ).sort("remind_at", 1).limit(5).to_list(5)

    return {
        "metrics": {
            "customers": customer_count,
            "today_orders": today_orders,
            "pending_orders": pending_orders,
            "upcoming_reminders": upcoming_count,
            "revenue_today": round(revenue_today, 2),
        },
        "recent_customers": recent_customers,
        "upcoming_reminders": upcoming,
    }


# --------------------------------------------------------------------------------------
# Seeds & startup
# --------------------------------------------------------------------------------------
async def seed():
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.customers.create_index([("owner_id", 1)])
    await db.orders.create_index([("owner_id", 1), ("created_at", -1)])
    await db.reminders.create_index([("owner_id", 1), ("remind_at", 1)])
    await db.events.create_index([("owner_id", 1), ("start_at", 1)])
    await db.notifications.create_index([("owner_id", 1), ("created_at", -1)])

    # Admin user
    admin_email = ADMIN_EMAIL.lower()
    admin = await db.users.find_one({"email": admin_email})
    if not admin:
        await db.users.insert_one({
            "user_id": "usr_admin000001",
            "email": admin_email,
            "name": "HDB Admin",
            "password_hash": hash_password(ADMIN_PASSWORD),
            "role": "admin",
            "provider": "local",
            "picture": None,
            "created_at": now_utc(),
        })
    else:
        if not verify_password(ADMIN_PASSWORD, admin.get("password_hash", "")):
            await db.users.update_one(
                {"user_id": admin["user_id"]},
                {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}},
            )

    admin_doc = await db.users.find_one({"email": admin_email}, {"_id": 0})
    admin_id = admin_doc["user_id"]

    # Additional named user (idempotent)
    extra_email = "sangalvikas@yahoo.in"
    extra = await db.users.find_one({"email": extra_email})
    if not extra:
        await db.users.insert_one({
            "user_id": "usr_sangalvikas",
            "email": extra_email,
            "name": "Vikas Sangal",
            "phone": None,
            "password_hash": hash_password("123456"),
            "pin_hash": hash_password("123456"),
            "role": "user",
            "provider": "local",
            "picture": None,
            "created_at": now_utc(),
        })
    else:
        upd = {}
        if not verify_password("123456", extra.get("password_hash", "")):
            upd["password_hash"] = hash_password("123456")
        if not extra.get("pin_hash") or not verify_password("123456", extra.get("pin_hash", "")):
            upd["pin_hash"] = hash_password("123456")
        if upd:
            await db.users.update_one({"user_id": extra["user_id"]}, {"$set": upd})

    # Categories & products
    if await db.categories.count_documents({}) == 0:
        cats = [
            {"category_id": "cat_food", "name": "Food", "icon": "shopping-bag"},
            {"category_id": "cat_drink", "name": "Drinks", "icon": "coffee"},
            {"category_id": "cat_serv", "name": "Services", "icon": "briefcase"},
        ]
        await db.categories.insert_many(cats)
        await db.products.insert_many([
            {"product_id": "prd_001", "name": "Premium Package", "sku": "PP-001", "price": 199.0, "category_id": "cat_serv", "stock": 100},
            {"product_id": "prd_002", "name": "Standard Package", "sku": "SP-002", "price": 99.0, "category_id": "cat_serv", "stock": 200},
            {"product_id": "prd_003", "name": "Coffee Set", "sku": "CS-003", "price": 24.5, "category_id": "cat_drink", "stock": 50},
            {"product_id": "prd_004", "name": "Lunch Combo", "sku": "LC-004", "price": 18.0, "category_id": "cat_food", "stock": 80},
            {"product_id": "prd_005", "name": "Snack Pack", "sku": "SN-005", "price": 8.5, "category_id": "cat_food", "stock": 120},
        ])

    # Sample customers for admin
    if await db.customers.count_documents({"owner_id": admin_id}) == 0:
        sample_customers = [
            {"customer_id": "cus_alpha0001", "owner_id": admin_id, "name": "Alice Tan", "phone": "+65 9123 4567", "email": "alice@example.com", "city": "Singapore", "address": "Block 123 Bishan St 12", "created_at": now_utc()},
            {"customer_id": "cus_beta00002", "owner_id": admin_id, "name": "Benjamin Lee", "phone": "+65 9876 5432", "email": "ben@example.com", "city": "Singapore", "address": "10 Orchard Rd", "created_at": now_utc()},
            {"customer_id": "cus_gamma0003", "owner_id": admin_id, "name": "Cheryl Ng", "phone": "+65 8123 4567", "email": "cheryl@example.com", "city": "Singapore", "address": "55 Tampines Ave", "created_at": now_utc()},
        ]
        await db.customers.insert_many(sample_customers)

        await db.customer_members.insert_many([
            {"member_id": "mem_001", "customer_id": "cus_alpha0001", "name": "Daniel Tan", "relation": "Spouse", "phone": "+65 9000 1111", "created_at": now_utc()},
            {"member_id": "mem_002", "customer_id": "cus_alpha0001", "name": "Ella Tan", "relation": "Child", "dob": "2015-04-22", "created_at": now_utc()},
        ])

        await db.orders.insert_many([
            {
                "order_id": "ord_demo00001", "owner_id": admin_id,
                "customer_id": "cus_alpha0001", "customer_name": "Alice Tan",
                "items": [{"product_id": "prd_001", "name": "Premium Package", "price": 199.0, "qty": 1}],
                "total": 199.0, "status": "pending", "type": "standard",
                "notes": "Deliver this week", "created_at": now_utc(),
            },
            {
                "order_id": "ord_demo00002", "owner_id": admin_id,
                "customer_id": "cus_beta00002", "customer_name": "Benjamin Lee",
                "items": [{"product_id": "prd_004", "name": "Lunch Combo", "price": 18.0, "qty": 3}],
                "total": 54.0, "status": "confirmed", "type": "quick",
                "created_at": now_utc(),
            },
        ])

        soon = (now_utc() + timedelta(days=2)).isoformat()
        next_week = (now_utc() + timedelta(days=7)).isoformat()
        await db.reminders.insert_many([
            {"reminder_id": "rem_001", "owner_id": admin_id, "customer_id": "cus_alpha0001", "title": "Follow up with Alice", "description": "Renewal offer", "remind_at": soon, "channel": "push", "repeat": None, "active": True, "created_at": now_utc()},
            {"reminder_id": "rem_002", "owner_id": admin_id, "customer_id": "cus_beta00002", "title": "Birthday: Ben", "description": "Send greeting", "remind_at": next_week, "channel": "push", "repeat": "yearly", "active": True, "created_at": now_utc()},
        ])

        await db.events.insert_many([
            {"event_id": "evt_001", "owner_id": admin_id, "title": "Client Meeting - Alice", "customer_id": "cus_alpha0001", "start_at": (now_utc() + timedelta(days=1)).isoformat(), "end_at": (now_utc() + timedelta(days=1, hours=1)).isoformat(), "location": "HQ Office", "color": "#0055FF", "created_at": now_utc()},
            {"event_id": "evt_002", "owner_id": admin_id, "title": "Team Standup", "start_at": (now_utc() + timedelta(days=2)).isoformat(), "color": "#10B981", "created_at": now_utc()},
        ])

        await db.notifications.insert_many([
            {"notification_id": "ntf_001", "owner_id": admin_id, "title": "Welcome to HDB-Helper", "body": "Your account is ready.", "type": "system", "read": False, "created_at": now_utc()},
            {"notification_id": "ntf_002", "owner_id": admin_id, "title": "New order placed", "body": "Order ord_demo00001 placed for Alice Tan.", "type": "order", "ref_id": "ord_demo00001", "read": False, "created_at": now_utc()},
        ])


@app.on_event("startup")
async def on_startup():
    try:
        await seed()
        logger.info("Seed complete")
    except Exception as e:
        logger.exception("Seed failed: %s", e)


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


# --------------------------------------------------------------------------------------
# Global error handler
# --------------------------------------------------------------------------------------
@app.exception_handler(Exception)
async def all_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    logger.exception("Unhandled error")
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
