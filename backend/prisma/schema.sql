-- PostgreSQL Schema for Mittai Healthcare Patient Management System
-- Matches Prisma schema in backend/prisma/schema.prisma

CREATE TYPE "Gender" AS ENUM ('Male', 'Female', 'Other');

CREATE TYPE "PaymentStatus" AS ENUM ('Pending', 'Paid', 'Failed', 'Cancelled');

CREATE TABLE "User" (
    "id" SERIAL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "password" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Patient" (
    "id" SERIAL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "age" INTEGER NOT NULL CHECK ("age" >= 0 AND "age" <= 150),
    "gender" "Gender" NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "address" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Bill" (
    "id" SERIAL PRIMARY KEY,
    "patientId" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL CHECK ("amount" > 0),
    "tax" DOUBLE PRECISION NOT NULL CHECK ("tax" >= 0),
    "totalAmount" DOUBLE PRECISION NOT NULL CHECK ("totalAmount" > 0),
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'Pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Bill_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Payment" (
    "id" SERIAL PRIMARY KEY,
    "billId" INTEGER NOT NULL,
    "razorpayOrderId" TEXT NOT NULL UNIQUE,
    "razorpayPaymentId" TEXT,
    "razorpaySignature" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'Pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
