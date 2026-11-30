# Mittai Healthcare — Patient Management System

A full-stack Patient Management & Billing System built with **React.js, Redux Toolkit, NestJS, Prisma, PostgreSQL, and Razorpay**.

## Architecture & Data Flow

```text
React Components → Redux Toolkit (Async Thunks + Slices) → Axios REST Client → NestJS Controllers → NestJS Services → Prisma ORM → PostgreSQL
                                                                                                         └─→ Razorpay Orders & HMAC Verification
```

### Why Redux Toolkit is Used
- **Single Source of Truth**: Centralizes `auth`, `dashboard`, `patients`, `billing`, and `payments` state across routes without prop drilling.
- **Predictable Async State**: Every API call uses `createAsyncThunk` (`pending` → `fulfilled` → `rejected`) to track loading indicators and surface meaningful error banners consistently.
- **Cross-Slice Synchronization**: When `verifyRazorpayPayment.fulfilled` or `recordPaymentFailure.fulfilled` fires in `paymentsSlice`, `billingSlice` listens via `extraReducers` and updates the corresponding bill status immediately in the UI.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite, Redux Toolkit, React Router v7, Axios, Tailwind CSS v4, Lucide Icons
- **Backend**: NestJS 12, TypeScript, Prisma ORM v6, PostgreSQL, Passport JWT, Bcrypt, Class-Validator, Swagger (`/api/docs`)
- **Payments**: Razorpay Checkout + Server-Side HMAC SHA-256 Signature Verification

## Database Schema (PostgreSQL / Prisma)

```mermaid
erDiagram
    User {
        int id PK
        string name
        string email UK
        string password
        datetime createdAt
    }
    Patient {
        int id PK
        string name
        int age
        enum gender
        string phone
        string email UK
        string address
        datetime createdAt
        datetime updatedAt
    }
    Bill {
        int id PK
        int patientId FK
        string description
        float amount
        float tax
        float totalAmount
        enum paymentStatus
        datetime createdAt
        datetime updatedAt
    }
    Payment {
        int id PK
        int billId FK
        string razorpayOrderId UK
        string razorpayPaymentId
        string razorpaySignature
        float amount
        enum paymentStatus
        datetime createdAt
        datetime updatedAt
    }
    Patient ||--o{ Bill : "has many"
    Bill ||--o{ Payment : "has many"
```

See [backend/prisma/schema.prisma](backend/prisma/schema.prisma) and [backend/prisma/schema.sql](backend/prisma/schema.sql).

## Local Development Setup

### 1. Backend (`backend/`)
```bash
cd backend
cp .env.example .env   # Fill DATABASE_URL, JWT_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
npm install
npx prisma generate
npx prisma db push
npm run start:dev
```
- Backend runs on `http://localhost:5000`
- Swagger API Docs available at `http://localhost:5000/api/docs`
- Default seeded admin account (created automatically on startup):
  - **Email**: `admin@clinic.com`
  - **Password**: `Admin@123`

### 2. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env   # Optional in dev (Vite proxies /api -> http://localhost:5000)
npm install
npm run dev
```
- Frontend runs on `http://localhost:5173`

### 3. Running Backend Unit Tests
```bash
cd backend
npm test
```

## Documentation
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Razorpay Integration Guide](docs/RAZORPAY_INTEGRATION.md)
- [Deployment Guide (Render + Vercel)](docs/DEPLOYMENT.md)
