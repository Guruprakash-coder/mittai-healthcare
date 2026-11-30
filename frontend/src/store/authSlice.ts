import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, extractApiErrorMessage } from '../services/api';
import { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const storedToken = localStorage.getItem('pms_token');
const storedUserRaw = localStorage.getItem('pms_user');
let parsedUser: User | null = null;
try {
  parsedUser = storedUserRaw ? (JSON.parse(storedUserRaw) as User) : null;
} catch {
  parsedUser = null;
}

const initialState: AuthState = {
  user: parsedUser,
  token: storedToken,
  isAuthenticated: Boolean(storedToken && parsedUser),
  loading: false,
  error: null,
};

export const loginUser = createAsyncThunk<
  { accessToken: string; user: User },
  { email: string; password: string },
  { rejectValue: string }
>('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const response = await api.post('/api/auth/login', credentials);
    return {
      accessToken: response.data.accessToken,
      user: response.data.user,
    };
  } catch (error) {
    return rejectWithValue(
      extractApiErrorMessage(error, 'Invalid email or password'),
    );
  }
});

export const fetchCurrentUser = createAsyncThunk<
  User,
  void,
  { rejectValue: string }
>('auth/me', async (_, { rejectWithValue }) => {
  try {
    const response = await api.get('/api/auth/me');
    return response.data.user;
  } catch (error) {
    return rejectWithValue(extractApiErrorMessage(error, 'Session expired'));
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.error = null;
      localStorage.removeItem('pms_token');
      localStorage.removeItem('pms_user');
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.accessToken;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
        localStorage.setItem('pms_token', action.payload.accessToken);
        localStorage.setItem('pms_user', JSON.stringify(action.payload.user));
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Login failed';
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        localStorage.setItem('pms_user', JSON.stringify(action.payload));
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        localStorage.removeItem('pms_token');
        localStorage.removeItem('pms_user');
      });
  },
});

export const { logout, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
