import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { api, extractApiErrorMessage } from '../services/api';
import { Gender, Patient } from '../types';

export interface PatientPayload {
  name: string;
  age: number;
  gender: Gender;
  phone: string;
  email: string;
  address: string;
}

interface PatientsState {
  items: Patient[];
  selectedPatient: Patient | null;
  loading: boolean;
  actionLoading: boolean;
  error: string | null;
  search: string;
  genderFilter: string;
  sortBy: 'createdAt' | 'name' | 'age';
  sortOrder: 'asc' | 'desc';
}

const initialState: PatientsState = {
  items: [],
  selectedPatient: null,
  loading: false,
  actionLoading: false,
  error: null,
  search: '',
  genderFilter: 'All',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

export const fetchPatients = createAsyncThunk<
  Patient[],
  {
    search?: string;
    gender?: string;
    sortBy?: 'createdAt' | 'name' | 'age';
    sortOrder?: 'asc' | 'desc';
  } | void,
  { rejectValue: string }
>('patients/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.gender && params.gender !== 'All') query.set('gender', params.gender);
    if (params?.sortBy) query.set('sortBy', params.sortBy);
    if (params?.sortOrder) query.set('sortOrder', params.sortOrder);

    const qs = query.toString();
    const response = await api.get(`/api/patients${qs ? `?${qs}` : ''}`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to fetch patients'),
    );
  }
});

export const fetchPatientById = createAsyncThunk<
  Patient,
  number,
  { rejectValue: string }
>('patients/fetchById', async (id, { rejectWithValue }) => {
  try {
    const response = await api.get(`/api/patients/${id}`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to fetch patient details'),
    );
  }
});

export const createPatient = createAsyncThunk<
  Patient,
  PatientPayload,
  { rejectValue: string }
>('patients/create', async (payload, { rejectWithValue }) => {
  try {
    const response = await api.post('/api/patients', payload);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to create patient'),
    );
  }
});

export const updatePatient = createAsyncThunk<
  Patient,
  { id: number; data: Partial<PatientPayload> },
  { rejectValue: string }
>('patients/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const response = await api.patch(`/api/patients/${id}`, data);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to update patient'),
    );
  }
});

export const deletePatient = createAsyncThunk<
  number,
  number,
  { rejectValue: string }
>('patients/delete', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/api/patients/${id}`);
    return id;
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Failed to delete patient'),
    );
  }
});

const patientsSlice = createSlice({
  name: 'patients',
  initialState,
  reducers: {
    setSearch(state, action: PayloadAction<string>) {
      state.search = action.payload;
    },
    setGenderFilter(state, action: PayloadAction<string>) {
      state.genderFilter = action.payload;
    },
    setSort(
      state,
      action: PayloadAction<{
        sortBy: 'createdAt' | 'name' | 'age';
        sortOrder: 'asc' | 'desc';
      }>,
    ) {
      state.sortBy = action.payload.sortBy;
      state.sortOrder = action.payload.sortOrder;
    },
    clearSelectedPatient(state) {
      state.selectedPatient = null;
    },
    clearPatientError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPatients.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPatients.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchPatients.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load patients';
      })
      .addCase(fetchPatientById.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(fetchPatientById.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.selectedPatient = action.payload;
      })
      .addCase(fetchPatientById.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to load patient details';
      })
      .addCase(createPatient.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(createPatient.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.items.unshift(action.payload);
      })
      .addCase(createPatient.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to create patient';
      })
      .addCase(updatePatient.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(updatePatient.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.items = state.items.map((p) =>
          p.id === action.payload.id ? { ...p, ...action.payload } : p,
        );
        if (state.selectedPatient?.id === action.payload.id) {
          state.selectedPatient = { ...state.selectedPatient, ...action.payload };
        }
      })
      .addCase(updatePatient.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to update patient';
      })
      .addCase(deletePatient.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(deletePatient.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.items = state.items.filter((p) => p.id !== action.payload);
        if (state.selectedPatient?.id === action.payload) {
          state.selectedPatient = null;
        }
      })
      .addCase(deletePatient.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload || 'Failed to delete patient';
      });
  },
});

export const {
  setSearch,
  setGenderFilter,
  setSort,
  clearSelectedPatient,
  clearPatientError,
} = patientsSlice.actions;
export default patientsSlice.reducer;
