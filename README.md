# Sahulat — Pakistani Everyday Services Platform (MERN + Socket.IO)

Sahulat is a full-stack Pakistani everyday services super-app built on the MERN stack (MongoDB, Express.js, React, Node.js) with JWT-authenticated Socket.IO real-time updates, Multer + Cloudinary document verification, and idempotent Sahulat Wallet payments.

## Architecture & Directory Structure

```text
├── frontend/                   # React + Vite + Tailwind CSS Frontend (Pure JS/JSX)
│   ├── assets/                 # Generated visual assets served cleanly in dev & build
│   ├── components/             # Shared UI: DashboardShell, PublicNavbar, NotificationBell, ReceiptModal, BookingWizard
│   ├── context/                # AuthContext (in-memory JWT, RBAC user state, Socket.IO client & notifications)
│   ├── hooks/                  # useGsapReveal (GSAP stagger animations)
│   ├── pages/                  # Public (Home, Services, TrackOrder, About, Login, Signup) & Portals (Customer, Provider, Admin)
│   ├── routes/                 # Role-guarded React Router setup
│   ├── services/               # Axios API instance with Bearer token interceptor
│   ├── utils/                  # PKR formatters, semantic status helpers
│   ├── .gitignore              # Frontend gitignore rules
│   ├── App.jsx                 # Root React Router + AuthProvider wrapper
│   ├── index.html              # HTML entry template
│   ├── main.jsx                # React DOM mount entry point
│   ├── package.json            # Independent frontend dependencies & Vite scripts
│   └── vite.config.js          # Vite configuration (pure JS)
├── backend/                    # Node.js + Express + Socket.IO Backend (Pure JS)
│   ├── config/                 # db.js (MongoDB / MongoMemoryServer), cloudinary.js, seed.js (Sahulat Data Pack)
│   ├── controller/             # auth, service, provider, booking, payment, notification, admin business logic
│   ├── middleware/             # auth.js (JWT + RBAC + Socket auth), upload.js (Multer), errorHandler.js
│   ├── model/                  # User, ProviderProfile, Service, Booking (immutable statusHistory), Payment, Notification, Review, SystemConfig
│   ├── routes/                 # Modular Express routers
│   ├── utils/                  # jwtSecret, trackingGenerator (SH-2026-XXXX), idempotency, notify
│   ├── .env.example            # Backend environment variable placeholders
│   ├── .gitignore              # Backend gitignore rules
│   ├── index.js                # Express + Socket.IO server entrypoint (Port 3000)
│   ├── package.json            # Independent backend dependencies & Node scripts
│   └── postman_collection.json # Postman v2.1 collection covering all API endpoints
└── README.md                   # Project documentation & setup guide
```

## Architecture Diagram

```text
[React SPA (frontend/) + Socket.IO Client]
        │  HTTPS (Bearer JWT / HttpOnly Cookie) + WebSocket (auth.token)
        ▼
[Express REST API + Socket.IO Server (backend/index.js — Port 3000)]
   ├── Middleware: JWT Verify -> RBAC Role Check -> Ownership Guard -> Multer File Filter
   ├── Controllers: Auth, Bookings (Immutable History), Wallet (Idempotent), Provider KYC, Admin
   ├── Storage: Cloudinary API (or confined /backend/uploads fallback)
   └── Database: MongoDB + Mongoose (Services, Users, Providers, Bookings, Payments, Notifications, Reviews)
```

## Key Features Implemented

1. **Authentication & RBAC (`Customer`, `Provider`, `Admin`)**:
   - Password hashing via `bcryptjs` (cost 12) and JWT authentication.
   - Admin signup requires a valid server-verified Admin Invite Passcode (`ADMIN_INVITE_CODE` env var or first-run Admin bootstrap setup stored hashed in `SystemConfig`).
   - Protected backend endpoints enforce both role (`requireRole`) and resource ownership.

