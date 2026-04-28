// src/api/client.ts
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// ── Request interceptor: attach JWT ─────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response interceptor: handle 401 ────────────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('userRole');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// ── Auth API ────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/api/auth/login', { email, password }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/api/auth/password/change', data),
};

// ── Student API ──────────────────────────────────────────────────────────────
export const studentApi = {
  list: (params?: { page?: number; size?: number; search?: string; departmentId?: number }) =>
    api.get('/api/students', { params }),
  getById: (id: number) => api.get(`/api/students/${id}`),
  create: (data: Record<string, unknown>) => api.post('/api/students', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/api/students/${id}`, data),
  toggleStatus: (id: number, active: boolean) =>
    api.patch(`/api/students/${id}/status`, null, { params: { active } }),
  myDashboard: () => api.get('/api/students/me/dashboard'),
  uploadFaceImage: (id: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post(`/api/students/${id}/face-image`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// ── Staff API ────────────────────────────────────────────────────────────────
export const staffApi = {
  list: (params?: { page?: number; size?: number }) =>
    api.get('/api/staff', { params }),
  getById: (id: number) => api.get(`/api/staff/${id}`),
  create: (data: Record<string, unknown>) => api.post('/api/staff', data),
  myDashboard: () => api.get('/api/staff/me/dashboard'),
};

// ── Attendance API ───────────────────────────────────────────────────────────
export const attendanceApi = {
  markManual: (data: Record<string, unknown>) =>
    api.post('/api/attendance/manual', data),
  bulkMark: (data: Record<string, unknown>) =>
    api.post('/api/attendance/bulk', data),
  list: (params?: {
    classId?: number; studentId?: number; date?: string;
    page?: number; size?: number;
  }) => api.get('/api/attendance', { params: { size: 200, ...params } }),
  summary: (classId: number, from?: string, to?: string) =>
    api.get('/api/attendance/summary', { params: { classId, from, to } }),
  warnings: (classId: number) =>
    api.get('/api/attendance/warnings', { params: { classId } }),
  update: (id: number, data: { status: string }) =>
    api.put(`/api/attendance/${id}`, data),
};

// ── Grade API ────────────────────────────────────────────────────────────────
export const gradeApi = {
  list: (params?: { classId?: number; studentId?: number }) =>
    api.get('/api/grades', { params }),
  create: (data: Record<string, unknown>) => api.post('/api/grades', data),
  update: (id: number, data: Record<string, unknown>) =>
    api.put(`/api/grades/${id}`, data),
  studentSummary: (studentId: number) =>
    api.get(`/api/grades/student/${studentId}/summary`),
};

// ── Class API ────────────────────────────────────────────────────────────────
export const classApi = {
  list: (params?: { staffId?: number; courseId?: number }) =>
    api.get('/api/classes', { params }),
  create: (data: Record<string, unknown>) => api.post('/api/classes', data),
  enroll: (id: number, studentIds: number[]) =>
    api.post(`/api/classes/${id}/enroll`, studentIds),
  unenroll: (id: number, studentId: number) =>
    api.delete(`/api/classes/${id}/enroll/${studentId}`),
};

// ── Leave API ────────────────────────────────────────────────────────────────
export const leaveApi = {
  submit: (data: { fromDate: string; toDate: string; reason: string }) =>
    api.post('/api/leave', data),
  list: (status?: string) =>
    api.get('/api/leave', { params: { status } }),
  myRequests: () => api.get('/api/leave/me'),
  approve: (id: number) => api.patch(`/api/leave/${id}/approve`),
  reject: (id: number, reason?: string) =>
    api.patch(`/api/leave/${id}/reject`, null, { params: { reason } }),
};

// ── Admin API ────────────────────────────────────────────────────────────────
export const adminApi = {
  dashboard: () => api.get('/api/admin/dashboard'),
  auditLogs: (page?: number, size?: number) =>
    api.get('/api/admin/audit-logs', { params: { page, size } }),
  getSettings: () => api.get('/api/admin/settings'),
  updateSettings: (data: Record<string, unknown>) =>
    api.put('/api/admin/settings', data),
  exportAttendance: (classId: number, from?: string, to?: string, format = 'xlsx') =>
    api.get('/api/admin/reports/attendance', {
      params: { classId, from, to, format },
      responseType: 'blob',
    }),
};

// ── Snapshot API ─────────────────────────────────────────────────────────────
export const snapshotApi = {
  list: (name?: string, page?: number) =>
    api.get('/api/snapshots', { params: { name, page } }),
  imageUrl: (filename: string) =>
    `${BASE_URL}/api/snapshots/${filename}`,
};

// ── Profile Image API (localStorage-backed, no backend needed) ───────────────
// Profile images are stored as base64 in localStorage under PROFILE_IMG_KEY.
// The helpers are defined in App.tsx. This entry is a placeholder for future
// server-side upload support via the /api/students/:id/face-image endpoint.
export const profileApi = {
  /** Upload profile photo to backend (face recognition enrollment) */
  uploadFaceImage: (studentId: number, file: File) =>
    studentApi.uploadFaceImage(studentId, file),
};
