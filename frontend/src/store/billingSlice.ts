import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, extractApiErrorMessage } from '../services/api';
import { Bill, PaymentStatus } from '../types';
import { recordPaymentFailure, verifyRazorpayPayment } from './paymentsSlice';

export interface BillPayload {
  patientId: number;
  description: string;
  amount: number;
  tax: number;
  paymentStatus?: PaymentStatus;
}

interface BillingState {
  items: Bill[];
  selectedBill: Bill | null;
  loading: boolean;
  actionLoading: boolean;
  error: string | null;
}

const initialState: BillingState = {
  items: [],
  selectedBill: null,
  loading: false,
  actionLoading: false,
  error: null,
};

export const fetchBills = createAsyncThunk<
  Bill[],
  { status?: string; patientId?: number; search?: string } | void,
  { rejectValue: string }
>('billing/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'All') query.set('status', params.status);
    if (params?.patientId) query.set('patientId', String(params.patientId));
    if (params?.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();
    const response = await api.get(`/api/bills${qs ? `?${qs}` : ''}`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to fetch bills'),
    );
  }
});

export const fetchBillById = createAsyncThunk<
  Bill,
  number,
  { rejectValue: string }
>('billing/fetchById', async (id, { rejectWithValue }) => {
  try {
    const response = await api.get(`/api/bills/${id}`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to fetch bill details'),
    );
  }
});

export const createBill = createAsyncThunk<
  Bill,
  BillPayload,
  { rejectValue: string }
>('billing/create', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.post('/api/bills', payload);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to create bill'),
    );
  }
});

export const updateBill = createAsyncThunk<
  Bill,
  { id: number; data: Partial<BillPayload> },
  { rejectValue: string }
>('billing/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const response = await api.patch(`/api/bills/${id}`, data);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to update bill'),
    );
  }
});

export const deleteBill = createAsyncThunk<
  number,
  number,
  { rejectValue: string }
>('billing/delete', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/api/bills/${id}`);
    return id;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to delete bill'),
    );
  }
});

const billingSlice = createSlice({
  name: 'billing',
  initialState,
  reducers: {
    clearSelectedBill(state) {
      state.selectedBill = null;
    },
    clearBillingError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBills.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBills.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchBills.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to fetch bills';
      })
      .addCase(fetchBillById.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(fetchBillById.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.selectedBill = action.payload;
      })
      .addCase(fetchBillById.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to fetch bill details';
      })
      .addCase(createBill.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(createBill.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.items.unshift(action.payload);
      })
      .addCase(createBill.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to create bill';
      })
      .addCase(updateBill.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(updateBill.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.items = state.items.map((b) =>
          b.id === action.payload.id ? action.payload : b,
        );
        if (state.selectedBill?.id === action.payload.id) {
          state.selectedBill = action.payload;
        }
      })
      .addCase(updateBill.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to update bill';
      })
      .addCase(deleteBill.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(deleteBill.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.items = state.items.filter((b) => b.id !== action.payload);
        if (state.selectedBill?.id === action.payload) {
          state.selectedBill = null;
        }
      })
      .addCase(deleteBill.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to delete bill';
      })
      .addCase(verifyRazorpayPayment.fulfilled, (state, action) => {
        const updatedBill = action.payload.bill;
        state.items = state.items.map((b) =>
          b.id === updatedBill.id ? updatedBill : b,
        );
        if (state.selectedBill?.id === updatedBill.id) {
          state.selectedBill = updatedBill;
        }
      })
      .addCase(recordPaymentFailure.fulfilled, (state, action) => {
        const updatedBill = action.payload;
        state.items = state.items.map((b) =>
          b.id === updatedBill.id ? updatedBill : b,
        );
        if (state.selectedBill?.id === updatedBill.id) {
          state.selectedBill = updatedBill;
        }
      });
  },
});

export const { clearSelectedBill, clearBillingError } = billingSlice.actions;
export default billingSlice.reducer;
