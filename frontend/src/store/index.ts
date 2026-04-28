// src/store/authSlice.ts
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface AuthState {
  token: string | null;
  role:  'ADMIN' | 'STAFF' | 'STUDENT' | null;
  email: string | null;
  userId: number | null;
  isAuthenticated: boolean;
}

const initialState: AuthState = {
  token: localStorage.getItem('accessToken'),
  role:  localStorage.getItem('userRole') as AuthState['role'],
  email: localStorage.getItem('userEmail'),
  userId: Number(localStorage.getItem('userId')) || null,
  isAuthenticated: !!localStorage.getItem('accessToken'),
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<{
      token: string; role: AuthState['role']; email: string; userId: number;
    }>) {
      const { token, role, email, userId } = action.payload;
      state.token = token;
      state.role  = role;
      state.email = email;
      state.userId = userId;
      state.isAuthenticated = true;
      localStorage.setItem('accessToken', token);
      localStorage.setItem('userRole',    role!);
      localStorage.setItem('userEmail',   email);
      localStorage.setItem('userId',      String(userId));
    },
    logout(state) {
      state.token = null;
      state.role  = null;
      state.email = null;
      state.userId = null;
      state.isAuthenticated = false;
      localStorage.removeItem('accessToken');
      localStorage.removeItem('userRole');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userId');
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;

// src/store/index.ts
import { configureStore } from '@reduxjs/toolkit';

export const store = configureStore({
  reducer: { auth: authSlice.reducer },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
