# HDB-Helper Mobile App — PRD

## Overview
React Native + Expo SDK 54 + TypeScript mobile app migrated from an Angular HDB-Helper web frontend. Customer & order management for field/sales users.

## Stack
- **Frontend**: Expo Router, Zustand (auth), TanStack Query (server state), axios (HTTP), expo-secure-store (token), expo-notifications, expo-web-browser (Google), date-fns.
- **Backend**: FastAPI + MongoDB (motor). JWT (PyJWT, bcrypt) + Emergent Google OAuth bridge.

## Features Delivered (v1)
1. Auth: Email/password (JWT) + Emergent Google login + persistent session.
2. Dashboard: KPIs (customers, today's orders, pending, revenue, upcoming reminders), quick actions, recent customers, upcoming reminders.
3. Customer management: list, search, create, edit, delete.
4. Customer member management: add/remove members under each customer.
5. Place Order (multi-product with quantity controls) and Quick Order (same composer).
6. Order details: view items, total, status; confirm / fulfil / cancel.
7. Event Calendar: monthly grid, day selection, events list, dot indicators.
8. Reminder Settings + Engine: create reminders with channel & repeat; schedules a local notification on device.
9. Upcoming reminders surfaced on dashboard + reminders screen.
10. Notification log: list with mark-as-read, mark-all-read, unread badge.
11. Toast/alert system (success/error/info/warning) with global viewport.
12. Tab navigation + stack screens, loading/error/empty states everywhere, global 401 -> logout interceptor.
13. Push notification token registration (Expo Push) when user authenticates on a real device.

## API Surface (all under `/api`)
- `/auth/{login,register,me,logout,google/session}`
- `/customer`, `/customer/:id`, `/customer/:id/members[/:mid]`
- `/categories`, `/product`
- `/order`, `/order/:id`, `/order/:id/confirm`
- `/reminders`, `/reminders/upcoming`
- `/events`
- `/notifications`, `/notifications/:id/read`, `/notifications/read-all`, `/notifications/push-token`
- `/upload` (base64)
- `/dashboard/summary`

## Build & Run
- Backend: `uvicorn server:app --host 0.0.0.0 --port 8001 --reload` (auto-supervised). Mongo at `MONGO_URL`.
- Frontend: `yarn start` from `/app/frontend` (auto-supervised). Open in Expo Go / web preview.

## Release Checklist (Android Play Store)
1. `expo prebuild` and configure `app.json` (icon, package, version code).
2. Set `expo.android.permissions`: NOTIFICATIONS, INTERNET.
3. Configure EAS project + push notifications credentials.
4. `eas build -p android --profile production` and submit AAB.
5. Add privacy policy URL, content rating, store listing assets.

## Next Iteration
- Native date/time picker for reminders, image upload UI for customer avatars, offline cache via AsyncStorage, role-based admin views, refresh-token rotation.
