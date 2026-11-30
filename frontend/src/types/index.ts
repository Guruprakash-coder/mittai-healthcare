export type Gender = 'Male' | 'Female' | 'Other';

export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt?: string;
}

export interface Payment {
  id: number;
  billId: number;
  razorpayOrderId: string;
  razorpayPaymentId?: string | null;
  razorpaySignature?: string | null;
  amount: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  bill?: Bill;
}

export interface Bill {
  id: number;
  patientId: number;
  patient?: Patient;
  description: string;
  amount: number;
  tax: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  payments?: Payment[];
}

export interface Patient {
  id: number;
  name: string;
  age: number;
  gender: Gender;
  phone: string;
  email: string;
  address: string;
  createdAt: string;
  updatedAt: string;
  bills?: Bill[];
  _count?: {
    bills: number;
  };
}

export interface DashboardSummary {
  totalPatients: number;
  totalBills: number;
  totalPaidAmount: number;
  totalPendingAmount: number;
  statusCounts: Record<PaymentStatus, number>;
  recentPatients: Patient[];
  recentBills: Bill[];
}

export interface RazorpayOrderData {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  paymentId: number;
  bill: Bill;
}
