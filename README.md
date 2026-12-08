# SwiftParcel — Courier Booking & Tracking Platform

**Tagline:** *Your Parcel. Our Priority.*  
**Course / Exam:** ITUE301 Advanced Web Development Frameworks (Set A)  
**Student ID:** 24IT080 | **Batch:** A2

SwiftParcel is a full-stack courier booking, tracking, and operations platform built with React (Vite), Node.js, Express.js, and MongoDB (Mongoose). It features JWT-based authentication, role-based access control (`customer` and `agent`), server-side pricing and sequential parcel lifecycle enforcement, lazy-loaded agent tools, in-memory hub caching with `node-cache`, and asynchronous event-driven SMS notification processing via Node.js `EventEmitter`.

---

## 1. Technology Stack

- **Frontend:** React 18, Vite 6, React Router DOM v6, React Context API, Custom CSS3, Fetch API
- **Backend:** Node.js, Express.js (CommonJS), Mongoose, `bcrypt`, `jsonwebtoken`, `node-cache`, Node.js `EventEmitter`, `dotenv`, `cors`
- **Database:** MongoDB

---

## 2. Project Folder Structure

```text
itue301-exam-24IT080-A2/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── hubController.js
│   │   └── parcelController.js
│   ├── events/
│   │   └── parcelEvents.js
│   ├── listeners/
│   │   └── notificationListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── requestLogger.js
│   │   └── validateParcel.js
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Hub.js
│   │   └── Parcel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── hubRoutes.js
│   │   └── parcelRoutes.js
│   ├── tests/
│   │   ├── task3.test.js
│   │   ├── task4.test.js
│   │   └── task5.test.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── NavBar.jsx
│   │   │   ├── ParcelCard.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── AgentPanel.jsx
│   │   │   ├── BookParcelPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyParcelsPage.jsx
│   │   ├── App.jsx
│   │   ├── App.test.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── 24IT080_SetA_Report.pdf
└── README.md
```

---

## 3. MongoDB Setup & Seeding

1. Ensure MongoDB Community Server is running locally on `mongodb://127.0.0.1:27017` (or configure your Atlas URI in `backend/.env`).
2. Seed the initial hubs (4 hubs, including 1 non-operational hub `Rajkot Regional Hub`) and test customer/agent accounts:

```bash
cd backend
npm run seed
```

Alternatively, using `mongosh`:
```javascript
use swiftparcel
db.hubs.insertMany([
  { name: "Ahmedabad Central Hub", city: "Ahmedabad", pincode: "380001", isOperational: true },
  { name: "Surat South Hub", city: "Surat", pincode: "395003", isOperational: true },
  { name: "Vadodara Express Hub", city: "Vadodara", pincode: "390001", isOperational: true },
  { name: "Rajkot Regional Hub", city: "Rajkot", pincode: "360001", isOperational: false }
])
```

**Seeded Demo Accounts (via `npm run seed`):**
- Customer: `customer@swiftparcel.com` / `Swift@123` (role: `customer`)
- Agent: `agent@swiftparcel.com` / `Swift@123` (role: `agent`)

---

## 4. Environment Variable Setup

Create `.env` files from the provided `.env.example` templates (never commit `.env` files):

**`backend/.env`**
```env
MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
JWT_SECRET=your_secret_key
PORT=5000
```

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## 5. Installation & Run Commands

### Backend
```bash
cd backend
npm install
npm run seed
npm start
```
The Express API listens on `http://localhost:5000`. Run backend tests with:
```bash
cd backend
npm test
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
The Vite dev server runs on `http://localhost:5173`. Run frontend tests and production build with:
```bash
cd frontend
npm test
npm run build
```

---

## 6. REST API Endpoints (`/api/v1`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register a new user (always assigns `customer` role, hashes password via `bcrypt`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and issue 1-hour JWT (`{ id, role }`) |
| `GET` | `/api/v1/hubs` | Public | Retrieve all hubs (cached 60s via `node-cache`, sets `X-Cache: MISS/HIT`) |
| `PATCH` | `/api/v1/hubs/:id` | Agent | Update hub fields/operational status and invalidate `hubs:all` cache |
| `POST` | `/api/v1/parcels` | Customer | Book a parcel (validates hub, calculates server-side charge, emits `parcel-booked`) |
| `GET` | `/api/v1/parcels/my` | Customer | Retrieve logged-in customer's parcels sorted newest first, populated with hub name & city |
| `PATCH` | `/api/v1/parcels/:id/cancel` | Owner only | Cancel a `booked` parcel owned by `req.user.id` |
| `PATCH` | `/api/v1/parcels/:id/status` | Agent | Advance status sequentially (`booked → in-transit → out-for-delivery → delivered`) |

---

## 7. Authentication & Roles

- Passwords are hashed using `bcrypt` (10 salt rounds) and stored with `select: false` on the `Customer` schema.
- `POST /api/v1/auth/register` strictly assigns `role: "customer"` regardless of any role supplied in the request body.
- `POST /api/v1/auth/login` verifies credentials and signs a JWT containing `{ id, role }` with a 1-hour expiry (`expiresIn: "1h"`).
- `authGuard` verifies the `Authorization: Bearer <token>` header and attaches `req.user = { id, role }`, returning `401` on missing/invalid/expired tokens.
- `authorize(...roles)` enforces role-based access control (`agent` or `customer`), returning `403` when unauthorized.

