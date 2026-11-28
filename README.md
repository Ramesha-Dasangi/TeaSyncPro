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
│   ├── pages/                        # Role-scoped page components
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
│   │   └── db.js                     # Sequelize ORM connector (fallback)
│   ├── middleware/
│   │   └── authMiddleware.js         # JWT verify, RBAC, login rate-limiter
│   ├── models/                       # Sequelize ORM models (14 entities)
│   ├── routes/                       # REST API route handlers
│   │   ├── auth.js                   # /api/auth
│   │   ├── collections.js            # /api/collections
│   │   ├── batches.js                # /api/batches
│   │   ├── grading.js                # /api/grading
│   │   ├── finance.js                # /api/finance
│   │   ├── employees.js              # /api/employees
│   │   ├── suppliers.js              # /api/suppliers
│   │   ├── sales.js                  # /api/sales
│   │   └── dashboard.js              # /api/dashboard
│   └── database/
│       └── teasyncpro_db.sql         # MySQL schema (14 singular tables)
│
├── php/                              # Legacy PHP 8 / PDO backend
├── docs/                             # Project documentation (local only)
├── public/                           # Static assets
├── dist/                             # Production build output (Vite)
├── package.json                      # Frontend dependencies
└── vite.config.js                    # Vite + API proxy config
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
# Edit server/.env with MySQL credentials
npm run dev
# → http://localhost:5000
```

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

*TeaSyncPro — NIBM Final Year Project | Ceylon Tea Factory Management System*
