# Razorpay Payment Integration Documentation

## Security Architecture
- `RAZORPAY_KEY_SECRET` is stored **strictly on the NestJS backend** (`.env` / Render environment variables) and is **never** sent to or bundled in the React frontend.
- Only `RAZORPAY_KEY_ID` (public key) is returned dynamically by `POST /api/payments/order` to initialize Razorpay Checkout.
- Bill amounts are always read from PostgreSQL on the backend (`bill.totalAmount`) rather than trusting client-submitted amounts.

## End-to-End Payment Flow
1. **User clicks "Pay Bill"** in `BillingPage.tsx`.
2. **Order Creation**: Redux dispatches `createRazorpayOrder`, calling `POST /api/payments/order` with `{ billId }`.
3. **Backend Validation**: `PaymentsService.createOrder()` verifies the bill exists, is not `Paid` or `Cancelled`, converts `totalAmount` to paise (`Math.round(totalAmount * 100)`), creates an order via the Razorpay Node SDK, and inserts a `Payment` record with status `Pending`.
4. **Checkout UI**: Frontend opens `new window.Razorpay(options)` with the returned `orderId` and `keyId`.
5. **Signature Verification**:
   - On completion, Razorpay returns `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`.
   - Frontend dispatches `verifyRazorpayPayment` → `POST /api/payments/verify`.
   - Backend computes `HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)` and compares using `crypto.timingSafeEqual`.
6. **Transactional Database Update**:
   - Inside `prisma.$transaction`, the `Payment` row is updated to `Paid` (with payment ID and signature) and the `Bill` row is updated to `Paid`.
   - On signature mismatch, the `Payment` and `Bill` are marked `Failed` and `400 Bad Request` is returned.
7. **Failure Handling**:
   - If Razorpay emits `payment.failed`, frontend dispatches `recordPaymentFailure` (`POST /api/payments/fail`), marks the bill `Failed`, and displays the error reason so the user can retry.
