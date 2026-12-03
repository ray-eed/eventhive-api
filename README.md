# EventHive API

A modular backend API for **EventHive** — an event management and ticket booking platform built with **Node.js**, **TypeScript**, **Express 5**, **PostgreSQL**, and native **`pg` (`Pool`)** parameterized SQL queries.

## Live Deployment & Links

- **Live API URL:** `https://eventhive-api-liart.vercel.app/`
- **Interview Video:** `https://drive.google.com/drive/folders/1EGF_OWAK8mopynhq-NGuT7B0-Dpyl-4c?usp=sharing`

## Tech Stack

- **Runtime:** Node.js (22.x / 24.x LTS)
- **Language:** TypeScript (`strict: true`)
- **Framework:** Express 5
- **Database:** PostgreSQL (NeonDB) via `pg` (`Pool`) with raw parameterized SQL (`$1`, `$2`, ...)
- **Authentication & Security:** `bcrypt`, `jsonwebtoken`, `dotenv`

## Project Structure

```text
├── package.json
├── tsconfig.json
├── .env.example
└── src/
    ├── app.ts
    ├── server.ts
    ├── types/
    │   ├── express.d.ts
    │   └── index.ts
    ├── config/
    │   ├── db.ts
    │   └── env.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   └── error.middleware.ts
    ├── utils/
    │   ├── AppError.ts
    │   ├── sendResponse.ts
    │   └── validation.ts
    └── modules/
        ├── auth/
        │   ├── auth.controller.ts
        │   ├── auth.interface.ts
        │   ├── auth.route.ts
        │   └── auth.service.ts
        ├── event/
        │   ├── event.controller.ts
        │   ├── event.interface.ts
        │   ├── event.route.ts
        │   └── event.service.ts
        └── booking/
            ├── booking.controller.ts
            ├── booking.interface.ts
            ├── booking.route.ts
            └── booking.service.ts
```

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and JWT secret:
   ```env
   PORT=5000
   DATABASE_URL=postgresql://user:password@host/database?sslmode=require
   JWT_SECRET=your_super_secret_jwt_key
   JWT_EXPIRES_IN=7d
   ```

3. **Run in development mode:**
   ```bash
   npm run dev
   ```
   On startup, `initDB()` creates the `users`, `events`, and `bookings` tables if they do not already exist.

4. **Type-check / Build:**
   ```bash
   npm run build
   ```

## API Endpoints

Base path: `/api/v1`

Protected endpoints accept either:
- `Authorization: Bearer <JWT_TOKEN>`
- `Authorization: <JWT_TOKEN>`

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/signup` | Public | Register a new user (`attendee` default or `organizer`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and return JWT token + user summary |

### Events

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/events` | `organizer` | Create a new event (`available_seats` initialized to `total_seats`) |
| `GET` | `/api/v1/events` | Public | List all events newest first, or filter via `?search=` |
| `GET` | `/api/v1/events/:id` | Public | Get event details including nested `organizer` object |
| `PATCH` | `/api/v1/events/:id` | Owner `organizer` | Update event fields and recalculate `available_seats` if `total_seats` changes |
| `DELETE` | `/api/v1/events/:id` | Owner `organizer` | Delete event (blocked with `400` if confirmed bookings exist) |

### Bookings

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/bookings` | Authenticated (`attendee` / `organizer`) | Book tickets (organizers cannot book their own events) |
| `GET` | `/api/v1/bookings` | Authenticated | List current user's bookings with nested `event` details, newest first |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Booking owner | Cancel booking and restore `tickets_booked` to `available_seats` |
