# REST API Documentation

Base URL (Local): `http://localhost:5000`  
Interactive Swagger UI: `http://localhost:5000/api/docs`

All protected routes require:
```http
Authorization: Bearer <accessToken>
```

---

## 1. Authentication

### `POST /api/auth/login`
Authenticate clinic user and receive JWT token.
- **Body**:
  ```json
  {
    "email": "admin@clinic.com",
    "password": "Admin@123"
  }
  ```
- **201 Response**:
  ```json
  {
    "success": true,
    "accessToken": "eyJhbGciOi...",
    "user": {
      "id": 1,
      "name": "Front Desk Admin",
      "email": "admin@clinic.com"
    }
  }
  ```

### `GET /api/auth/me` (Protected)
Returns the currently authenticated user profile.

---

## 2. Dashboard

### `GET /api/dashboard` (Protected)
Returns clinic summary metrics: `totalPatients`, `totalBills`, `totalPaidAmount`, `totalPendingAmount`, `statusCounts`, `recentPatients`, `recentBills`.

---

## 3. Patient Management (Protected)

- `GET /api/patients?search=&gender=All&sortBy=createdAt&sortOrder=desc` — List patients with backend search, gender filter, and sorting.
- `GET /api/patients/:id` — Get complete patient profile and linked bills.
- `POST /api/patients` — Create patient (`name`, `age`, `gender`, `phone`, `email`, `address`). Returns `409 Conflict` if email exists.
- `PATCH /api/patients/:id` — Update patient fields.
- `DELETE /api/patients/:id` — Delete patient and cascade bills/payments.

---

## 4. Billing (Protected)

- `GET /api/bills?status=All&patientId=&search=` — List all bills with patient & payment details.
- `GET /api/bills/:id` — Get single bill details.
- `POST /api/bills` — Create bill (`patientId`, `description`, `amount`, `tax`, optional `paymentStatus` defaulting to `Pending`). Server computes `totalAmount = amount + tax`.
- `PATCH /api/bills/:id` — Update bill and recompute `totalAmount`.
- `DELETE /api/bills/:id` — Delete bill.

---

## 5. Razorpay Payments (Protected)

- `POST /api/payments/order` — Body: `{ "billId": 1, "amount": 1180 }`. Validates bill is payable (`Pending` or `Failed`), creates Razorpay order in paise, saves `Payment` row (`Pending`), and returns `orderId`, `amount`, `currency`, `keyId`, `paymentId`, `bill`.
- `POST /api/payments/verify` — Body: `{ "billId": 1, "razorpay_order_id": "...", "razorpay_payment_id": "...", "razorpay_signature": "..." }`. Verifies HMAC SHA-256 signature and runs a PostgreSQL transaction to mark both `Payment` and `Bill` as `Paid`.
- `POST /api/payments/fail` — Records a failed payment attempt on `Payment` and `Bill`.
- `GET /api/payments` — Lists all payment transactions.
- `GET /api/payments/bill/:billId` — Lists payment attempts for a specific bill.
- `GET /api/payments/:id` — Get a specific payment transaction.

---

## Error Format
All errors are formatted consistently by `HttpExceptionFilter`:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid Razorpay payment signature",
  "timestamp": "2026-11-30T13:30:00.000Z",
  "path": "/api/payments/verify"
}
```
