# VMark Ledger - SaaS Billing Platform

**VMark Ledger** is an India-only SaaS billing platform designed for multi-tenant retail and service businesses. It features a config-driven architecture, a dedicated Sales Executive mobile app, and a comprehensive Admin/Customer web portal.

## 🚀 Tech Stack

- **Backend**: NestJS (Node.js) + Prisma ORM
- **Database**: PostgreSQL + Redis (via Docker)
- **Frontend**: Next.js 16 (React) + TailwindCSS
- **Mobile**: Flutter (Android/iOS)

## 🛠️ Prerequisites

- Node.js (v18+)
- Docker Desktop
- Flutter SDK (for mobile app)

## 🏃‍♂️ Quick Start

### 1. Infrastructure Setup (Database)
Start the PostgreSQL and Redis containers:
```bash
docker-compose up -d
```

### 2. Backend API
The backend runs on port `3000`.
```bash
cd backend
npm install
npx prisma db push  # Sync schema with DB
npm run start:dev
```
*API Base URL*: `http://localhost:3000`

### 3. Web Application
The web app runs on port `3001` (if 3000 is taken) or `3000`.
```bash
cd web
npm install
npm run dev
```
*Web URL*: `http://localhost:3001` (or whatever port Next.js assigns)

### 4. Mobile App (Sales)
Open the `mobile` directory in VS Code or Android Studio.
```bash
cd mobile
flutter pub get
flutter run
```

## 📂 Project Structure

- **`/backend`**: NestJS API server.
  - `src/auth`: JWT Authentication.
  - `src/tenants`: Business management.
  - `src/sales`: Commission & activation logic.
  - `src/invoices`: Billing logic.
- **`/web`**: Next.js App Router application.
  - `app/admin`: Super Admin Portal (VM Control).
  - `app/portal`: Customer Portal (VM Billing).
- **`/mobile`**: Flutter application source.

## 🧪 Testing the Flow

1.  **Register a Tenant** (Simulating Sales Exec):
    ```bash
    curl -X POST http://localhost:3000/sales/register-tenant \
    -H "Content-Type: application/json" \
    -d '{"salesId": "uuid-123", "name": "My Shop", "businessType": "RETAIL", "phone": "9999999999", "planId": "basic"}'
    ```
2.  **Create an Invoice**:
    ```bash
    curl -X POST http://localhost:3000/invoices \
    -H "Content-Type: application/json" \
    -d '{"tenantId": "<TENANT_ID_FROM_ABOVE>", "customerName": "John Doe", "items": [{"name": "Milk", "price": 50, "quantity": 2, "taxRate": 5}]}'
    ```

## 📜 License
Private & Confidential.
