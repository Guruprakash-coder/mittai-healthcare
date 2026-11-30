import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, extractApiErrorMessage } from '../services/api';
import { DashboardSummary } from '../types';

interface DashboardState {
  summary: DashboardSummary | null;
  loading: boolean;
  error: string | null;
}

const initialState: DashboardState = {
  summary: null,
  loading: false,
  error: null,
};

export const fetchDashboardSummary = createAsyncThunk<
  DashboardSummary,
  void,
  { rejectValue: string }
>('dashboard/fetchSummary', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/api/dashboard');
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to load dashboard metrics'),
    );
  }
});

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardSummary.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDashboardSummary.fulfilled, (state, action) => {
        state.loading = false;
        state.summary = action.payload;
      })
      .addCase(fetchDashboardSummary.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load dashboard';
      });
  },
});

export default dashboardSlice.reducer;
