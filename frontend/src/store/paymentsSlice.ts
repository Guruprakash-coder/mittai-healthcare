import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, extractApiErrorMessage } from '../services/api';
import { Bill, Payment, PaymentStatus, RazorpayOrderData } from '../types';

interface PaymentsState {
  history: Payment[];
  billPayments: Payment[];
  currentOrder: RazorpayOrderData | null;
  paymentStatus: PaymentStatus | 'Idle';
  loading: boolean;
  historyLoading: boolean;
  error: string | null;
  successMessage: string | null;
}

const initialState: PaymentsState = {
  history: [],
  billPayments: [],
  currentOrder: null,
  paymentStatus: 'Idle',
  loading: false,
  historyLoading: false,
  error: null,
  successMessage: null,
};

export const createRazorpayOrder = createAsyncThunk<
  RazorpayOrderData,
  { billId: number; amount: number },
  { rejectValue: string }
>('payments/createOrder', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.post('/api/payments/order', payload);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to create Razorpay order'),
    );
  }
});

export const verifyRazorpayPayment = createAsyncThunk<
  { payment: Payment; bill: Bill },
  {
    billId: number;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  },
  { rejectValue: string }
>('payments/verify', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.post('/api/payments/verify', payload);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Payment verification failed'),
    );
  }
});

export const recordPaymentFailure = createAsyncThunk<
  Bill,
  {
    billId: number;
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    reason?: string;
  },
  { rejectValue: string }
>('payments/fail', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.post('/api/payments/fail', payload);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to record payment failure'),
    );
  }
});

export const fetchAllPayments = createAsyncThunk<
  Payment[],
  void,
  { rejectValue: string }
>('payments/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/api/payments');
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to fetch payment history'),
    );
  }
});

export const fetchPaymentsByBill = createAsyncThunk<
  Payment[],
  number,
  { rejectValue: string }
>('payments/fetchByBill', async (billId, { rejectWithValue }) => {
  try {
    const response = await api.get(`/api/payments/bill/${billId}`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to fetch bill payment details'),
    );
  }
});

const paymentsSlice = createSlice({
  name: 'payments',
  initialState,
  reducers: {
    clearPaymentState(state) {
      state.error = null;
      state.successMessage = null;
      state.paymentStatus = 'Idle';
    },
    setPaymentError(state, action: { payload: string }) {
      state.loading = false;
      state.paymentStatus = 'Failed';
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createRazorpayOrder.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.successMessage = null;
        state.paymentStatus = 'Pending';
      })
      .addCase(createRazorpayOrder.fulfilled, (state, action) => {
        state.loading = false;
        state.currentOrder = action.payload;
      })
      .addCase(createRazorpayOrder.rejected, (state, action) => {
        state.loading = false;
        state.paymentStatus = 'Failed';
        state.error = action.payload || 'Order creation failed';
      })
      .addCase(verifyRazorpayPayment.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyRazorpayPayment.fulfilled, (state, action) => {
        state.loading = false;
        state.paymentStatus = 'Paid';
        state.currentOrder = null;
        state.successMessage = `Payment verified! Bill #${action.payload.bill.id} marked as Paid.`;
      })
      .addCase(verifyRazorpayPayment.rejected, (state, action) => {
        state.loading = false;
        state.paymentStatus = 'Failed';
        state.error = action.payload || 'Payment signature verification failed';
      })
      .addCase(recordPaymentFailure.fulfilled, (state) => {
        state.loading = false;
        state.paymentStatus = 'Failed';
      })
      .addCase(fetchAllPayments.pending, (state) => {
        state.historyLoading = true;
      })
      .addCase(fetchAllPayments.fulfilled, (state, action) => {
        state.historyLoading = false;
        state.history = action.payload;
      })
      .addCase(fetchAllPayments.rejected, (state, action) => {
        state.historyLoading = false;
        state.error = action.payload || 'Failed to load payment history';
      })
      .addCase(fetchPaymentsByBill.pending, (state) => {
        state.historyLoading = true;
      })
      .addCase(fetchPaymentsByBill.fulfilled, (state, action) => {
        state.historyLoading = false;
        state.billPayments = action.payload;
      })
      .addCase(fetchPaymentsByBill.rejected, (state, action) => {
        state.historyLoading = false;
        state.error = action.payload || 'Failed to load payment details';
      });
  },
});

export const { clearPaymentState, setPaymentError } = paymentsSlice.actions;
export default paymentsSlice.reducer;
