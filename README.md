# 🍃 TeaSyncPro — Ceylon Tea Factory Management System

> A comprehensive full-stack web application built to digitize and streamline the end-to-end operations of a Ceylon tea factory — from green leaf collection to finished product inventory.

---

## 📌 Project Status

> ✅ **Final Year Project — NIBM** — Full-stack system with MySQL backend, JWT authentication, role-based access control, and live operational notifications.

---

## 🖥️ Overview

**TeaSyncPro** is a role-based factory management system designed for Sri Lankan tea factories. It covers the complete production lifecycle: collecting green leaves from suppliers, tracking production batches through withering, rolling, aeration, drying and grading stages, managing graded inventory, handling supplier payments, and generating financial and operational reports.

---

## ⚙️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 6, Vanilla CSS (dark/light theme) |
| **Backend** | Node.js 20, Express 4 |
| **Database** | MySQL (WAMP), `mysql2/promise` connection pool |
| **Auth** | Custom HS256 JWT, `scrypt` password hashing, RBAC middleware |
| **Charts** | Recharts |
| **Icons** | Lucide React |
| *Alternative Backend* | *PHP 8 with PDO (in `php/` directory)* |

---

## 📁 Project Structure

```
TeaSyncPro/
├── src/                              # React frontend (Vite)
│   ├── components/
│   │   ├── Sidebar.jsx               # Role-aware navigation sidebar
│   │   ├── TopHeader.jsx             # Live notification bell & theme toggle
│   │   └── FloatingWhatsApp.jsx      # WhatsApp support widget
│   ├── pages/
│   │   ├── LandingPage.jsx           # Public marketing page (live DB stats)
│   │   ├── LoginPage.jsx             # Login + 2-step Forgot Password
│   │   ├── RegisterPage.jsx          # Supplier self-registration
│   │   ├── Dashboard.jsx             # KPI overview & charts
│   │   ├── CollectionPage.jsx        # Green leaf intake & weighment slips
│   │   ├── ProductionPage.jsx        # Batch production pipeline
│   │   ├── WitheringPage.jsx         # Withering officer stage
│   │   ├── RollingPage.jsx           # Rolling officer stage
│   │   ├── AerationPage.jsx          # Aeration officer stage
│   │   ├── DryingPage.jsx            # Drying officer stage
│   │   ├── GradingPage.jsx           # Tea grading & packaging
│   │   ├── PackagingPage.jsx         # Packaging officer module
│   │   ├── InventoryPage.jsx         # Finished goods warehouse
│   │   ├── FinancePage.jsx           # Payments, leaf rates, sales invoices
│   │   ├── ReportsPage.jsx           # Exportable operational reports
│   │   ├── AdminPage.jsx             # Users, suppliers, employees, settings
│   │   ├── SupplierProfilePage.jsx   # Supplier self-service profile
│   │   └── SupplierPaymentsPage.jsx  # Supplier payment history
│   ├── services/
│   │   └── api.js                    # Centralized API client (JWT + fallback)
│   ├── data/
│   │   └── mockData.js               # Offline fallback mock data
│   └── index.css                     # Global styles & CSS variables
│
├── server/                           # Node.js + Express REST API (port 5000)
│   ├── server.js                     # Express entry point & route mounting
│   ├── config/
│   │   ├── dbAdapter.js              # mysql2/promise pool (MySQL)
│   │   └── db.js                    # Sequelize ORM connector (fallback)
│   ├── middleware/
│   │   └── authMiddleware.js         # JWT verify, RBAC, login rate-limiter
│   ├── models/                       # Sequelize ORM models (12 entities)
│   │   ├── User.js                   ├── Supplier.js
│   │   ├── Employee.js               ├── Attendance.js
│   │   ├── CollectionSchedule.js     ├── DailyLeafRate.js
│   │   ├── TeaCollection.js          ├── ProductionBatch.js
│   │   ├── ProductionStage.js        ├── ProductionStageLog.js
│   │   ├── TeaGrade.js               ├── FinishedOutput.js
│   │   ├── SalesInvoice.js           └── SupplierPayment.js
│   ├── routes/                       # REST API route handlers
│   │   ├── auth.js                   → /api/auth
│   │   ├── collections.js            → /api/collections
│   │   ├── batches.js                → /api/batches
│   │   ├── grading.js                → /api/grading
│   │   ├── finance.js                → /api/finance
│   │   ├── employees.js              → /api/employees
│   │   ├── suppliers.js              → /api/suppliers
│   │   ├── sales.js                  → /api/sales
│   │   └── dashboard.js              → /api/dashboard
│   └── database/
│       └── teasyncpro_db.sql         # MySQL schema (14 singular tables)
│
├── php/                              # Legacy PHP 8 / PDO backend
├── docs/                             # Project documentation (local only)
├── public/                           # Static assets
├── dist/                             # Production build output (Vite)
├── package.json                      # Frontend dependencies
├── vite.config.js                    # Vite + API proxy config
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18+
- [WAMP Server](https://www.wampserver.com/) or any MySQL 8 server
- MySQL database: import `server/database/teasyncpro_db.sql` via phpMyAdmin

### 1. Frontend Setup
```bash
npm install
npm run dev
# → http://localhost:5173
```

### 2. Backend Setup (Node.js / Express)
```bash
cd server
npm install