---

## 8. Richardson Maturity Model (RMM) Level

**Level:** **Level 2 (HTTP Verbs, Resource URIs, and Status Codes)**

SwiftParcel models domain entities (`auth`, `hubs`, `parcels`) as pluralized resource URIs and pairs them with standard HTTP methods (`GET`, `POST`, `PATCH`) and semantically accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not embed HATEOAS hypermedia control links in responses, which places it squarely at RMM Level 2 rather than Level 3.

---

## 9. Lazy Loading & Bundle Size Measurements

`AgentPanel` is loaded via `React.lazy(() => import("./pages/AgentPanel.jsx"))` wrapped in `<Suspense fallback={...}>` showing `"Loading agent tools..."`.

| Build Configuration | Main JS Bundle (`index-*.js`) | Main JS Gzip | Separate `AgentPanel` Chunk | CSS Bundle |
|---|---|---|---|---|
| **Before Lazy Loading** (Task 1, eager import) | `182.91 kB` | `58.83 kB` | None (`0 kB`) | `9.91 kB` |
| **After Lazy Loading** (Task 2+, `React.lazy()`) | `183.88 kB` | `59.45 kB` | `5.38 kB` (`gzip: 1.96 kB`) | `10.90 kB` |

> **Manual Browser Evidence Checklist:** Capture a screenshot of `vite build` output showing `dist/assets/AgentPanel-*.js` and a Chrome DevTools **Network** tab screenshot under **Slow 3G** proving `AgentPanel-*.js` is fetched only when navigating to `/agent`.

---

## 10. Cache MISS / HIT Performance Measurements

Measured sequentially against the running Express server (`GET /api/v1/hubs`, local MongoDB + `node-cache` with `stdTTL: 60`, invalidated via `PATCH /api/v1/hubs/:id` between MISS attempts):

| Request | Attempt 1 | Attempt 2 | Attempt 3 | Average |
|---|---|---|---|---|
| **MISS** (`X-Cache: MISS`) | `58.79 ms` | `5.16 ms` | `6.35 ms` | `23.43 ms` |
| **HIT** (`X-Cache: HIT`) | `2.92 ms` | `2.66 ms` | `1.73 ms` | `2.44 ms` |

A cache **MISS** queries MongoDB over network/IPC and serializes fresh documents before populating `node-cache`, whereas a cache **HIT** serves the already-cached array directly from Node.js process memory without touching the database.

> **Postman Verification Placeholder:** Re-run 3 MISS and 3 HIT requests in Postman if capturing Postman-specific screenshots and timings for your final submission report.

---

## 11. EventEmitter Asynchronous Execution

- `backend/events/parcelEvents.js` exports a single shared instance of `ParcelEventEmitter extends EventEmitter`.
- `backend/listeners/notificationListener.js` registers a listener once at server startup (`registerNotificationListener()`) for `"parcel-booked"`, logs `[NOTIFY] start`, simulates a 2-second SMS dispatch via `setTimeout(..., 2000)`, logs `[NOTIFY] done`, and wraps execution in `try/catch` so listener errors never crash the API.
- `POST /api/v1/parcels` emits `"parcel-booked"` after saving the parcel and immediately returns `201 Created` without waiting for the 2-second timer:
  ```text
  [NOTIFY] start 2026-12-08T09:36:45.251Z | trackingId=SP... destination=Vadodara email=...
  [POST /api/v1/parcels] 201 131ms
  [NOTIFY] done 2026-12-08T09:36:47.259Z | SMS dispatched for SP...
  ```

---

## 12. Three-Instance Scaling Analysis

When SwiftParcel runs three backend instances behind a load balancer, in-memory `node-cache` causes stale/inconsistent hub data because an agent's `PATCH /api/v1/hubs/:id` only invalidates `hubs:all` on the single instance that handled that request, leaving the other two instances serving outdated cached hubs until their 60-second TTL expires. Likewise, `EventEmitter` events remain isolated inside the originating Node.js process and cannot be observed or processed by listeners on sibling instances or dedicated worker nodes. Replacing `node-cache` with a shared distributed cache such as **Redis** ensures all instances read and invalidate a single source of truth, while replacing in-process `EventEmitter` with a durable message broker like **RabbitMQ** or **Kafka** decouples notification delivery across all instances. Together, externalizing both cached state and asynchronous events makes every Express instance fully stateless and horizontally scalable behind the load balancer.

---

## 13. Remaining Manual Screenshots for Final Submission

Please capture and insert these 8 live screenshots into your submission if required by your examiner:
1. `MyParcelsPage` showing `ParcelCard` components, colour-coded status badges, and the status filter dropdown.
2. Postman `POST /api/v1/parcels` response returning HTTP `201`.
3. Postman showing a `400` (e.g. non-operational hub / invalid weight) or `409` (duplicate email) error.
4. Terminal output of `npm run build` showing the separate `AgentPanel-*.js` chunk.
5. Browser DevTools Network tab under **Slow 3G** showing `AgentPanel-*.js` loading only when `/agent` is opened.
6. Postman response headers showing `X-Cache: MISS` and `X-Cache: HIT` on `GET /api/v1/hubs`.
7. Backend server console showing `[POST /api/v1/parcels] 201` logged before `[NOTIFY] done`.
8. MongoDB Compass / `mongosh` showing a saved `Parcel` document in the `parcels` collection.
