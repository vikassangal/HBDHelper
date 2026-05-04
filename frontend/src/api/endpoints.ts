import { apiGet, apiPost, apiPut, apiDelete } from './client';

// ---- Types ----
export interface User { user_id: string; email: string; name: string; role: string; provider: string; picture?: string | null; created_at?: string; }
export interface Customer { customer_id: string; name: string; phone?: string; email?: string; address?: string; city?: string; notes?: string; avatar?: string; created_at?: string; members?: CustomerMember[]; }
export interface CustomerMember { member_id: string; customer_id: string; name: string; relation?: string; phone?: string; dob?: string; }
export interface Product { product_id: string; name: string; sku?: string; price: number; category_id?: string; stock?: number; image?: string; }
export interface Category { category_id: string; name: string; icon?: string; }
export interface OrderItem { product_id: string; name: string; price: number; qty: number; }
export interface Order { order_id: string; customer_id: string; customer_name: string; items: OrderItem[]; total: number; status: 'pending'|'confirmed'|'fulfilled'|'cancelled'; type: 'standard'|'quick'; notes?: string; created_at?: string; }
export interface Reminder { reminder_id: string; customer_id?: string; title: string; description?: string; remind_at: string; channel: string; repeat?: string | null; active?: boolean; }
export interface AppEvent { event_id: string; title: string; description?: string; customer_id?: string; start_at: string; end_at?: string; location?: string; color?: string; }
export interface Notice { notification_id: string; title: string; body?: string; type: string; ref_id?: string; read: boolean; created_at?: string; }
export interface DashboardSummary {
  metrics: { customers: number; today_orders: number; pending_orders: number; upcoming_reminders: number; revenue_today: number };
  recent_customers: Customer[];
  upcoming_reminders: Reminder[];
}

// ---- Auth ----
export const authApi = {
  loginEmail: (email: string, password: string) => apiPost<{ access_token: string; user: User }>('/auth/login', { email, password }),
  loginPin: (identifier: string, pin: string) => apiPost<{ access_token: string; user: User }>('/auth/login-pin', { identifier, pin }),
  register: (email: string, password: string, name: string) => apiPost<{ access_token: string; user: User }>('/auth/register', { email, password, name }),
  googleSession: (session_id: string) => apiPost<{ access_token: string; user: User }>('/auth/google/session', { session_id }),
  me: () => apiGet<User>('/auth/me'),
  logout: () => apiPost('/auth/logout'),
};

// ---- Customers ----
export const customerApi = {
  list: (q?: string) => apiGet<Customer[]>('/customer', { params: q ? { q } : {} }),
  get: (id: string) => apiGet<Customer>(`/customer/${id}`),
  create: (data: Partial<Customer>) => apiPost<Customer>('/customer', data),
  update: (id: string, data: Partial<Customer>) => apiPut(`/customer/${id}`, data),
  remove: (id: string) => apiDelete(`/customer/${id}`),
  addMember: (id: string, data: Partial<CustomerMember>) => apiPost<CustomerMember>(`/customer/${id}/members`, data),
  delMember: (id: string, mid: string) => apiDelete(`/customer/${id}/members/${mid}`),
};

// ---- Products / Categories ----
export const productApi = {
  list: (params?: { category_id?: string; q?: string }) => apiGet<Product[]>('/product', { params }),
  create: (data: Partial<Product>) => apiPost<Product>('/product', data),
};
export const categoryApi = {
  list: () => apiGet<Category[]>('/categories'),
  create: (data: Partial<Category>) => apiPost<Category>('/categories', data),
};

// ---- Orders ----
export const orderApi = {
  list: (status?: string) => apiGet<Order[]>('/order', { params: status ? { status_f: status } : {} }),
  get: (id: string) => apiGet<Order>(`/order/${id}`),
  create: (data: { customer_id: string; items: OrderItem[]; notes?: string; type?: string }) => apiPost<Order>('/order', data),
  update: (id: string, data: { status?: string; notes?: string }) => apiPut(`/order/${id}`, data),
  confirm: (id: string) => apiPost(`/order/${id}/confirm`),
};

// ---- Reminders ----
export const reminderApi = {
  list: () => apiGet<Reminder[]>('/reminders'),
  upcoming: () => apiGet<Reminder[]>('/reminders/upcoming'),
  create: (data: Partial<Reminder>) => apiPost<Reminder>('/reminders', data),
  update: (id: string, data: Partial<Reminder>) => apiPut(`/reminders/${id}`, data),
  remove: (id: string) => apiDelete(`/reminders/${id}`),
};

// ---- Events ----
export const eventApi = {
  list: (start?: string, end?: string) => apiGet<AppEvent[]>('/events', { params: { start, end } }),
  create: (data: Partial<AppEvent>) => apiPost<AppEvent>('/events', data),
  remove: (id: string) => apiDelete(`/events/${id}`),
};

// ---- Notifications ----
export const notificationApi = {
  list: () => apiGet<Notice[]>('/notifications'),
  markRead: (id: string) => apiPost(`/notifications/${id}/read`),
  markAllRead: () => apiPost('/notifications/read-all'),
  registerPushToken: (token: string, platform?: string, device_name?: string) =>
    apiPost('/notifications/push-token', { token, platform, device_name }),
};

// ---- Dashboard ----
export const dashboardApi = {
  summary: () => apiGet<DashboardSummary>('/dashboard/summary'),
};

// ---- Upload ----
export const uploadApi = {
  upload: (name: string, mime: string, data: string) => apiPost<{ upload_id: string; data_url: string }>('/upload', { name, mime, data }),
};