# Edit server/.env with your MySQL credentials:
# DB_HOST=localhost
# DB_PORT=3306
# DB_NAME=teasyncpro_db
# DB_USER=root
# DB_PASSWORD=
# PORT=5000
# JWT_SECRET=your-secret-key

npm run dev
# → http://localhost:5000
```

### 3. Default Login Credentials

| Username | Password | Role |
|---|---|---|
| `admin` | `admin123` | Administrator |
| `manager01` | `pass123` | Factory Manager |
| `collect01` | `pass123` | Collection Officer |
| `finance01` | `pass123` | Finance Officer |
| `grading01` | `pass123` | Grading Officer |
| `inventory01` | `pass123` | Inventory Officer |
| `supplier01` | `pass123` | Supplier |

---

## 📦 Modules

| Module | Status | Description |
|---|---|---|
| 🏠 Dashboard | ✅ Done | Factory-wide KPIs, charts, live MySQL stats |
| 🌿 Leaf Collection | ✅ Done | Green leaf intake, weighment slips, route schedules |
| 🏭 Production Batches | ✅ Done | Withering → Rolling → Aeration → Drying → Grading pipeline |
| 🏷️ Grading & Packaging | ✅ Done | Finished tea outputs by grade (BOP, BOPF, OP, Dust, Pekoe) |
| 📦 Inventory | ✅ Done | Warehouse stock levels and batch management |
| 📊 Reports | ✅ Done | Exportable operational and financial reports |
| 👥 Suppliers | ✅ Done | Supplier profiles, self-registration, payment history |
| 💰 Finance | ✅ Done | Leaf rates, supplier payments, sales invoices |
| 👤 Admin | ✅ Done | User management, employees, attendance, settings |
| 🔔 Notifications | ✅ Done | Live role-scoped alerts from MySQL, persistent read state |
| 🔐 Auth | ✅ Done | JWT login, supplier registration, 2-step OTP password reset |

---

## 🌐 REST API Reference

**Base URL:** `http://localhost:5000/api/`  
**Auth:** `Authorization: Bearer <JWT>` — except public endpoints  
**Total Endpoints:** 44

---

### 🔐 Authentication — `/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | 🔓 Public | Login → returns JWT token |
| `POST` | `/api/auth/register` | 🔓 Public | Supplier self-registration |
| `POST` | `/api/auth/forgot-password` | 🔓 Public | Request 6-digit OTP (10 min expiry) |
| `POST` | `/api/auth/reset-password` | 🔓 Public | Submit OTP + new password |
| `GET`  | `/api/auth/users` | 🔒 JWT | List all system users *(Admin, Manager only)* |

---

### 🍃 Leaf Collection — `/api/collections`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`    | `/api/collections` | 🔒 JWT | All collections with supplier & schedule info |
| `POST`   | `/api/collections` | 🔒 JWT | Record new leaf intake (auto net weight) |
| `PUT`    | `/api/collections/:id` | 🔒 JWT | Update collection record |
| `DELETE` | `/api/collections/:id` | 🔒 JWT | Delete collection record |
| `GET`    | `/api/collections/meta/schedules` | 🔒 JWT | List all collection routes/schedules |
| `POST`   | `/api/collections/meta/schedules` | 🔒 JWT | Add new collection route |
| `GET`    | `/api/collections/meta/rates` | 🔒 JWT | List daily leaf rates |
| `POST`   | `/api/collections/meta/rates` | 🔒 JWT | Set new leaf rate per kg |