2. **Provider Onboarding & Verification**:
   - Providers upload CNIC/trade/medical certificates (`PDF`, `JPG`, `PNG`, `WebP`) via Multer to Cloudinary (or confined local storage when Cloudinary keys are omitted).
   - Admins inspect uploaded documents in a split-view Verification Queue and Approve (`Verified`) or Reject applications. Verified providers display a **Verified** badge to customers.

3. **Booking Lifecycle & Immutable Audit Log**:
   - Customers receive a unique tracking ID (`SH-2026-0001`, `SH-2026-0002`, ...).
   - Supports `Requested` -> `Accepted` -> `On the way` -> `In Progress` -> `Completed` and `Cancelled`.
   - Every transition appends an immutable entry to `statusHistory` with actor ID, name, role, note, and timestamp.

4. **Real-Time Socket.IO & Persistent Notifications**:
   - Socket.IO handshakes authenticate via JWT (`authenticateSocket`).
   - New bookings trigger job alerts to providers; status updates and wallet payments push live notifications persisted in MongoDB with unread counter and mark-as-read controls.

5. **Idempotent Sahulat Wallet & QR Receipts**:
   - Wallet payments enforce both a unique `idempotencyKey` and atomic conditional balance deduction (`walletBalance: { $gte: amount }`), guaranteeing duplicate clicks or retries never double-charge.
   - Generates a printable receipt with a QR code linking to the public limited-info order tracking page (`/track/:trackingNumber`).

6. **Stretch Goals Included**:
   - Public QR-linked tracking page (`/track/:trackingNumber`) with limited privacy-safe order details.
   - Customer reviews with automatic provider rating aggregation (`ratingAvg`, `ratingCount`).
   - Admin CSV report export (`/api/admin/export-csv`) with CSV formula-injection escaping.
   - Provider availability calendar with slot-conflict prevention.

## API Endpoints Overview

- `GET /api/health` — Health check
- `GET /api/auth/admin-bootstrap-status` — Check first-run Admin setup status
- `POST /api/auth/register` — Register Customer, Provider, or Admin (with invite code)
- `POST /api/auth/login` — Authenticate user & issue JWT
- `GET /api/auth/me` — Get current authenticated user & profile
- `POST /api/auth/wallet/topup` — Simulated Customer wallet top-up
- `GET /api/services` — List services with category/area/search filters
- `GET /api/services/providers` — List Verified providers & reviews
- `GET /api/services/policies` — Sahulat policies & active areas
- `GET /api/providers/me` — Provider profile (Provider only)
- `POST /api/providers/apply` — Submit KYC form & upload documents via Multer
- `POST /api/providers/availability` — Add conflict-checked calendar slot
- `PATCH /api/providers/:providerId/review` — Approve/reject provider (Admin only)
- `POST /api/bookings` — Create booking with `SH-2026-XXXX` ID (Customer only)
- `GET /api/bookings` — Role-scoped bookings list
- `GET /api/bookings/track/:trackingNumber` — Public limited-info QR tracking
- `PATCH /api/bookings/:id/status` — Advance or cancel booking status
- `POST /api/bookings/:id/review` — Submit rating & review on completed booking
- `POST /api/payments/:bookingId/pay` — Idempotent Sahulat Wallet payment
- `GET /api/payments/:bookingId/receipt` — Fetch payment receipt
- `GET /api/notifications` — List user notifications & unread count
- `PATCH /api/notifications/:id/read` — Mark notification read
- `GET /api/admin/analytics` — Admin KPIs & breakdowns by status, category, area
- `GET /api/admin/providers` — List all provider applications
- `GET /api/admin/export-csv` — Export bookings CSV

## Local Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and optionally configure `MONGODB_URI`, `ADMIN_INVITE_CODE`, and `CLOUDINARY_*`. (If `MONGODB_URI` is left blank, Sahulat automatically starts an embedded MongoDB instance and seeds the Sahulat Data Pack.)
3. Start development server on port 3000: `npm run dev`
4. Build for production: `npm run build`

## AI Tools Declaration

Built with Google AI Studio coding assistance for full-stack MERN scaffolding, UI layout implementation, and verification testing.