---

### 🏭 Production Batches — `/api/batches`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`  | `/api/batches` | 🔒 JWT | All batches with stage log count |
| `GET`  | `/api/batches/:id` | 🔒 JWT | Single batch + full stage logs |
| `POST` | `/api/batches` | 🔒 JWT | Create new production batch |
| `PUT`  | `/api/batches/:id` | 🔒 JWT | Update batch (e.g. mark Completed) |
| `GET`  | `/api/batches/logs/all` | 🔒 JWT | All stage logs across all batches |
| `POST` | `/api/batches/logs` | 🔒 JWT | Log a production stage |
| `GET`  | `/api/batches/meta/stages` | 🔒 JWT | List stage definitions |

> Roles: Withering / Rolling / Aeration / Drying / Inventory Officers + Admin + Manager

---

### 🫖 Grading & Finished Goods — `/api/grading`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`    | `/api/grading` | 🔒 JWT | All finished output lots (batch + grade linked) |
| `POST`   | `/api/grading` | 🔒 JWT | Record new finished output lot |
| `DELETE` | `/api/grading/:id` | 🔒 JWT | Remove output lot |
| `GET`    | `/api/grading/grades` | 🔒 JWT | List tea grades (BOP, BOPF, OP, Dust, Pekoe) |

---

### 💰 Finance & Payments — `/api/finance`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/finance/payments` | 🔒 JWT | Supplier payments *(Supplier → own only)* |
| `POST` | `/api/finance/payments` | 🔒 JWT | Create payment record |
| `PUT` | `/api/finance/payments/:id/status` | 🔒 JWT | Update payment status (Pending → Paid) |

---

### 👥 Employees & Attendance — `/api/employees`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`    | `/api/employees` | 🔒 JWT | List all employees |
| `POST`   | `/api/employees` | 🔒 JWT | Add new employee |
| `PUT`    | `/api/employees/:id` | 🔒 JWT | Update employee |
| `DELETE` | `/api/employees/:id` | 🔒 JWT | Remove employee |
| `GET`    | `/api/employees/meta/attendance` | 🔒 JWT | Attendance records |
| `POST`   | `/api/employees/meta/attendance` | 🔒 JWT | Mark attendance |

---

### 🏢 Supplier Management — `/api/suppliers`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`    | `/api/suppliers` | 🔒 JWT | List all suppliers |
| `GET`    | `/api/suppliers/:id` | 🔒 JWT | Single supplier profile |
| `POST`   | `/api/suppliers` | 🔒 JWT | Add new supplier |
| `PUT`    | `/api/suppliers/:id` | 🔒 JWT | Update supplier profile |
| `DELETE` | `/api/suppliers/:id` | 🔒 JWT | Remove supplier |

---

### 🧾 Sales Invoices — `/api/sales`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`  | `/api/sales` | 🔒 JWT | All sales invoices |
| `POST` | `/api/sales` | 🔒 JWT | Create invoice (optionally deducts finished stock) |
| `PUT`  | `/api/sales/:id/status` | 🔒 JWT | Update invoice payment status |

---

### 📊 Dashboard & Notifications — `/api/dashboard`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/public-stats` | 🔓 Public | Live counts for Landing Page |
| `GET` | `/api/dashboard/summary` | 🔒 JWT | Full KPI summary (leaf, batches, stock, payments) |
| `GET` | `/api/dashboard/notifications` | 🔒 JWT | Role-scoped live alerts from MySQL |

---

## 🔑 Role-Based Access Control

| Role | Access Scope |
|---|---|
| **Administrator** | Full access — all modules & all endpoints |
| **Factory Manager** | Full access — all modules & all endpoints |
| **Collection Officer** | Leaf collections, suppliers, dashboard |
| **Finance Officer** | Finance, payments, sales, employees (read), dashboard |
| **Withering Officer** | Production batches, stage logging (Withering), dashboard |
| **Rolling Officer** | Production batches, stage logging (Rolling), dashboard |
| **Aeration Officer** | Production batches, stage logging (Aeration), dashboard |
| **Drying Officer** | Production batches, stage logging (Drying), dashboard |
| **Grading Officer** | Grading, batches (read), sales (read), reports, dashboard |
| **Packaging Officer** | Grading, batches (read), dashboard |
| **Inventory Officer** | Grading, batches, collections (read), sales, dashboard |
| **Supplier** | Own collection records, own payment history, own profile |

