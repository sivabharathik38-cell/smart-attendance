import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useLocation
} from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient as useQC } from '@tanstack/react-query';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { store, RootState, logout, setCredentials } from './store';
import { authApi, studentApi, staffApi, attendanceApi, gradeApi, classApi, leaveApi, adminApi } from './api/client';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 } } });

/* ── Style helpers ─────────────────────────────────────────────── */
const card: React.CSSProperties = { background: '#fff', borderRadius: 10, border: '1px solid #e2e8f0', padding: '1.25rem' };
const inp: React.CSSProperties = { width: '100%', padding: '0.55rem 0.75rem', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 14, boxSizing: 'border-box', outline: 'none', color: '#1e293b' };
const TH: React.CSSProperties = { padding: '0.65rem 1rem', textAlign: 'left', fontWeight: 600, fontSize: 13, background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#374151' };
const TD: React.CSSProperties = { padding: '0.65rem 1rem', fontSize: 13, color: '#374151', borderBottom: '1px solid #f8fafc' };
const ERR: React.CSSProperties = { color: '#ef4444', fontSize: 12, marginTop: 2 };
const btn = (bg = '#3b82f6', ex: React.CSSProperties = {}): React.CSSProperties => ({ padding: '0.5rem 1.1rem', background: bg, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 500, ...ex });

/* ── Shared small components ───────────────────────────────────── */
function StatCard({ label, value, color = '#3b82f6', sub }: { label: string; value: any; color?: string; sub?: string }) {
  return (
    <div style={{ ...card, flex: 1, minWidth: 130 }}>
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Badge({ text, type = 'info' }: { text: string; type?: 'success'|'danger'|'warning'|'info' }) {
  const styles: Record<string, [string, string]> = {
    success: ['#d1fae5', '#065f46'], danger: ['#fee2e2', '#991b1b'],
    warning: ['#fef3c7', '#92400e'], info: ['#dbeafe', '#1e40af']
  };
  const [bg, col] = styles[type];
  return <span style={{ background: bg, color: col, padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 500 }}>{text}</span>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: '1.5rem', width: 480, maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#64748b', lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '0.9rem' }}>
      <label style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 4, color: '#374151' }}>{label}</label>
      {children}
    </div>
  );
}

function PageTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: '#1e293b' }}>{title}</h1>
      {action}
    </div>
  );
}

function Spinner() { return <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b', fontSize: 14 }}>Loading…</div>; }
function Empty({ msg = 'No data found' }: { msg?: string }) { return <div style={{ textAlign: 'center', padding: '2.5rem', color: '#94a3b8', fontSize: 14 }}>{msg}</div>; }

/* ── Auth guard ─────────────────────────────────────────────────── */
function RequireAuth({ roles }: { roles?: string[] }) {
  const { isAuthenticated, role } = useSelector((s: RootState) => s.auth);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && role && !roles.includes(role)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

/* ── Sidebar layout ─────────────────────────────────────────────── */
function Layout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { role, email, userId } = useSelector((s: RootState) => s.auth);
  const userKey = String(userId ?? email ?? 'user');
  const [sidebarImg, setSidebarImg] = useState<string | null>(() => getProfileImage(userKey));

  // Refresh sidebar photo when profile page saves a new one
  useEffect(() => {
    const interval = setInterval(() => {
      const img = getProfileImage(userKey);
      setSidebarImg(prev => (img !== prev ? img : prev));
    }, 1500);
    return () => clearInterval(interval);
  }, [userKey]);

  const menus: Record<string, { label: string; path: string; icon: string }[]> = {
    ADMIN: [
      { label: 'Dashboard',   path: '/admin/dashboard',  icon: '◼' },
      { label: 'Students',    path: '/admin/students',   icon: '◉' },
      { label: 'Staff',       path: '/admin/staff',      icon: '◉' },
      { label: 'Classes',     path: '/admin/classes',    icon: '◉' },
      { label: 'Attendance',  path: '/admin/attendance', icon: '◉' },
      { label: 'Grades',      path: '/admin/grades',     icon: '◉' },
      { label: 'Leave',       path: '/admin/leave',      icon: '◉' },
      { label: 'Fees',         path: '/admin/fees',       icon: '◉' },
      { label: 'Reports',     path: '/admin/reports',    icon: '◉' },
      { label: 'Settings',    path: '/admin/settings',   icon: '◉' },
    ],
    STAFF: [
      { label: 'Dashboard',    path: '/staff/dashboard',        icon: '◼' },
      { label: 'Mark Attend.', path: '/staff/attendance/mark',  icon: '◉' },
      { label: 'Assignments',  path: '/staff/assignments',      icon: '◉' },
      { label: 'Analytics',    path: '/staff/analytics',        icon: '◉' },
      { label: 'Grades',       path: '/staff/grades',           icon: '◉' },
      { label: 'Leave',        path: '/staff/leave',            icon: '◉' },
    ],
    STUDENT: [
      { label: 'Dashboard',   path: '/student/dashboard',   icon: '◼' },
      { label: 'Attendance',  path: '/student/attendance',  icon: '◉' },
      { label: 'Assignments', path: '/student/assignments', icon: '◉' },
      { label: 'Grades',      path: '/student/grades',      icon: '◉' },
      { label: 'Fees',        path: '/student/fees',        icon: '◉' },
      { label: 'Schedule',    path: '/student/schedule',    icon: '◉' },
      { label: 'Leave',       path: '/student/leave',       icon: '◉' },
      { label: 'Profile',     path: '/student/profile',     icon: '◉' },
    ],
  };

  const items = role ? (menus[role] ?? []) : [];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f1f5f9' }}>
      <aside style={{ width: 210, background: '#0f172a', color: '#fff', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '1.2rem 1.1rem', borderBottom: '1px solid #1e293b' }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#f8fafc' }}>Smart Attendance</div>
          <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>{role}</div>
        </div>
        <nav style={{ flex: 1, padding: '0.4rem 0' }}>
          {items.map(item => {
            const active = location.pathname === item.path;
            return (
              <button key={item.path} onClick={() => navigate(item.path)}
                style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left', padding: '0.58rem 1.1rem', background: active ? '#1e3a5f' : 'none', border: 'none', color: active ? '#93c5fd' : '#94a3b8', cursor: 'pointer', fontSize: 13, borderLeft: active ? '3px solid #3b82f6' : '3px solid transparent' }}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLButtonElement).style.background = '#1e293b'; }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
              >
                <span style={{ fontSize: 8 }}>{item.icon}</span>{item.label}
              </button>
            );
          })}
        </nav>
        <div style={{ padding: '0.9rem 1.1rem', borderTop: '1px solid #1e293b' }}>
          {/* Profile photo in sidebar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            {sidebarImg ? (
              <img src={sidebarImg} alt="You"
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '2px solid #3b82f6', flexShrink: 0 }} />
            ) : (
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#1e3a5f', border: '2px solid #3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#93c5fd', fontWeight: 700, fontSize: 13, flexShrink: 0 }}>
                {(email ?? 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{ fontSize: 11, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</div>
              <div style={{ fontSize: 10, color: '#475569' }}>{role}</div>
            </div>
          </div>
          <button onClick={() => { dispatch(logout()); navigate('/login'); }} style={{ ...btn('#dc2626'), width: '100%', fontSize: 12 }}>Logout</button>
        </div>
      </aside>
      <main style={{ flex: 1, overflow: 'auto', padding: '1.75rem' }}>
        <Outlet />
      </main>
    </div>
  );
}

/* ══════════════════════════════════════
   LOGIN
══════════════════════════════════════ */
const loginSchema = z.object({ email: z.string().email('Invalid email'), password: z.string().min(6, 'Min 6 chars') });
type LoginForm = z.infer<typeof loginSchema>;

function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginForm) => {
    try {
      const res = await authApi.login(data.email, data.password);
      const { accessToken, role, userId, email } = res.data.data;
      dispatch(setCredentials({ token: accessToken, role, email, userId }));
      const routes: Record<string, string> = { ADMIN: '/admin/dashboard', STAFF: '/staff/dashboard', STUDENT: '/student/dashboard' };
      navigate(routes[role] ?? '/'); toast.success('Welcome back!');
    } catch { toast.error('Invalid email or password'); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a' }}>
      <div style={{ background: '#fff', padding: '2.5rem', borderRadius: 14, width: 400, boxShadow: '0 25px 50px rgba(0,0,0,0.4)' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>🎓</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#0f172a' }}>Smart Attendance</h1>
          <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>Sign in to your account</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)}>
          <Field label="Email address">
            <input {...register('email')} type="email" style={inp} placeholder="you@school.edu" />
            {errors.email && <span style={ERR}>{errors.email.message}</span>}
          </Field>
          <Field label="Password">
            <input {...register('password')} type="password" style={inp} placeholder="••••••••" />
            {errors.password && <span style={ERR}>{errors.password.message}</span>}
          </Field>
          <button type="submit" disabled={isSubmitting} style={{ ...btn(), width: '100%', padding: '0.75rem', fontSize: 15, marginTop: 6 }}>
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
        <div style={{ marginTop: '1.5rem', background: '#f8fafc', borderRadius: 8, padding: '0.85rem', fontSize: 12, color: '#64748b' }}>
          <div style={{ fontWeight: 600, marginBottom: 5, color: '#374151' }}>Demo accounts</div>
          <div>admin@attendance.edu — Admin@123</div>
          <div>staff1@attendance.edu — Staff@123</div>
          <div>alice@attendance.edu — Student@123</div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════
   ADMIN PAGES
══════════════════════════════════════ */
function AdminDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ['admin-dashboard'], queryFn: () => adminApi.dashboard().then(r => r.data.data) });
  if (isLoading) return <Spinner />;
  const d = data ?? {};
  const chartData = Object.entries(d.attendanceByDate ?? {}).slice(-14).map(([date, count]) => ({ date: (date as string).slice(5), count }));
  return (
    <div>
      <PageTitle title="Admin Dashboard" />
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <StatCard label="Total Students" value={d.totalStudents ?? 0} color="#3b82f6" />
        <StatCard label="Total Staff"    value={d.totalStaff ?? 0}    color="#8b5cf6" />
        <StatCard label="Total Classes"  value={d.totalClasses ?? 0}  color="#f59e0b" />
        <StatCard label="Present Today"  value={d.presentToday ?? 0}  color="#10b981" />
        <StatCard label="Absent Today"   value={d.absentToday ?? 0}   color="#ef4444" />
        <StatCard label="Attendance %"   value={`${d.todayAttendancePercentage ?? 0}%`} color={d.todayAttendancePercentage >= 75 ? '#10b981' : '#f59e0b'} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
        <div style={card}>
          <div style={{ fontWeight: 600, marginBottom: 12 }}>Attendance Trend — Last 14 Days</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div style={card}>
          <div style={{ fontWeight: 600, marginBottom: 12 }}>Today</div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={[{ name: 'Present', value: d.presentToday ?? 0 }, { name: 'Absent', value: d.absentToday ?? 0 }]} cx="50%" cy="50%" outerRadius={65} dataKey="value" label={({ name, percent }) => `${name} ${Math.round((percent ?? 0) * 100)}%`} labelLine={false}>
                <Cell fill="#10b981" /><Cell fill="#ef4444" />
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function AdminStudents() {
  const client = useQC();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['admin-students', search], queryFn: () => studentApi.list({ search, size: 50 }).then(r => r.data) });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<any>();
  const addMutation = useMutation({ mutationFn: (d: any) => studentApi.create(d), onSuccess: () => { client.invalidateQueries({ queryKey: ['admin-students'] }); toast.success('Student added'); setShowAdd(false); reset(); }, onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error') });
  const toggleMutation = useMutation({ mutationFn: ({ id, active }: any) => studentApi.toggleStatus(id, active), onSuccess: () => { client.invalidateQueries({ queryKey: ['admin-students'] }); toast.success('Updated'); } });
  const students: any[] = data?.data ?? data ?? [];

  return (
    <div>
      <PageTitle title="Students" action={<button style={btn()} onClick={() => setShowAdd(true)}>+ Add Student</button>} />
      <div style={{ ...card, marginBottom: 14 }}><input value={search} onChange={e => setSearch(e.target.value)} style={{ ...inp, width: 300 }} placeholder="Search by name or email…" /></div>
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Code</th><th style={TH}>Name</th><th style={TH}>Email</th><th style={TH}>Department</th><th style={TH}>Year</th><th style={TH}>Status</th><th style={TH}>Action</th></tr></thead>
            <tbody>
              {students.length === 0 ? <tr><td colSpan={7}><Empty /></td></tr> : students.map((s: any) => (
                <tr key={s.id}>
                  <td style={TD}><code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>{s.studentCode}</code></td>
                  <td style={TD}>{s.firstName} {s.lastName}</td>
                  <td style={TD} style={{ ...TD, color: '#64748b' }}>{s.email}</td>
                  <td style={TD}>{s.departmentName ?? '—'}</td>
                  <td style={TD}>{s.enrollmentYear}</td>
                  <td style={TD}><Badge text={s.isActive ? 'Active' : 'Inactive'} type={s.isActive ? 'success' : 'danger'} /></td>
                  <td style={TD}><button style={btn(s.isActive ? '#ef4444' : '#10b981', { fontSize: 11, padding: '3px 10px' })} onClick={() => toggleMutation.mutate({ id: s.id, active: !s.isActive })}>{s.isActive ? 'Deactivate' : 'Activate'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {showAdd && (
        <Modal title="Add New Student" onClose={() => { setShowAdd(false); reset(); }}>
          <form onSubmit={handleSubmit((d) => addMutation.mutate(d))}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="First Name"><input {...register('firstName', { required: true })} style={inp} />{errors.firstName && <span style={ERR}>Required</span>}</Field>
              <Field label="Last Name"><input {...register('lastName', { required: true })} style={inp} /></Field>
              <Field label="Student Code"><input {...register('studentCode', { required: true })} style={inp} placeholder="STU2024010" /></Field>
              <Field label="Enrollment Year"><input {...register('enrollmentYear', { valueAsNumber: true })} type="number" style={inp} defaultValue={2024} /></Field>
            </div>
            <Field label="Email"><input {...register('email', { required: true })} type="email" style={inp} /></Field>
            <Field label="Password (min 8 chars)"><input {...register('password', { required: true, minLength: 8 })} type="password" style={inp} /></Field>
            <button type="submit" disabled={isSubmitting} style={{ ...btn(), width: '100%', marginTop: 8 }}>{isSubmitting ? 'Adding…' : 'Add Student'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function AdminStaff() {
  const client = useQC();
  const [showAdd, setShowAdd] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['admin-staff'], queryFn: () => staffApi.list().then(r => r.data) });
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<any>();
  const addMutation = useMutation({ mutationFn: (d: any) => staffApi.create(d), onSuccess: () => { client.invalidateQueries({ queryKey: ['admin-staff'] }); toast.success('Staff added'); setShowAdd(false); reset(); }, onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error') });
  const staffList: any[] = data?.data ?? data ?? [];

  return (
    <div>
      <PageTitle title="Staff" action={<button style={btn()} onClick={() => setShowAdd(true)}>+ Add Staff</button>} />
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Code</th><th style={TH}>Name</th><th style={TH}>Email</th><th style={TH}>Designation</th><th style={TH}>Department</th></tr></thead>
            <tbody>
              {staffList.length === 0 ? <tr><td colSpan={5}><Empty /></td></tr> : staffList.map((s: any) => (
                <tr key={s.id}>
                  <td style={TD}><code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>{s.staffCode}</code></td>
                  <td style={TD}>{s.firstName} {s.lastName}</td>
                  <td style={{ ...TD, color: '#64748b' }}>{s.email}</td>
                  <td style={TD}>{s.designation ?? '—'}</td>
                  <td style={TD}>{s.departmentName ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {showAdd && (
        <Modal title="Add New Staff" onClose={() => { setShowAdd(false); reset(); }}>
          <form onSubmit={handleSubmit((d) => addMutation.mutate(d))}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="First Name"><input {...register('firstName', { required: true })} style={inp} /></Field>
              <Field label="Last Name"><input {...register('lastName', { required: true })} style={inp} /></Field>
              <Field label="Staff Code"><input {...register('staffCode', { required: true })} style={inp} placeholder="STF010" /></Field>
              <Field label="Designation"><input {...register('designation')} style={inp} placeholder="Lecturer" /></Field>
            </div>
            <Field label="Email"><input {...register('email', { required: true })} type="email" style={inp} /></Field>
            <Field label="Password"><input {...register('password', { required: true })} type="password" style={inp} /></Field>
            <button type="submit" disabled={isSubmitting} style={{ ...btn(), width: '100%', marginTop: 8 }}>{isSubmitting ? 'Adding…' : 'Add Staff'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function AdminClasses() {
  const client = useQC();
  const [showAdd, setShowAdd] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['admin-classes'], queryFn: () => classApi.list().then(r => r.data.data) });
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<any>();
  const addMutation = useMutation({ mutationFn: (d: any) => classApi.create({ ...d, courseId: Number(d.courseId), staffId: Number(d.staffId) }), onSuccess: () => { client.invalidateQueries({ queryKey: ['admin-classes'] }); toast.success('Class created'); setShowAdd(false); reset(); }, onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error') });
  const classes: any[] = Array.isArray(data) ? data : [];

  return (
    <div>
      <PageTitle title="Classes" action={<button style={btn()} onClick={() => setShowAdd(true)}>+ Add Class</button>} />
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>ID</th><th style={TH}>Course</th><th style={TH}>Staff</th><th style={TH}>Section</th><th style={TH}>Semester</th><th style={TH}>Students</th></tr></thead>
            <tbody>
              {classes.length === 0 ? <tr><td colSpan={6}><Empty /></td></tr> : classes.map((c: any) => (
                <tr key={c.id}>
                  <td style={TD}><code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>#{c.id}</code></td>
                  <td style={TD}><strong>{c.courseCode}</strong> {c.courseName}</td>
                  <td style={TD}>{c.staffName}</td>
                  <td style={TD}>{c.section}</td>
                  <td style={TD}>{c.semester}</td>
                  <td style={TD}><Badge text={`${c.enrolledStudents} enrolled`} type="info" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {showAdd && (
        <Modal title="Create Class" onClose={() => { setShowAdd(false); reset(); }}>
          <form onSubmit={handleSubmit((d) => addMutation.mutate(d))}>
            <Field label="Course ID"><input {...register('courseId', { required: true })} type="number" style={inp} /></Field>
            <Field label="Staff ID"><input {...register('staffId', { required: true })} type="number" style={inp} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="Section"><input {...register('section', { required: true })} style={inp} placeholder="A" /></Field>
              <Field label="Academic Year"><input {...register('academicYear', { required: true })} style={inp} placeholder="2024-2025" /></Field>
            </div>
            <Field label="Semester"><input {...register('semester', { required: true })} style={inp} placeholder="Spring 2025" /></Field>
            <button type="submit" disabled={isSubmitting} style={{ ...btn(), width: '100%', marginTop: 8 }}>{isSubmitting ? 'Creating…' : 'Create'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function AdminAttendance() {
  const [classId, setClassId] = useState('1');
  const { data, isLoading } = useQuery({ queryKey: ['admin-att', classId], queryFn: () => attendanceApi.summary(Number(classId)).then(r => r.data.data), enabled: !!classId });
  const list: any[] = Array.isArray(data) ? data : [];
  return (
    <div>
      <PageTitle title="Attendance Overview" />
      <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <label style={{ fontSize: 13, fontWeight: 500 }}>Class ID:</label>
        <input value={classId} onChange={e => setClassId(e.target.value)} type="number" style={{ ...inp, width: 120 }} />
      </div>
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Student</th><th style={TH}>Total</th><th style={TH}>Present</th><th style={TH}>Absent</th><th style={TH}>%</th><th style={TH}>Status</th></tr></thead>
            <tbody>
              {list.length === 0 ? <tr><td colSpan={6}><Empty msg="No attendance data for this class" /></td></tr> : list.map((s: any) => (
                <tr key={s.studentId}>
                  <td style={TD}>{s.studentName}</td>
                  <td style={TD}>{s.totalClasses}</td>
                  <td style={{ ...TD, color: '#10b981', fontWeight: 500 }}>{s.presentCount}</td>
                  <td style={{ ...TD, color: '#ef4444', fontWeight: 500 }}>{s.absentCount}</td>
                  <td style={TD}><strong>{s.attendancePercentage?.toFixed(1)}%</strong></td>
                  <td style={TD}><Badge text={s.belowThreshold ? 'Low' : 'Good'} type={s.belowThreshold ? 'danger' : 'success'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function AdminGrades() {
  const [classId, setClassId] = useState('1');
  const { data, isLoading } = useQuery({ queryKey: ['admin-grades', classId], queryFn: () => gradeApi.list({ classId: Number(classId) }).then(r => r.data.data), enabled: !!classId });
  const grades: any[] = Array.isArray(data) ? data : [];
  return (
    <div>
      <PageTitle title="Grades" />
      <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <label style={{ fontSize: 13, fontWeight: 500 }}>Class ID:</label>
        <input value={classId} onChange={e => setClassId(e.target.value)} type="number" style={{ ...inp, width: 120 }} />
      </div>
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Assessment</th><th style={TH}>Marks</th><th style={TH}>Max</th><th style={TH}>%</th><th style={TH}>Grade</th><th style={TH}>Date</th></tr></thead>
            <tbody>
              {grades.length === 0 ? <tr><td colSpan={6}><Empty msg="No grades for this class" /></td></tr> : grades.map((g: any) => (
                <tr key={g.id}>
                  <td style={TD}>{g.assessmentName}</td>
                  <td style={TD}>{g.marksObtained}</td>
                  <td style={TD}>{g.maxMarks}</td>
                  <td style={TD}>{g.percentage?.toFixed(1)}%</td>
                  <td style={TD}><Badge text={g.gradeLetter} type={g.gradeLetter?.startsWith('A') ? 'success' : g.gradeLetter === 'F' ? 'danger' : 'warning'} /></td>
                  <td style={TD}>{g.submittedAt?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function AdminLeave() {
  const client = useQC();
  const [status, setStatus] = useState('PENDING');
  const { data, isLoading } = useQuery({ queryKey: ['admin-leave', status], queryFn: () => leaveApi.list(status).then(r => r.data.data) });
  const approveMutation = useMutation({ mutationFn: (id: number) => leaveApi.approve(id), onSuccess: () => { client.invalidateQueries({ queryKey: ['admin-leave'] }); toast.success('Approved'); } });
  const rejectMutation  = useMutation({ mutationFn: (id: number) => leaveApi.reject(id),  onSuccess: () => { client.invalidateQueries({ queryKey: ['admin-leave'] }); toast.success('Rejected'); } });
  const leaves: any[] = Array.isArray(data) ? data : [];
  return (
    <div>
      <PageTitle title="Leave Requests" />
      <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 8 }}>
        {['PENDING','APPROVED','REJECTED'].map(s => <button key={s} style={btn(status === s ? '#1e3a5f' : '#64748b', { fontSize: 12 })} onClick={() => setStatus(s)}>{s}</button>)}
      </div>
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Student</th><th style={TH}>From</th><th style={TH}>To</th><th style={TH}>Reason</th><th style={TH}>Status</th><th style={TH}>Actions</th></tr></thead>
            <tbody>
              {leaves.length === 0 ? <tr><td colSpan={6}><Empty msg="No leave requests" /></td></tr> : leaves.map((l: any) => (
                <tr key={l.id}>
                  <td style={TD}>{l.studentName}</td>
                  <td style={TD}>{l.fromDate}</td>
                  <td style={TD}>{l.toDate}</td>
                  <td style={TD}>{l.reason}</td>
                  <td style={TD}><Badge text={l.status} type={l.status === 'APPROVED' ? 'success' : l.status === 'REJECTED' ? 'danger' : 'warning'} /></td>
                  <td style={TD}>{l.status === 'PENDING' && <div style={{ display: 'flex', gap: 6 }}><button style={btn('#10b981', { fontSize: 11, padding: '3px 10px' })} onClick={() => approveMutation.mutate(l.id)}>Approve</button><button style={btn('#ef4444', { fontSize: 11, padding: '3px 10px' })} onClick={() => rejectMutation.mutate(l.id)}>Reject</button></div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function AdminReports() {
  const [classId, setClassId] = useState('1');
  const download = (format: string) => {
    adminApi.exportAttendance(Number(classId), undefined, undefined, format)
      .then(r => { const url = URL.createObjectURL(new Blob([r.data])); const a = document.createElement('a'); a.href = url; a.download = `attendance.${format}`; a.click(); })
      .catch(() => toast.error('Export failed'));
  };
  return (
    <div>
      <PageTitle title="Reports" />
      <div style={{ ...card, maxWidth: 480 }}>
        <div style={{ fontWeight: 600, marginBottom: 14 }}>Export Attendance Report</div>
        <Field label="Class ID"><input value={classId} onChange={e => setClassId(e.target.value)} type="number" style={{ ...inp, width: 160 }} /></Field>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button style={btn('#10b981')} onClick={() => download('xlsx')}>Download Excel (.xlsx)</button>
          <button style={btn('#3b82f6')} onClick={() => download('csv')}>Download CSV</button>
        </div>
      </div>
    </div>
  );
}

function AdminSettings() {
  return (
    <div>
      <PageTitle title="Settings" />
      <div style={{ ...card, maxWidth: 480 }}>
        <div style={{ fontWeight: 600, marginBottom: 14 }}>System Configuration</div>
        <Field label="Attendance Warning Threshold (%)"><input defaultValue={75} type="number" style={{ ...inp, width: 160 }} /></Field>
        <Field label="Current Academic Year"><input defaultValue="2024-2025" style={{ ...inp, width: 200 }} /></Field>
        <Field label="Current Semester"><input defaultValue="Spring 2025" style={{ ...inp, width: 200 }} /></Field>
        <button style={btn()} onClick={() => toast.success('Settings saved')}>Save Settings</button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════
   STAFF PAGES
══════════════════════════════════════ */
/* ══════════════════════════════════════
   ASSIGNMENT STORE (in-memory, shared via module-level state)
   In production this would hit a real backend endpoint.
══════════════════════════════════════ */
interface Assignment {
  id: number;
  title: string;
  description: string;
  subject: string;
  dueDate: string;
  staffName: string;
  staffId: number;
  postedAt: string;
  fileUrl?: string;
  fileName?: string;
}
interface Submission {
  id: number;
  assignmentId: number;
  studentId: number;
  studentName: string;
  submittedAt: string;
  fileName: string;
  note: string;
  status: 'pending' | 'reviewed' | 'graded';
  grade?: string;
  feedback?: string;
}

// Module-level shared state (simulates backend)
let _assignments: Assignment[] = [
  {
    id: 1, title: 'Data Structures Lab Report', description: 'Write a report on stack and queue implementations with code examples and analysis.',
    subject: 'CS201', dueDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
    staffName: 'Prof. Smith', staffId: 1, postedAt: new Date().toISOString(), fileName: undefined,
  },
];
let _submissions: Submission[] = [];
let _nextAssId = 2;
let _nextSubId = 1;
const _assignmentListeners: (() => void)[] = [];
function notifyAssignmentListeners() { _assignmentListeners.forEach(fn => fn()); }

// New submission notification system — staff sees a badge when student submits
interface NewSubmissionNotification { id: number; studentName: string; assignmentTitle: string; time: string; staffId: number; seen: boolean; }
let _submissionNotifs: NewSubmissionNotification[] = [];
let _notifId = 1;
const _notifListeners: (() => void)[] = [];
function notifyNotifListeners() { _notifListeners.forEach(fn => fn()); }
function addSubmissionNotif(studentName: string, assignmentTitle: string, staffId: number) {
  _submissionNotifs = [{ id: _notifId++, studentName, assignmentTitle, time: new Date().toISOString(), staffId, seen: false }, ..._submissionNotifs];
  notifyNotifListeners();
}
function useSubmissionNotifs(staffId: number) {
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const fn = () => forceUpdate(n => n + 1);
    _notifListeners.push(fn);
    return () => { const i = _notifListeners.indexOf(fn); if (i > -1) _notifListeners.splice(i, 1); };
  }, []);
  const myNotifs = _submissionNotifs.filter(n => n.staffId === staffId);
  const unread = myNotifs.filter(n => !n.seen).length;
  function markAllSeen() { _submissionNotifs = _submissionNotifs.map(n => n.staffId === staffId ? { ...n, seen: true } : n); notifyNotifListeners(); }
  return { notifs: myNotifs, unread, markAllSeen };
}

// Profile image store (localStorage)
const PROFILE_IMG_KEY = 'smart_att_profile_images_v1';
function loadProfileImages(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(PROFILE_IMG_KEY) ?? '{}'); } catch { return {}; }
}
function saveProfileImage(userId: string, dataUrl: string) {
  const imgs = loadProfileImages(); imgs[userId] = dataUrl;
  localStorage.setItem(PROFILE_IMG_KEY, JSON.stringify(imgs));
}
function getProfileImage(userId: string): string | null {
  return loadProfileImages()[userId] ?? null;
}

/* ── Staff Assignment Management ─────────────────────────── */
function StaffAssignments() {
  const { userId, email } = useSelector((s: RootState) => s.auth);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [, forceUpdate] = useState(0);
  const [viewSubs, setViewSubs] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [grade, setGrade] = useState('');
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const { notifs, unread, markAllSeen } = useSubmissionNotifs(userId ?? 1);

  useEffect(() => {
    const fn = () => forceUpdate(n => n + 1);
    _assignmentListeners.push(fn);
    return () => { const i = _assignmentListeners.indexOf(fn); if (i > -1) _assignmentListeners.splice(i, 1); };
  }, []);

  const myAssignments = _assignments.filter(a => a.staffId === (userId ?? 1));

  function postAssignment() {
    if (!title.trim() || !dueDate) { toast.error('Title and due date are required'); return; }
    const newA: Assignment = {
      id: _nextAssId++,
      title: title.trim(),
      description: description.trim(),
      subject: subject.trim() || 'General',
      dueDate,
      staffName: email?.split('@')[0] ?? 'Staff',
      staffId: userId ?? 1,
      postedAt: new Date().toISOString(),
      fileName: file?.name,
    };
    _assignments = [newA, ..._assignments];
    notifyAssignmentListeners();
    setTitle(''); setDescription(''); setSubject(''); setDueDate(''); setFile(null);
    setShowForm(false);
    toast.success('✅ Assignment posted! All students can see it now.');
  }

  function deleteAssignment(id: number) {
    _assignments = _assignments.filter(a => a.id !== id);
    _submissions = _submissions.filter(s => s.assignmentId !== id);
    notifyAssignmentListeners();
    toast.success('Assignment deleted');
  }

  const subsForAss = viewSubs ? _submissions.filter(s => s.assignmentId === viewSubs) : [];

  function giveGrade(subId: number) {
    _submissions = _submissions.map(s => s.id === subId ? { ...s, grade, feedback, status: 'graded' } : s);
    notifyAssignmentListeners();
    toast.success('Grade saved!');
    setGrade(''); setFeedback('');
  }

  return (
    <div>
      <PageTitle title="Assignments" action={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {/* Notification Bell */}
          <div style={{ position: 'relative' }}>
            <button
              style={btn('#f1f5f9', { color: '#374151', border: '1px solid #e2e8f0', position: 'relative' })}
              onClick={() => { setShowNotifPanel(p => !p); if (unread > 0) markAllSeen(); }}>
              🔔
              {unread > 0 && (
                <span style={{
                  position: 'absolute', top: -6, right: -6,
                  background: '#ef4444', color: '#fff',
                  fontSize: 10, fontWeight: 700, borderRadius: '50%',
                  width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 0 0 2px #fff'
                }}>{unread}</span>
              )}
            </button>
            {showNotifPanel && (
              <div style={{
                position: 'absolute', right: 0, top: '110%', zIndex: 999,
                background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)', width: 320, maxHeight: 360, overflowY: 'auto'
              }}>
                <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #e2e8f0', fontWeight: 700, fontSize: 14, color: '#1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  📥 New Submissions
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#94a3b8' }} onClick={() => setShowNotifPanel(false)}>✕</button>
                </div>
                {notifs.length === 0 ? (
                  <div style={{ padding: '1.5rem', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>No submissions yet</div>
                ) : (
                  notifs.slice(0, 20).map(n => (
                    <div key={n.id} style={{
                      padding: '0.7rem 1rem', borderBottom: '1px solid #f1f5f9',
                      background: n.seen ? '#fff' : '#eff6ff',
                      display: 'flex', gap: 10, alignItems: 'flex-start'
                    }}>
                      <div style={{ fontSize: 22, flexShrink: 0 }}>📄</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b' }}>{n.studentName}</div>
                        <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>submitted <em>{n.assignmentTitle}</em></div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{new Date(n.time).toLocaleString()}</div>
                      </div>
                      {!n.seen && <span style={{ background: '#3b82f6', color: '#fff', fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 10, flexShrink: 0 }}>NEW</span>}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
          <button style={btn('#3b82f6')} onClick={() => setShowForm(p => !p)}>
            {showForm ? '✕ Cancel' : '+ Post Assignment'}
          </button>
        </div>
      } />

      {showForm && (
        <div style={{ ...card, marginBottom: 14, border: '2px solid #3b82f6', background: '#eff6ff' }}>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, color: '#1e3a5f' }}>📋 New Assignment</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Title *">
              <input value={title} onChange={e => setTitle(e.target.value)} style={inp} placeholder="e.g. Lab Report 3" />
            </Field>
            <Field label="Subject / Course Code">
              <input value={subject} onChange={e => setSubject(e.target.value)} style={inp} placeholder="e.g. CS201" />
            </Field>
            <Field label="Due Date *">
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} style={inp} min={new Date().toISOString().split('T')[0]} />
            </Field>
            <Field label="Attach File (optional)">
              <input type="file" onChange={e => setFile(e.target.files?.[0] ?? null)}
                style={{ ...inp, padding: '0.4rem' }} />
            </Field>
          </div>
          <Field label="Description / Instructions">
            <textarea value={description} onChange={e => setDescription(e.target.value)}
              style={{ ...inp, height: 80, resize: 'vertical' }}
              placeholder="Describe the assignment task, requirements, submission format..." />
          </Field>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button style={btn('#10b981', { padding: '0.6rem 1.4rem', fontWeight: 700 })} onClick={postAssignment}>
              📤 Post to All Students
            </button>
          </div>
        </div>
      )}

      {myAssignments.length === 0 && !showForm && (
        <div style={{ ...card, textAlign: 'center', padding: '2.5rem' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>📭</div>
          <div style={{ color: '#64748b', fontSize: 14 }}>No assignments posted yet. Click "+ Post Assignment" to create one.</div>
        </div>
      )}

      {myAssignments.map(a => {
        const subs = _submissions.filter(s => s.assignmentId === a.id);
        const isPast = new Date(a.dueDate) < new Date();
        return (
          <div key={a.id} style={{ ...card, marginBottom: 12, border: `2px solid ${isPast ? '#fca5a5' : '#bfdbfe'}` }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ fontSize: 32, flexShrink: 0 }}>📋</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{a.title}</div>
                  <Badge text={a.subject} type="info" />
                  {isPast ? <Badge text="OVERDUE" type="danger" /> : <Badge text="ACTIVE" type="success" />}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{a.description}</div>
                <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 12, color: '#475569' }}>
                  <span>📅 Due: <strong>{a.dueDate}</strong></span>
                  <span>📬 Submissions: <strong style={{ color: '#3b82f6' }}>{subs.length}</strong></span>
                  {a.fileName && <span>📎 {a.fileName}</span>}
                  <span>🕐 Posted: {new Date(a.postedAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button style={btn('#8b5cf6', { fontSize: 12 })} onClick={() => setViewSubs(viewSubs === a.id ? null : a.id)}>
                  {viewSubs === a.id ? 'Hide' : `📥 ${subs.length} Submissions`}
                </button>
                <button style={btn('#ef4444', { fontSize: 12 })} onClick={() => deleteAssignment(a.id)}>🗑</button>
              </div>
            </div>

            {viewSubs === a.id && (
              <div style={{ marginTop: 14, borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, color: '#374151' }}>
                  Student Submissions ({subs.length})
                </div>
                {subs.length === 0 ? (
                  <div style={{ color: '#94a3b8', fontSize: 13, padding: '0.75rem' }}>No submissions yet.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={TH}>Student</th>
                        <th style={TH}>File</th>
                        <th style={TH}>Submitted</th>
                        <th style={TH}>Status</th>
                        <th style={TH}>Grade / Feedback</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subs.map(sub => (
                        <tr key={sub.id}>
                          <td style={TD}><div style={{ fontWeight: 500 }}>{sub.studentName}</div><div style={{ fontSize: 11, color: '#94a3b8' }}>{sub.note}</div></td>
                          <td style={TD}><span style={{ fontSize: 12, color: '#3b82f6' }}>📎 {sub.fileName}</span></td>
                          <td style={{ ...TD, fontSize: 12, color: '#475569' }}>{new Date(sub.submittedAt).toLocaleString()}</td>
                          <td style={TD}><Badge text={sub.status} type={sub.status === 'graded' ? 'success' : sub.status === 'reviewed' ? 'info' : 'warning'} /></td>
                          <td style={TD}>
                            {sub.status === 'graded' ? (
                              <div style={{ fontSize: 12 }}>
                                <div><strong>Grade:</strong> {sub.grade}</div>
                                <div style={{ color: '#64748b' }}>{sub.feedback}</div>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', gap: 4 }}>
                                <input placeholder="Grade" style={{ ...inp, width: 60, fontSize: 12 }} value={grade} onChange={e => setGrade(e.target.value)} />
                                <input placeholder="Feedback" style={{ ...inp, width: 120, fontSize: 12 }} value={feedback} onChange={e => setFeedback(e.target.value)} />
                                <button style={btn('#10b981', { fontSize: 11, padding: '0.3rem 0.6rem' })} onClick={() => giveGrade(sub.id)}>✓</button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function StaffDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ['staff-dashboard'], queryFn: () => staffApi.myDashboard().then(r => r.data.data) });
  const navigate = useNavigate();
  if (isLoading) return <Spinner />;
  const d = data ?? {};
  const myAss = _assignments.filter(a => a.staffId === 1);
  const pendingSubs = _submissions.filter(s => myAss.some(a => a.id === s.assignmentId) && s.status === 'pending').length;
  const today = new Date().toISOString().split('T')[0];
  return (
    <div>
      <PageTitle title={`Welcome, ${d.fullName ?? 'Staff'}`} />

      {/* Quick Attendance Launch Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #1e3a5f 0%, #1d4ed8 100%)',
        borderRadius: 12, padding: '1rem 1.4rem', marginBottom: 16,
        display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'
      }}>
        <div style={{ fontSize: 36 }}>🎥</div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ fontWeight: 700, color: '#fff', fontSize: 15 }}>Quick Attendance — Today ({today})</div>
          <div style={{ fontSize: 12, color: '#93c5fd', marginTop: 2 }}>
            Launch face recognition camera instantly — auto-set to today's date
          </div>
        </div>
        <button
          onClick={() => navigate('/staff/attendance/mark')}
          style={{ background: '#fff', color: '#1d4ed8', border: 'none', borderRadius: 8, padding: '0.6rem 1.4rem', fontWeight: 700, fontSize: 14, cursor: 'pointer', flexShrink: 0 }}>
          ▶ Start Smart Attendance
        </button>
      </div>

      {/* Pending submissions alert */}
      {pendingSubs > 0 && (
        <div style={{
          background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 10,
          padding: '0.75rem 1rem', marginBottom: 14,
          display: 'flex', alignItems: 'center', gap: 10
        }}>
          <span style={{ fontSize: 20 }}>📬</span>
          <div style={{ flex: 1 }}>
            <span style={{ fontWeight: 600, color: '#92400e' }}>{pendingSubs} ungraded submission{pendingSubs > 1 ? 's' : ''} waiting for your review</span>
          </div>
          <button style={btn('#f59e0b', { fontSize: 12, padding: '0.4rem 0.9rem' })} onClick={() => navigate('/staff/assignments')}>Review →</button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <StatCard label="My Classes"      value={d.totalClasses ?? 0}  color="#3b82f6" />
        <StatCard label="Pending Leaves"  value={d.pendingLeaves ?? 0} color="#f59e0b" />
        <StatCard label="Assignments Out" value={myAss.length}         color="#8b5cf6" />
        <StatCard label="Ungraded Subs"   value={pendingSubs}          color="#ef4444" sub={pendingSubs > 0 ? 'Needs review' : 'All reviewed'} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div style={card}>
          <div style={{ fontWeight: 600, marginBottom: 10 }}>Quick Actions</div>
          {([
            ['📷 Mark Attendance', '/staff/attendance/mark', '#3b82f6'],
            ['📋 Manage Assignments', '/staff/assignments', '#8b5cf6'],
            ['📊 View Analytics',    '/staff/analytics',    '#10b981'],
            ['📝 Enter Grades',      '/staff/grades',       '#f59e0b'],
            ['🏖 Approve Leaves',    '/staff/leave',        '#ef4444'],
          ] as [string,string,string][]).map(([lbl, path, color]) => (
            <button key={path} onClick={() => navigate(path)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.6rem 0.9rem', background: '#f8fafc', borderRadius: 8, marginBottom: 8, color, border: 'none', cursor: 'pointer', fontWeight: 500, fontSize: 14 }}>
              {lbl} →
            </button>
          ))}
        </div>
        <div style={card}>
          <div style={{ fontWeight: 600, marginBottom: 10 }}>My Classes</div>
          <StaffClassList />
        </div>
      </div>
      {/* Recent Assignments preview */}
      {myAss.length > 0 && (
        <div style={{ ...card, marginTop: 14 }}>
          <div style={{ fontWeight: 600, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            Recent Assignments
            <button style={btn('#8b5cf6', { fontSize: 12 })} onClick={() => navigate('/staff/assignments')}>View All</button>
          </div>
          {myAss.slice(0, 3).map(a => {
            const subs = _submissions.filter(s => s.assignmentId === a.id);
            const pending = subs.filter(s => s.status === 'pending').length;
            return (
              <div key={a.id} style={{ padding: '0.6rem 0.9rem', background: '#f8fafc', borderRadius: 8, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>📋</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{a.title}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Due: {a.dueDate} · {subs.length} submissions</div>
                </div>
                {pending > 0 && <span style={{ background: '#fef3c7', color: '#92400e', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10 }}>{pending} pending</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StaffClassList() {
  const { data } = useQuery({ queryKey: ['staff-my-classes'], queryFn: () => classApi.list().then(r => r.data.data) });
  const classes: any[] = Array.isArray(data) ? data.slice(0, 5) : [];
  return classes.length === 0 ? <Empty msg="No classes assigned" /> : (
    <div>{classes.map((c: any) => (
      <div key={c.id} style={{ padding: '0.6rem', background: '#f8fafc', borderRadius: 8, marginBottom: 8 }}>
        <div style={{ fontWeight: 500, fontSize: 13 }}>{c.courseCode} — {c.courseName}</div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Section {c.section} · {c.enrolledStudents} students</div>
      </div>
    ))}</div>
  );
}

/* ── Real-time live attendance feed hook ───────────────────────────────── */
function useRealtimeAttendance(classId: string, date: string, enabled: boolean) {
  const client = useQC();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll the backend every 4 seconds when live mode is on
  useEffect(() => {
    if (!enabled || !classId) return;
    const poll = () => {
      client.invalidateQueries({ queryKey: ['staff-att-summary', classId] });
      client.invalidateQueries({ queryKey: ['today-attendance', classId, date] });
    };
    intervalRef.current = setInterval(poll, 4000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [enabled, classId, date, client]);
}

function StaffMarkAttendance() {
  const client = useQC();
  const [classId, setClassId] = useState('1');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [statuses, setStatuses] = useState<Record<number, string>>({});
  const [liveMode, setLiveMode] = useState(false);
  const [tab, setTab] = useState<'manual' | 'live'>('live');
  const [newlyMarked, setNewlyMarked] = useState<Set<number>>(new Set());
  const prevPresentRef = useRef<Set<number>>(new Set());
  const [arrivals, setArrivals] = useState<{id:number;name:string;time:string;method:string}[]>([]);

  // Smart System (Python webcam) state
  const [smartRunning, setSmartRunning] = useState(false);
  const [smartStatus, setSmartStatus] = useState<'idle' | 'starting' | 'running' | 'done' | 'error'>('idle');
  const [smartLog, setSmartLog] = useState<string[]>([]);
  const [cheatAlerts, setCheatAlerts] = useState<{name:string; time:string}[]>([]);
  const smartPollRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevMarkedRef = useRef<Set<string>>(new Set());
  const prevCheatsRef = useRef<Set<string>>(new Set());

  const addSmartLog = (msg: string) =>
    setSmartLog(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 40));

  async function runSmartSystem() {
    setSmartRunning(true);
    setSmartStatus('starting');
    setSmartLog([]);
    setCheatAlerts([]);
    prevMarkedRef.current = new Set();
    prevCheatsRef.current = new Set();
    setLiveMode(true);
    addSmartLog('🎥 Starting Python face recognition engine...');
    try {
      const res = await fetch('http://localhost:5001/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId: Number(classId), date }),
      }).catch(() => null);

      if (res && res.ok) {
        setSmartStatus('running');
        addSmartLog('✅ Python engine started — webcam is live');
        addSmartLog('📷 Scanning faces · Green = identified · Red = unknown');
        addSmartLog('🛡 Anti-spoofing ON — photo/screen attempts will be flagged');

        smartPollRef.current = setInterval(async () => {
          try {
            const statusRes = await fetch('http://localhost:5001/status');
            if (statusRes.ok) {
              const sdata = await statusRes.json();
              // New marked students
              if (sdata.marked) {
                (sdata.marked as string[]).forEach(name => {
                  if (!prevMarkedRef.current.has(name)) {
                    prevMarkedRef.current.add(name);
                    addSmartLog(`✅ PRESENT: ${name}`);
                    toast.success(`✅ ${name} marked Present`, {
                      duration: 4000,
                      style: { background: '#065f46', color: '#fff', fontWeight: '600' }
                    });
                    client.invalidateQueries({ queryKey: ['staff-att-summary', classId] });
                    client.invalidateQueries({ queryKey: ['today-attendance', classId, date] });
                  }
                });
              }
              // New cheat / spoof alerts
              if (sdata.cheats) {
                (sdata.cheats as {name:string;time:string}[]).forEach(c => {
                  const key = c.name + '_' + c.time;
                  if (!prevCheatsRef.current.has(key)) {
                    prevCheatsRef.current.add(key);
                    addSmartLog(`⚠ SPOOF ALERT: ${c.name} — photo/screen detected at ${c.time}`);
                    setCheatAlerts(prev => [c, ...prev].slice(0, 10));
                    toast.error(`⚠ Cheating attempt: ${c.name}`, {
                      duration: 9000,
                      style: { background: '#7f1d1d', color: '#fef2f2', fontWeight: '700', fontSize: 14 }
                    });
                  }
                });
              }
              if (sdata.status === 'done' || sdata.status === 'stopped') {
                clearInterval(smartPollRef.current!);
                setSmartStatus('done');
                setSmartRunning(false);
                addSmartLog(`✅ Session complete — ${sdata.count ?? 0} student(s) marked present`);
              }
            }
          } catch { /* ignore poll errors */ }
        }, 2000);
      } else {
        setSmartStatus('error');
        addSmartLog('⚠ Python API (port 5001) not reachable');
        addSmartLog('👉 Run:  python smart_system_api.py  inside python-engine/');
        setSmartRunning(false);
        toast.error('Start smart_system_api.py on port 5001 first!', { duration: 6000 });
      }
    } catch {
      setSmartStatus('error');
      addSmartLog('❌ Could not connect to Python engine');
      setSmartRunning(false);
    }
  }

  async function stopSmartSystem() {
    try { await fetch('http://localhost:5001/stop', { method: 'POST' }); } catch { /* ignore */ }
    if (smartPollRef.current) clearInterval(smartPollRef.current);
    setSmartRunning(false);
    setSmartStatus('idle');
    addSmartLog('⏹ Smart system stopped');
  }

  // Poll Spring Boot backend for spoof alerts (works even without Python sidecar)
  const spoofIndexRef = useRef(0);
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const r = await fetch(`http://localhost:8080/api/spoof-alert/list?sinceIndex=${spoofIndexRef.current}`);
        if (!r.ok) return;
        const j = await r.json();
        const items: {name:string; time:string}[] = (j.data ?? []);
        if (items.length > 0) {
          spoofIndexRef.current += items.length;
          items.forEach(c => {
            const key = c.name + '_' + c.time;
            if (!prevCheatsRef.current.has(key)) {
              prevCheatsRef.current.add(key);
              addSmartLog(`🚨 SPOOF ALERT: ${c.name} — photo/screen at ${c.time}`);
              setCheatAlerts(prev => [c, ...prev].slice(0, 10));
              toast.error(`🚨 Cheating attempt: ${c.name}`, {
                duration: 9000,
                style: { background: '#7f1d1d', color: '#fef2f2', fontWeight: '700', fontSize: 14 }
              });
            }
          });
        }
      } catch { /* backend not up yet */ }
    }, 3000);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { if (smartPollRef.current) clearInterval(smartPollRef.current); }, []);

  // Summary: all students + overall attendance %
  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['staff-att-summary', classId],
    queryFn: () => attendanceApi.summary(Number(classId)).then(r => r.data.data),
    enabled: !!classId,
  });

  // Today's attendance records (for live feed)
  const { data: todayData, isLoading: todayLoading } = useQuery({
    queryKey: ['today-attendance', classId, date],
    queryFn: () => attendanceApi.list({ classId: Number(classId), date, size: 200 }).then(r => {
      const d = r.data;
      return Array.isArray(d?.data) ? d.data : (Array.isArray(d) ? d : []);
    }),
    enabled: !!classId && !!date,
    refetchInterval: liveMode ? 4000 : false,
  });

  const bulkMutation = useMutation({
    mutationFn: (entries: any[]) => attendanceApi.bulkMark({ classId: Number(classId), date, entries }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['staff-att-summary', classId] });
      client.invalidateQueries({ queryKey: ['today-attendance', classId, date] });
      toast.success('Attendance saved!');
      setStatuses({});
    },
    onError: () => toast.error('Failed to save'),
  });

  const list: any[] = Array.isArray(summaryData) ? summaryData : [];
  const todayRecords: any[] = Array.isArray(todayData) ? todayData : [];

  // Detect newly-marked students (face engine just marked them)
  useEffect(() => {
    const currentPresent = new Set<number>(
      todayRecords.filter((r: any) => r.status === 'PRESENT').map((r: any) => r.studentId ?? r.student?.id)
    );
    const justArrived = new Set<number>();
    currentPresent.forEach(id => {
      if (!prevPresentRef.current.has(id)) justArrived.add(id);
    });
    if (justArrived.size > 0) {
      setNewlyMarked(prev => new Set([...prev, ...justArrived]));
      const now = new Date().toLocaleTimeString();
      justArrived.forEach(id => {
        const student = list.find((s: any) => s.studentId === id);
        const rec = todayRecords.find((r: any) => (r.studentId ?? r.student?.id) === id);
        const method = rec?.method ?? 'FACE_RECOGNITION';
        const name = student?.studentName ?? ('ID ' + id);
        toast.success('✓ ' + name + ' marked Present', {
          duration: 4000,
          style: { background: '#065f46', color: '#fff', fontWeight: '600' }
        });
        setArrivals(prev => [{ id, name, time: now, method }, ...prev].slice(0, 20));
      });
      setTimeout(() => setNewlyMarked(prev => { const n = new Set(prev); justArrived.forEach(id => n.delete(id)); return n; }), 6000);
    }
    prevPresentRef.current = currentPresent;
  }, [todayRecords]);

  useRealtimeAttendance(classId, date, liveMode);

  const markAll = (s: string) => {
    const m: Record<number, string> = {};
    list.forEach((x: any) => { m[x.studentId] = s; });
    setStatuses(m);
  };

  // Build a map of studentId → today's record
  const todayMap = new Map<number, any>();
  todayRecords.forEach((r: any) => {
    const sid = r.studentId ?? r.student?.id;
    if (sid) todayMap.set(sid, r);
  });

  const presentToday = todayRecords.filter((r: any) => r.status === 'PRESENT').length;
  const absentToday = list.length - presentToday;
  const pctToday = list.length > 0 ? Math.round(presentToday * 100 / list.length) : 0;

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: '0.5rem 1.25rem', border: 'none', cursor: 'pointer', fontWeight: active ? 600 : 400,
    fontSize: 13, borderBottom: active ? '2px solid #3b82f6' : '2px solid transparent',
    background: 'none', color: active ? '#3b82f6' : '#64748b',
  });

  return (
    <div>
      <PageTitle title="Attendance" action={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: '#64748b' }}>Live Mode</span>
          <div onClick={() => setLiveMode(p => !p)} style={{
            width: 44, height: 24, borderRadius: 12, background: liveMode ? '#10b981' : '#cbd5e1',
            cursor: 'pointer', position: 'relative', transition: 'background 0.2s',
          }}>
            <div style={{
              position: 'absolute', top: 3, left: liveMode ? 23 : 3, width: 18, height: 18,
              borderRadius: 9, background: '#fff', transition: 'left 0.2s',
            }} />
          </div>
          {liveMode && <span style={{ fontSize: 11, color: '#10b981', fontWeight: 600 }}>● LIVE</span>}
        </div>
      } />

      {/* ── QUICK RECOGNITION STATUS BAR ───────────────────────── */}
      <div style={{
        display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
        background: '#0f172a', borderRadius: 10, padding: '0.75rem 1.1rem', marginBottom: 10,
        border: smartRunning ? '2px solid #10b981' : '2px solid #1e3a5f',
      }}>
        <div style={{ fontSize: 20 }}>{smartRunning ? '🟢' : '⚫'}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: smartRunning ? '#6ee7b7' : '#94a3b8' }}>
            {smartRunning ? 'FACE RECOGNITION ACTIVE — scanning...' : 'Face recognition ready'}
          </div>
          <div style={{ fontSize: 11, color: '#475569', marginTop: 1 }}>
            📅 {date} · Class {classId} · {smartRunning ? 'Camera is live' : 'Press ▶ to start'}
          </div>
        </div>
        {smartRunning && (
          <div style={{ display: 'flex', gap: 14 }}>
            {[
              { label: 'Marked', val: Array.from(prevMarkedRef.current).length, color: '#10b981' },
              { label: 'Alerts', val: cheatAlerts.length, color: cheatAlerts.length > 0 ? '#ef4444' : '#475569' },
            ].map(item => (
              <div key={item.label} style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: 18, color: item.color }}>{item.val}</div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{item.label}</div>
              </div>
            ))}
          </div>
        )}
        {!smartRunning && (
          <button
            onClick={runSmartSystem}
            style={{ background: '#22c55e', color: '#fff', border: 'none', borderRadius: 8, padding: '0.5rem 1.2rem', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
            ▶ Quick Start
          </button>
        )}
        {smartRunning && (
          <button
            onClick={stopSmartSystem}
            style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: 8, padding: '0.5rem 1.2rem', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
            ⏹ Stop
          </button>
        )}
      </div>

      {/* ── SMART ATTENDANCE PANEL ─────────────────────────────────── */}
      <div style={{
        ...card, marginBottom: 14,
        border: `2px solid ${smartRunning ? '#10b981' : '#3b82f6'}`,
        background: smartRunning ? '#f0fdf4' : '#eff6ff',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          {/* Icon */}
          <div style={{
            width: 56, height: 56, borderRadius: 12,
            background: smartRunning ? '#10b981' : '#3b82f6',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 26, flexShrink: 0,
            boxShadow: smartRunning ? '0 0 0 4px #bbf7d0' : '0 0 0 4px #bfdbfe',
          }}>
            {smartRunning ? '🔴' : '🎥'}
          </div>

          {/* Info */}
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>
              Smart Attendance — Face Recognition + Anti-Cheat 🛡
            </div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
              {smartRunning
                ? `🔴 LIVE — Class ${classId} · ✅ Green = recognized · ❌ Red = Unknown · 🟠 Orange = Phone/photo spoof detected · Blink liveness check active`
                : '🎥 Click "Run Smart Attendance" to open the camera. Enhanced: blink-liveness, phone detection (screen glare + bezel), printed-photo detection, multi-frame confirmation. Green = present, Orange = malpractice flagged.'}
            </div>
            {smartStatus === 'error' && (
              <div style={{ marginTop: 6, fontSize: 12, color: '#dc2626', fontWeight: 500 }}>
                ⚠ Python engine offline — run <code style={{ background: '#fee2e2', padding: '1px 5px', borderRadius: 3 }}>python smart_system_api.py</code> in python-engine/
              </div>
            )}
          </div>

          {/* Button */}
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            {!smartRunning ? (
              <button
                onClick={runSmartSystem}
                style={{
                  ...btn('#3b82f6', { padding: '0.65rem 1.4rem', fontSize: 14, fontWeight: 700 }),
                  boxShadow: '0 4px 14px rgba(59,130,246,0.4)',
                }}
              >
                🎥 Run Smart Attendance
              </button>
            ) : (
              <button
                onClick={stopSmartSystem}
                style={{ ...btn('#ef4444', { padding: '0.65rem 1.2rem', fontSize: 14, fontWeight: 700 }) }}
              >
                ⏹ Stop Camera
              </button>
            )}
          </div>
        </div>

        {/* Status badge row */}
        {smartStatus !== 'idle' && (
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{
              fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
              background: smartStatus === 'running' ? '#dcfce7' : smartStatus === 'error' ? '#fee2e2' : smartStatus === 'done' ? '#d1fae5' : '#fef3c7',
              color: smartStatus === 'running' ? '#15803d' : smartStatus === 'error' ? '#dc2626' : smartStatus === 'done' ? '#065f46' : '#92400e',
            }}>
              {smartStatus === 'starting' ? '⏳ STARTING...' : smartStatus === 'running' ? '🔴 RUNNING' : smartStatus === 'done' ? '✅ COMPLETE' : '❌ ERROR'}
            </span>
            {smartRunning && (
              <span style={{ fontSize: 11, color: '#64748b' }}>
                {arrivals.length > 0 ? `${arrivals.length} student${arrivals.length > 1 ? 's' : ''} recognized so far` : 'Scanning...'}
              </span>
            )}
          </div>
        )}

        {/* Cheat / spoof alert strip */}
        {cheatAlerts.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#dc2626', marginBottom: 6,
              display: 'flex', alignItems: 'center', gap: 6 }}>
              🚨 Malpractice Alerts ({cheatAlerts.length})
              <span style={{ fontSize: 10, fontWeight: 400, color: '#94a3b8' }}>
                — screenshots saved to malpractice/ folder
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {cheatAlerts.map((c: any, i) => (
                <div key={i} style={{
                  background: '#fee2e2', border: '2px solid #fca5a5',
                  borderRadius: 8, padding: '6px 12px', fontSize: 12,
                  display: 'flex', alignItems: 'center', gap: 8,
                }}>
                  <span style={{ fontSize: 20 }}>📱</span>
                  <div>
                    <div style={{ fontWeight: 700, color: '#991b1b' }}>{c.name}</div>
                    <div style={{ fontSize: 10, color: '#dc2626' }}>
                      {c.reason ? c.reason.replace(/_/g, ' ').toUpperCase() : 'Phone / screen detected'} · {c.time}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Smart log terminal */}
        {smartLog.length > 0 && (
          <div style={{
            marginTop: 12, background: '#0f172a', borderRadius: 8,
            padding: '0.75rem 1rem', maxHeight: 140, overflowY: 'auto',
            fontFamily: 'monospace', fontSize: 12,
          }}>
            {smartLog.map((l, i) => (
              <div key={i} style={{
                color: l.includes('✅') || l.includes('✓') ? '#4ade80'
                     : l.includes('⚠') || l.includes('❌') || l.includes('SPOOF') ? '#f87171'
                     : l.includes('🛡') ? '#fbbf24'
                     : '#94a3b8',
                marginBottom: 2,
              }}>{l}</div>
            ))}
          </div>
        )}
      </div>
      {/* ── END SMART ATTENDANCE PANEL ─────────────────────────────── */}

      {/* Stats bar */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <StatCard label="Total Students" value={list.length} color="#3b82f6" />
        <StatCard label="Present Today" value={presentToday} color="#10b981" />
        <StatCard label="Absent Today" value={absentToday} color="#ef4444" />
        <StatCard label="Today's %" value={`${pctToday}%`} color={pctToday >= 75 ? '#10b981' : '#f59e0b'} />
      </div>

      {/* Controls */}
      <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div><label style={{ fontSize: 12, fontWeight: 500, display: 'block', marginBottom: 4 }}>Class ID</label>
          <input value={classId} onChange={e => setClassId(e.target.value)} type="number" style={{ ...inp, width: 100 }} /></div>
        <div><label style={{ fontSize: 12, fontWeight: 500, display: 'block', marginBottom: 4 }}>Date</label>
          <input value={date} onChange={e => setDate(e.target.value)} type="date" style={{ ...inp, width: 170 }} /></div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button style={btn('#10b981', { fontSize: 12 })} onClick={() => markAll('PRESENT')}>All Present</button>
          <button style={btn('#ef4444', { fontSize: 12 })} onClick={() => markAll('ABSENT')}>All Absent</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ ...card }}>
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', marginBottom: 14 }}>
          <button style={tabStyle(tab === 'live')} onClick={() => setTab('live')}>
            Live Feed {liveMode && <span style={{ color: '#10b981' }}>●</span>}
          </button>
          <button style={tabStyle(tab === 'manual')} onClick={() => setTab('manual')}>Manual Mark</button>
        </div>

        {tab === 'live' && (
          <>
            {!liveMode && (
              <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 8, padding: '0.75rem 1rem', marginBottom: 14, fontSize: 13, color: '#92400e' }}>
                💡 Click <strong>🎥 Run Smart Attendance</strong> above to start the Python webcam.
                The camera will show: <span style={{ color: '#16a34a', fontWeight: 600 }}>■ Green box</span> = identified student name top-left ·
                <span style={{ color: '#dc2626', fontWeight: 600 }}> ■ Red box</span> = Unknown ·
                <span style={{ color: '#ea580c', fontWeight: 600 }}> ■ Orange box</span> = Spoof/photo detected.
                Anti-spoofing is active — showing a phone photo will trigger a cheat alert.
              </div>
            )}
            {/* Live arrival notifications strip */}
            {arrivals.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
                  🔔 Recent Arrivals
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {arrivals.slice(0, 6).map((a, i) => (
                    <div key={i} style={{
                      background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: 8,
                      padding: '6px 12px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6,
                      animation: i === 0 ? 'none' : undefined
                    }}>
                      <span style={{ fontSize: 16 }}>✅</span>
                      <div>
                        <div style={{ fontWeight: 600, color: '#065f46' }}>{a.name}</div>
                        <div style={{ fontSize: 10, color: '#059669' }}>{a.time} • {a.method.replace(/_/g,' ')}</div>
                      </div>
                    </div>
                  ))}
                  {arrivals.length > 6 && (
                    <div style={{ background: '#f1f5f9', borderRadius: 8, padding: '6px 12px',
                      fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center' }}>
                      +{arrivals.length - 6} more
                    </div>
                  )}
                </div>
              </div>
            )}
            {todayLoading || summaryLoading ? <Spinner /> : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={TH}>Student</th>
                    <th style={TH}>Status Today</th>
                    <th style={TH}>Method</th>
                    <th style={TH}>Time Marked</th>
                    <th style={TH}>Overall %</th>
                  </tr>
                </thead>
                <tbody>
                  {list.length === 0
                    ? <tr><td colSpan={5}><Empty msg="No students found for this class" /></td></tr>
                    : list.map((s: any) => {
                      const rec = todayMap.get(s.studentId);
                      const isNew = newlyMarked.has(s.studentId);
                      return (
                        <tr key={s.studentId} style={{ background: isNew ? '#d1fae5' : undefined, transition: 'background 1s' }}>
                          <td style={TD}>
                            <div style={{ fontWeight: 500 }}>{s.studentName}</div>
                            <div style={{ fontSize: 11, color: '#94a3b8' }}>ID: {s.studentId}</div>
                          </td>
                          <td style={TD}>
                            {rec
                              ? <Badge text={rec.status} type={rec.status === 'PRESENT' ? 'success' : rec.status === 'ABSENT' ? 'danger' : 'warning'} />
                              : <Badge text="Not Marked" type="info" />}
                          </td>
                          <td style={{ ...TD, color: '#64748b', fontSize: 12 }}>
                            {rec ? (rec.method ?? '').replace(/_/g, ' ') : '—'}
                          </td>
                          <td style={{ ...TD, fontSize: 12, color: '#475569' }}>
                            {rec?.markedAt ? new Date(rec.markedAt).toLocaleTimeString() : '—'}
                          </td>
                          <td style={TD}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <div style={{ flex: 1, height: 5, background: '#f1f5f9', borderRadius: 3 }}>
                                <div style={{ width: `${Math.min(s.attendancePercentage ?? 0, 100)}%`, height: '100%', background: (s.attendancePercentage ?? 0) >= 75 ? '#10b981' : '#ef4444', borderRadius: 3 }} />
                              </div>
                              <span style={{ fontSize: 11, width: 32, flexShrink: 0 }}>{(s.attendancePercentage ?? 0).toFixed(0)}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            )}
            {liveMode && (
              <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid #e2e8f0', fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ color: '#10b981' }}>●</span> Auto-refreshing every 4 seconds — face recognition marks appear instantly
              </div>
            )}
          </>
        )}

        {tab === 'manual' && (
          <>
            {summaryLoading ? <Spinner /> : (
              <>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={TH}>Student</th>
                      <th style={TH}>Current Status (Today)</th>
                      <th style={TH}>Overall %</th>
                      <th style={TH}>Override Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.length === 0
                      ? <tr><td colSpan={4}><Empty msg="Enter a class ID above to load students" /></td></tr>
                      : list.map((s: any) => {
                        const rec = todayMap.get(s.studentId);
                        return (
                          <tr key={s.studentId}>
                            <td style={TD}>
                              <div>{s.studentName}</div>
                              <div style={{ fontSize: 11, color: '#94a3b8' }}>ID: {s.studentId}</div>
                            </td>
                            <td style={TD}>
                              {rec
                                ? <><Badge text={rec.status} type={rec.status === 'PRESENT' ? 'success' : rec.status === 'ABSENT' ? 'danger' : 'warning'} />
                                    <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>{(rec.method ?? '').replace(/_/g, ' ')}</span></>
                                : <Badge text="Not Marked" type="info" />}
                            </td>
                            <td style={TD}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <div style={{ flex: 1, height: 5, background: '#f1f5f9', borderRadius: 3 }}>
                                  <div style={{ width: `${Math.min(s.attendancePercentage ?? 0, 100)}%`, height: '100%', background: (s.attendancePercentage ?? 0) >= 75 ? '#10b981' : '#ef4444', borderRadius: 3 }} />
                                </div>
                                <span style={{ fontSize: 11, width: 32 }}>{(s.attendancePercentage ?? 0).toFixed(0)}%</span>
                              </div>
                            </td>
                            <td style={TD}>
                              <select
                                value={statuses[s.studentId] ?? (rec?.status ?? 'PRESENT')}
                                onChange={e => setStatuses(p => ({ ...p, [s.studentId]: e.target.value }))}
                                style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 13, cursor: 'pointer' }}>
                                <option value="PRESENT">Present</option>
                                <option value="ABSENT">Absent</option>
                                <option value="LATE">Late</option>
                                <option value="EXCUSED">Excused</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
                {list.length > 0 && (
                  <div style={{ padding: '1rem', borderTop: '1px solid #e2e8f0', textAlign: 'right', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: '#64748b' }}>This will override any face-recognition records for today</span>
                    <button style={btn()} onClick={() => bulkMutation.mutate(list.map((s: any) => ({ studentId: s.studentId, status: statuses[s.studentId] ?? 'PRESENT' })))} disabled={bulkMutation.isPending}>
                      {bulkMutation.isPending ? 'Saving…' : `Save Attendance for ${list.length} students`}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StaffAnalytics() {
  const [classId, setClassId] = useState('1');
  const { data } = useQuery({ queryKey: ['staff-analytics', classId], queryFn: () => attendanceApi.summary(Number(classId)).then(r => r.data.data), enabled: !!classId });
  const list: any[] = Array.isArray(data) ? data : [];
  const chartData = list.map((s: any) => ({ name: s.studentName?.split(' ')[0], pct: parseFloat(s.attendancePercentage?.toFixed(1)) }));
  const avg = list.length > 0 ? (list.reduce((a: number, s: any) => a + s.attendancePercentage, 0) / list.length).toFixed(1) : 0;

  return (
    <div>
      <PageTitle title="Class Analytics" />
      <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <label style={{ fontSize: 13, fontWeight: 500 }}>Class ID:</label>
        <input value={classId} onChange={e => setClassId(e.target.value)} type="number" style={{ ...inp, width: 120 }} />
      </div>
      {list.length > 0 && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            <StatCard label="Total Students" value={list.length} />
            <StatCard label="Below 75%" value={list.filter((s: any) => s.belowThreshold).length} color="#ef4444" />
            <StatCard label="Avg Attendance" value={`${avg}%`} color="#10b981" />
          </div>
          <div style={{ ...card, marginBottom: 14 }}>
            <div style={{ fontWeight: 600, marginBottom: 12 }}>Attendance % per Student</div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: any) => `${v}%`} />
                <Bar dataKey="pct" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => <Cell key={index} fill={entry.pct >= 75 ? '#10b981' : '#ef4444'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={card}>
            <div style={{ fontWeight: 600, marginBottom: 10, color: '#ef4444' }}>Low Attendance Alerts</div>
            {list.filter((s: any) => s.belowThreshold).length === 0
              ? <div style={{ color: '#10b981', fontSize: 13, padding: '0.5rem 0' }}>All students are above 75% threshold</div>
              : list.filter((s: any) => s.belowThreshold).map((s: any) => (
                <div key={s.studentId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: 13 }}>{s.studentName}</span>
                  <Badge text={`${s.attendancePercentage.toFixed(1)}% — Critical`} type="danger" />
                </div>
              ))
            }
          </div>
        </>
      )}
    </div>
  );
}

function StaffGrades() {
  const client = useQC();
  const [classId, setClassId] = useState('1');
  const [showAdd, setShowAdd] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['staff-grades', classId], queryFn: () => gradeApi.list({ classId: Number(classId) }).then(r => r.data.data), enabled: !!classId });
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<any>();
  const addMutation = useMutation({ mutationFn: (d: any) => gradeApi.create({ ...d, classId: Number(classId), studentId: Number(d.studentId), marksObtained: Number(d.marksObtained), maxMarks: Number(d.maxMarks) }), onSuccess: () => { client.invalidateQueries({ queryKey: ['staff-grades'] }); toast.success('Grade saved'); setShowAdd(false); reset(); }, onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Error') });
  const grades: any[] = Array.isArray(data) ? data : [];

  return (
    <div>
      <PageTitle title="Grades" action={<button style={btn()} onClick={() => setShowAdd(true)}>+ Add Grade</button>} />
      <div style={{ ...card, marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <label style={{ fontSize: 13, fontWeight: 500 }}>Class ID:</label>
        <input value={classId} onChange={e => setClassId(e.target.value)} type="number" style={{ ...inp, width: 120 }} />
      </div>
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Assessment</th><th style={TH}>Obtained</th><th style={TH}>Max</th><th style={TH}>%</th><th style={TH}>Grade</th><th style={TH}>Submitted</th></tr></thead>
            <tbody>
              {grades.length === 0 ? <tr><td colSpan={6}><Empty msg="No grades for this class yet" /></td></tr> : grades.map((g: any) => (
                <tr key={g.id}>
                  <td style={TD}>{g.assessmentName}</td>
                  <td style={TD}>{g.marksObtained}</td>
                  <td style={TD}>{g.maxMarks}</td>
                  <td style={TD}>{g.percentage?.toFixed(1)}%</td>
                  <td style={TD}><Badge text={g.gradeLetter} type={g.gradeLetter?.startsWith('A') ? 'success' : g.gradeLetter === 'F' ? 'danger' : 'warning'} /></td>
                  <td style={TD}>{g.submittedAt?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {showAdd && (
        <Modal title="Add Grade" onClose={() => { setShowAdd(false); reset(); }}>
          <form onSubmit={handleSubmit((d) => addMutation.mutate(d))}>
            <Field label="Student ID"><input {...register('studentId', { required: true })} type="number" style={inp} /></Field>
            <Field label="Assessment Name"><input {...register('assessmentName', { required: true })} style={inp} placeholder="Mid-term Exam" /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="Marks Obtained"><input {...register('marksObtained', { required: true })} type="number" style={inp} /></Field>
              <Field label="Max Marks"><input {...register('maxMarks', { required: true })} type="number" style={inp} defaultValue={100} /></Field>
            </div>
            <button type="submit" disabled={isSubmitting} style={{ ...btn(), width: '100%', marginTop: 8 }}>{isSubmitting ? 'Saving…' : 'Save Grade'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function StaffLeave() {
  const client = useQC();
  const { data, isLoading } = useQuery({ queryKey: ['staff-leave'], queryFn: () => leaveApi.list('PENDING').then(r => r.data.data) });
  const approveMutation = useMutation({ mutationFn: (id: number) => leaveApi.approve(id), onSuccess: () => { client.invalidateQueries({ queryKey: ['staff-leave'] }); toast.success('Leave approved'); } });
  const rejectMutation  = useMutation({ mutationFn: (id: number) => leaveApi.reject(id),  onSuccess: () => { client.invalidateQueries({ queryKey: ['staff-leave'] }); toast.success('Leave rejected'); } });
  const leaves: any[] = Array.isArray(data) ? data : [];
  return (
    <div>
      <PageTitle title="Leave Approvals" />
      <div style={card}>
        {isLoading ? <Spinner /> : leaves.length === 0 ? <Empty msg="No pending leave requests" /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Student</th><th style={TH}>From</th><th style={TH}>To</th><th style={TH}>Reason</th><th style={TH}>Actions</th></tr></thead>
            <tbody>
              {leaves.map((l: any) => (
                <tr key={l.id}>
                  <td style={TD}>{l.studentName}</td>
                  <td style={TD}>{l.fromDate}</td>
                  <td style={TD}>{l.toDate}</td>
                  <td style={TD}>{l.reason}</td>
                  <td style={TD}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button style={btn('#10b981', { fontSize: 11, padding: '3px 10px' })} onClick={() => approveMutation.mutate(l.id)}>Approve</button>
                      <button style={btn('#ef4444', { fontSize: 11, padding: '3px 10px' })} onClick={() => rejectMutation.mutate(l.id)}>Reject</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════
   STUDENT PAGES
══════════════════════════════════════ */
function StudentSmartAttendanceNotification({ userId }: { userId: number | undefined }) {
  const today = new Date().toISOString().split('T')[0];
  const { data } = useQuery({
    queryKey: ['student-today-check', userId],
    queryFn: () => attendanceApi.list({ studentId: userId ?? undefined, size: 50 }).then(r => {
      const records: any[] = r.data?.data ?? (Array.isArray(r.data) ? r.data : []);
      return records.find((rec: any) => rec.attendanceDate === today && rec.status === 'PRESENT') ?? null;
    }),
    refetchInterval: 8000,
  });

  if (!data) return (
    <div style={{
      ...card, marginBottom: 14,
      background: '#f0f9ff', border: '1px dashed #7dd3fc',
      display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{ fontSize: 28 }}>🎥</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: '#0369a1' }}>Smart Attendance is in session</div>
        <div style={{ fontSize: 12, color: '#0c4a6e', marginTop: 2 }}>
          Your teacher's Python webcam will recognize your face automatically and mark you <strong>Present</strong> with a timestamp — no action needed from you.
        </div>
      </div>
      <a href="/student/attendance" style={{ ...btn('#0ea5e9', { fontSize: 12, textDecoration: 'none', flexShrink: 0 }) }}>View →</a>
    </div>
  );

  return (
    <div style={{
      ...card, marginBottom: 14,
      background: '#d1fae5', border: '2px solid #6ee7b7',
      display: 'flex', alignItems: 'center', gap: 14,
    }}>
      <div style={{ fontSize: 36 }}>✅</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: '#065f46' }}>
          You're marked Present today!
        </div>
        <div style={{ fontSize: 12, color: '#059669', marginTop: 2 }}>
          Recognized by Smart Attendance
          &nbsp;·&nbsp;
          <strong>{data.markedAt ? new Date(data.markedAt).toLocaleTimeString() : today}</strong>
        </div>
      </div>
      <a href="/student/attendance" style={{ ...btn('#10b981', { fontSize: 12, textDecoration: 'none', flexShrink: 0 }) }}>Full History →</a>
    </div>
  );
}

/* ── Student Assignments Page ────────────────────────────────────── */
function StudentAssignments() {
  const { userId, email } = useSelector((s: RootState) => s.auth);
  const [, forceUpdate] = useState(0);
  const [subModal, setSubModal] = useState<number | null>(null);
  const [subFile, setSubFile] = useState<File | null>(null);
  const [subNote, setSubNote] = useState('');

  useEffect(() => {
    const fn = () => forceUpdate(n => n + 1);
    _assignmentListeners.push(fn);
    return () => { const i = _assignmentListeners.indexOf(fn); if (i > -1) _assignmentListeners.splice(i, 1); };
  }, []);

  const studentName = email?.split('@')[0] ?? 'Student';
  const mySubmissions = _submissions.filter(s => s.studentId === (userId ?? 0));
  const submittedIds  = new Set(mySubmissions.map(s => s.assignmentId));

  function submitAssignment() {
    if (!subModal) return;
    if (!subFile) { toast.error('Please attach a file'); return; }
    const ass = _assignments.find(a => a.id === subModal);
    if (!ass) return;

    if (submittedIds.has(subModal)) {
      toast.error('You have already submitted this assignment');
      return;
    }

    const newSub: Submission = {
      id: _nextSubId++,
      assignmentId: subModal,
      studentId: userId ?? 0,
      studentName,
      submittedAt: new Date().toISOString(),
      fileName: subFile.name,
      note: subNote.trim(),
      status: 'pending',
    };
    _submissions = [..._submissions, newSub];
    notifyAssignmentListeners();
    // Notify the assigned staff immediately
    addSubmissionNotif(studentName, ass.title, ass.staffId);
    setSubModal(null); setSubFile(null); setSubNote('');
    toast.success(`✅ Assignment "${ass.title}" submitted to ${ass.staffName}!`);
  }

  const today = new Date().toISOString().split('T')[0];

  return (
    <div>
      <PageTitle title="Assignments" />

      {/* Summary bar */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <StatCard label="Total Assignments" value={_assignments.length}           color="#3b82f6" />
        <StatCard label="Submitted"         value={mySubmissions.length}          color="#10b981" />
        <StatCard label="Pending"           value={_assignments.length - mySubmissions.length} color="#f59e0b" />
        <StatCard label="Graded"            value={mySubmissions.filter(s=>s.status==='graded').length} color="#8b5cf6" />
      </div>

      {_assignments.length === 0 && (
        <div style={{ ...card, textAlign: 'center', padding: '3rem' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
          <div style={{ color: '#64748b', fontSize: 14 }}>No assignments posted yet. Your teachers will post them here.</div>
        </div>
      )}

      {[..._assignments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(a => {
        const mySub = mySubmissions.find(s => s.assignmentId === a.id);
        const isPast = a.dueDate < today;
        const daysLeft = Math.ceil((new Date(a.dueDate).getTime() - Date.now()) / 86400000);

        return (
          <div key={a.id} style={{
            ...card, marginBottom: 12,
            border: `2px solid ${mySub ? '#6ee7b7' : isPast ? '#fca5a5' : '#bfdbfe'}`,
            background: mySub ? '#f0fdf4' : isPast ? '#fff5f5' : '#fff',
          }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <div style={{ fontSize: 36, flexShrink: 0 }}>{mySub ? '✅' : isPast ? '⚠️' : '📋'}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>{a.title}</div>
                  <Badge text={a.subject} type="info" />
                  {mySub
                    ? <Badge text={mySub.status === 'graded' ? `GRADED: ${mySub.grade}` : mySub.status === 'reviewed' ? 'REVIEWED' : 'SUBMITTED'} type={mySub.status === 'graded' ? 'success' : 'warning'} />
                    : isPast ? <Badge text="OVERDUE" type="danger" /> : <Badge text={`DUE IN ${daysLeft}d`} type={daysLeft <= 2 ? 'warning' : 'success'} />
                  }
                </div>

                {a.description && (
                  <div style={{ fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 1.5 }}>{a.description}</div>
                )}

                <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 12, color: '#64748b', flexWrap: 'wrap' }}>
                  <span>👨‍🏫 <strong>{a.staffName}</strong></span>
                  <span>📅 Due: <strong style={{ color: isPast && !mySub ? '#ef4444' : '#374151' }}>{a.dueDate}</strong></span>
                  {a.fileName && <span>📎 Reference: {a.fileName}</span>}
                  <span>🕐 Posted: {new Date(a.postedAt).toLocaleDateString()}</span>
                </div>

                {/* If graded, show feedback */}
                {mySub?.status === 'graded' && mySub.feedback && (
                  <div style={{ marginTop: 10, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '0.6rem 0.9rem' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#1e40af', marginBottom: 3 }}>📝 Teacher Feedback</div>
                    <div style={{ fontSize: 13, color: '#1e3a5f' }}>{mySub.feedback}</div>
                  </div>
                )}

                {/* If submitted, show submission info */}
                {mySub && (
                  <div style={{ marginTop: 8, fontSize: 12, color: '#059669', display: 'flex', gap: 10 }}>
                    <span>📎 Submitted: {mySub.fileName}</span>
                    <span>🕐 {new Date(mySub.submittedAt).toLocaleString()}</span>
                    {mySub.note && <span>💬 {mySub.note}</span>}
                  </div>
                )}
              </div>

              {!mySub && (
                <button
                  style={btn(isPast ? '#f59e0b' : '#3b82f6', { flexShrink: 0, padding: '0.6rem 1.1rem', fontWeight: 700 })}
                  onClick={() => setSubModal(a.id)}>
                  📤 Submit
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* Submission Modal */}
      {subModal && (() => {
        const ass = _assignments.find(a => a.id === subModal);
        if (!ass) return null;
        return (
          <Modal title={`Submit: ${ass.title}`} onClose={() => { setSubModal(null); setSubFile(null); setSubNote(''); }}>
            <div style={{ marginBottom: 10, padding: '0.6rem 0.9rem', background: '#f8fafc', borderRadius: 8, fontSize: 13, color: '#475569' }}>
              <div><strong>Subject:</strong> {ass.subject}</div>
              <div><strong>Due:</strong> {ass.dueDate} · <strong>To:</strong> {ass.staffName}</div>
              {ass.description && <div style={{ marginTop: 4 }}>{ass.description}</div>}
            </div>
            <Field label="Upload File *">
              <input type="file" onChange={e => setSubFile(e.target.files?.[0] ?? null)}
                style={{ ...inp, padding: '0.4rem' }} />
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                Accepted: PDF, DOCX, ZIP, images, etc.
              </div>
            </Field>
            <Field label="Note / Comments (optional)">
              <textarea value={subNote} onChange={e => setSubNote(e.target.value)}
                style={{ ...inp, height: 70, resize: 'vertical' }}
                placeholder="Any message to your teacher..." />
            </Field>
            <button style={btn('#10b981', { width: '100%', padding: '0.7rem', fontWeight: 700, fontSize: 15 })}
              onClick={submitAssignment}>
              📤 Submit Assignment to {ass.staffName}
            </button>
          </Modal>
        );
      })()}
    </div>
  );
}

function StudentDashboard() {
  const { userId } = useSelector((s: RootState) => s.auth);
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ['student-dashboard', userId], queryFn: () => studentApi.myDashboard().then(r => r.data.data), refetchInterval: 8000 });
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const fn = () => forceUpdate(n => n + 1);
    _assignmentListeners.push(fn);
    return () => { const i = _assignmentListeners.indexOf(fn); if (i > -1) _assignmentListeners.splice(i, 1); };
  }, []);

  if (isLoading) return <Spinner />;
  const d = data ?? {};
  const today = new Date().toISOString().split('T')[0];
  const dueSoon = _assignments.filter(a => {
    const days = Math.ceil((new Date(a.dueDate).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 3;
  });
  const mySubIds = new Set(_submissions.filter(s => s.studentId === (userId ?? 0)).map(s => s.assignmentId));
  const pendingCount = _assignments.filter(a => !mySubIds.has(a.id)).length;

  return (
    <div>
      <PageTitle title={`Welcome, ${d.fullName ?? 'Student'}`} />
      <StudentSmartAttendanceNotification userId={userId} />
      <StudentFeeBanner />

      {/* Due soon alert */}
      {dueSoon.length > 0 && (
        <div style={{ ...card, marginBottom: 14, background: '#fffbeb', border: '2px solid #fcd34d' }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#92400e', marginBottom: 8 }}>
            ⚠️ {dueSoon.length} Assignment{dueSoon.length > 1 ? 's' : ''} Due Soon!
          </div>
          {dueSoon.map(a => {
            const days = Math.ceil((new Date(a.dueDate).getTime() - Date.now()) / 86400000);
            const submitted = mySubIds.has(a.id);
            return (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 16 }}>{submitted ? '✅' : '📋'}</span>
                <div style={{ flex: 1 }}>
                  <span style={{ fontWeight: 500, fontSize: 13 }}>{a.title}</span>
                  <span style={{ fontSize: 12, color: '#92400e', marginLeft: 8 }}>
                    {days === 0 ? 'Due TODAY' : `Due in ${days} day${days > 1 ? 's' : ''}`}
                  </span>
                </div>
                {!submitted && (
                  <button style={btn('#f59e0b', { fontSize: 12, padding: '0.3rem 0.7rem' })}
                    onClick={() => navigate('/student/assignments')}>Submit →</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <StatCard label="Attendance %"     value={`${d.attendancePercentage ?? 0}%`} color={d.attendancePercentage >= 75 ? '#10b981' : '#ef4444'} sub={d.attendancePercentage < 75 ? 'Below 75% threshold!' : 'Good standing'} />
        <StatCard label="Present"          value={d.presentCount ?? 0}  color="#10b981" />
        <StatCard label="Total Classes"    value={d.totalClasses ?? 0}  color="#3b82f6" />
        <StatCard label="Grade"            value={d.gpa ?? 'N/A'}       color="#8b5cf6" />
        <StatCard label="Pending Assignments" value={pendingCount}      color={pendingCount > 0 ? '#f59e0b' : '#10b981'} sub={pendingCount > 0 ? 'Needs submission' : 'All submitted!'} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div style={card}>
          <div style={{ fontWeight: 600, marginBottom: 10 }}>Quick Links</div>
          {([
            ['📊 My Attendance',  '/student/attendance',  '#3b82f6'],
            ['📋 Assignments',    '/student/assignments', '#8b5cf6'],
            ['📝 My Grades',      '/student/grades',      '#10b981'],
            ['💳 My Fees',        '/student/fees',        '#ef4444'],
            ['📅 Schedule',       '/student/schedule',    '#f59e0b'],
            ['🏖 Apply for Leave','/student/leave',       '#64748b'],
          ] as [string,string,string][]).map(([lbl, path, color]) => (
            <button key={path} onClick={() => navigate(path)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.6rem 0.9rem', background: '#f8fafc', borderRadius: 8, marginBottom: 8, color, border: 'none', cursor: 'pointer', fontWeight: 500, fontSize: 14 }}>
              {lbl} →
            </button>
          ))}
        </div>
        <div style={card}>
          <div style={{ fontWeight: 600, marginBottom: 12 }}>Attendance Overview</div>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={[{ name: 'Present', value: d.presentCount ?? 0 }, { name: 'Absent', value: Math.max(0, (d.totalClasses ?? 0) - (d.presentCount ?? 0)) }]} cx="50%" cy="50%" outerRadius={60} dataKey="value" label={({ name, percent }) => `${name} ${Math.round((percent ?? 0) * 100)}%`} labelLine={false}>
                <Cell fill="#10b981" /><Cell fill="#ef4444" />
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Latest assignments preview */}
      {_assignments.length > 0 && (
        <div style={{ ...card, marginTop: 14 }}>
          <div style={{ fontWeight: 600, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            Latest Assignments
            <button style={btn('#8b5cf6', { fontSize: 12 })} onClick={() => navigate('/student/assignments')}>View All</button>
          </div>
          {_assignments.slice(0, 3).map(a => {
            const submitted = mySubIds.has(a.id);
            const isPast    = a.dueDate < today;
            return (
              <div key={a.id} style={{ padding: '0.65rem 0.9rem', background: submitted ? '#f0fdf4' : isPast ? '#fff5f5' : '#f8fafc', borderRadius: 8, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>{submitted ? '✅' : isPast ? '⚠️' : '📋'}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{a.title}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>Due: {a.dueDate} · {a.staffName}</div>
                </div>
                <Badge text={submitted ? 'Submitted' : isPast ? 'Overdue' : 'Pending'} type={submitted ? 'success' : isPast ? 'danger' : 'warning'} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}




// ─────────────────────────────────────────────────────────────────────────────
// STUDENT ATTENDANCE — Read-only view + smart system notification
// Camera-free: attendance is marked by the Python engine on the Staff side.
// ─────────────────────────────────────────────────────────────────────────────

function StudentAttendance() {
  const { userId } = useSelector((s: RootState) => s.auth);
  const today = new Date().toISOString().split('T')[0];

  const { data: dashData } = useQuery({
    queryKey: ['student-dashboard', userId],
    queryFn: () => studentApi.myDashboard().then(r => r.data.data),
    refetchInterval: 8000,
  });
  const studentName: string = dashData?.fullName ?? '';

  const { data: classesData } = useQuery({
    queryKey: ['student-classes-list'],
    queryFn: () => classApi.list().then(r => r.data.data),
  });
  const classList: any[] = Array.isArray(classesData) ? classesData : [];
  const [classId, setClassId] = useState('1');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['student-my-attendance', userId, classId],
    queryFn: () => attendanceApi.list({ studentId: userId ?? undefined, classId: Number(classId), size: 200 }).then(r => r.data),
    refetchInterval: 8000,
  });
  const records: any[] = data?.data ?? (Array.isArray(data) ? data : []);
  const present  = records.filter((r: any) => r.status === 'PRESENT').length;
  const total    = records.length;
  const pct      = total > 0 ? Math.round(present * 100 / total) : 0;
  const todayRec = records.find((r: any) => r.attendanceDate === today);

  // Notification state — fires when todayRec first appears
  const prevTodayRef = useRef<boolean>(false);
  const [justMarked, setJustMarked] = useState(false);
  useEffect(() => {
    if (todayRec && !prevTodayRef.current) {
      setJustMarked(true);
      toast.success(
        `\u2705 Attendance Marked! ${studentName} \u2014 ${new Date().toLocaleTimeString()}`,
        { duration: 7000, style: { background: '#065f46', color: '#fff', fontWeight: '600', fontSize: 14 } }
      );
      setTimeout(() => setJustMarked(false), 10000);
    }
    prevTodayRef.current = !!todayRec;
  }, [todayRec, studentName]);

  const selClass = classList.find((c: any) => String(c.id) === classId);
  const classLabel = selClass ? `${selClass.courseCode ?? ''} ${selClass.courseName ?? ''}`.trim() : `Class ${classId}`;

  return (
    <div>
      <PageTitle title={`My Attendance \u2014 ${classLabel}`} action={
        <span style={{ fontSize: 11, color: '#94a3b8' }}>Auto-refreshes every 8s</span>
      } />

      {/* Class selector */}
      <div style={{ ...card, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
        <label style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>\ud83d\udcda Select Class:</label>
        <select value={classId} onChange={e => setClassId(e.target.value)}
          style={{ ...inp, width: 280, display: 'inline' }}>
          {classList.length === 0
            ? <option value="1">Class 1</option>
            : classList.map((c: any) => (
              <option key={c.id} value={String(c.id)}>
                {c.courseCode ? `${c.courseCode} \u2014 ${c.courseName ?? ''} (Sec ${c.section ?? ''})` : `Class ${c.id}`}
              </option>
            ))}
        </select>
      </div>

      {/* TODAY BANNER */}
      <div style={{
        ...card, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 16,
        background: todayRec?.status === 'PRESENT' ? '#d1fae5' : '#fffbeb',
        border: `2px solid ${todayRec?.status === 'PRESENT' ? '#6ee7b7' : '#fcd34d'}`,
        transition: 'all 0.5s',
        boxShadow: justMarked ? '0 0 0 4px #bbf7d0' : undefined,
      }}>
        <div style={{ fontSize: 48, flexShrink: 0 }}>
          {todayRec?.status === 'PRESENT' ? '\u2705' : '\u23f3'}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 17, color: '#1e293b' }}>Today \u2014 {today}</div>
          {todayRec?.status === 'PRESENT' ? (
            <div style={{ fontSize: 13, color: '#065f46', marginTop: 4 }}>
              <strong>PRESENT</strong>
              &nbsp;\u00b7&nbsp;{(todayRec.method ?? 'FACE_RECOGNITION').replace(/_/g, ' ')}
              &nbsp;\u00b7&nbsp;
              <strong>{todayRec.markedAt ? new Date(todayRec.markedAt).toLocaleTimeString() : '\u2014'}</strong>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#92400e', marginTop: 4 }}>
              Not yet marked today \u2014 your attendance will appear here automatically once the
              staff runs the <strong>Smart Attendance camera</strong>.
            </div>
          )}
        </div>
        {todayRec?.status === 'PRESENT' && (
          <div style={{
            background: '#10b981', color: '#fff', borderRadius: 50,
            width: 56, height: 56, display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 24, flexShrink: 0,
          }}>\u2713</div>
        )}
      </div>

      {/* Smart system info notice */}
      {!todayRec && (
        <div style={{
          ...card, marginBottom: 14,
          background: '#f0f9ff', border: '1px solid #bae6fd',
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <div style={{ fontSize: 28 }}>\ud83c\udfac</div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#0369a1' }}>
              How attendance works
            </div>
            <div style={{ fontSize: 12, color: '#0c4a6e', marginTop: 2 }}>
              Your teacher runs the <strong>Smart Attendance</strong> system in class.
              The Python webcam automatically recognizes your face and marks you
              <strong> Present</strong> with a timestamp \u2014 no action needed from you.
              This page auto-refreshes every 8 seconds.
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <StatCard label="Total Classes" value={total} />
        <StatCard label="Present"       value={present} color="#10b981" />
        <StatCard label="Absent"        value={total - present} color="#ef4444" />
        <StatCard label="Percentage"    value={`${pct}%`}
          color={pct >= 75 ? '#10b981' : '#ef4444'}
          sub={pct < 75 ? 'Below minimum!' : 'Good standing'} />
      </div>

      {/* Progress bar */}
      {total > 0 && (
        <div style={{ ...card, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b', marginBottom: 5 }}>
            <span>Attendance Progress</span><span>{pct}%</span>
          </div>
          <div style={{ height: 10, background: '#f1f5f9', borderRadius: 5, overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: pct >= 75 ? '#10b981' : '#ef4444', borderRadius: 5, transition: 'width 0.5s' }} />
          </div>
          {pct < 75 && <div style={{ marginTop: 5, fontSize: 12, color: '#ef4444', fontWeight: 500 }}>\u26a0 Below 75% \u2014 risk of detention</div>}
        </div>
      )}

      {/* Attendance history table */}
      <div style={card}>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          Attendance History
          <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 400 }}>\u2014 marked automatically by Smart Attendance system</span>
        </div>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={TH}>Date</th>
                <th style={TH}>Status</th>
                <th style={TH}>Method</th>
                <th style={TH}>Time Marked</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0
                ? <tr><td colSpan={4}><Empty msg="No records yet \u2014 attendance will appear here once marked by the Smart Attendance system" /></td></tr>
                : [...records]
                    .sort((a: any, b: any) => (b.attendanceDate ?? '').localeCompare(a.attendanceDate ?? ''))
                    .map((r: any) => (
                  <tr key={r.id} style={{ background: r.attendanceDate === today ? '#f0fdf4' : undefined }}>
                    <td style={TD}>
                      <span style={{ fontWeight: r.attendanceDate === today ? 700 : 400 }}>{r.attendanceDate}</span>
                      {r.attendanceDate === today && (
                        <span style={{ marginLeft: 6, fontSize: 10, color: '#10b981', fontWeight: 700,
                          background: '#d1fae5', padding: '2px 5px', borderRadius: 3 }}>TODAY</span>
                      )}
                    </td>
                    <td style={TD}>
                      <Badge text={r.status} type={r.status === 'PRESENT' ? 'success' : r.status === 'ABSENT' ? 'danger' : 'warning'} />
                    </td>
                    <td style={{ ...TD, color: '#64748b' }}>{(r.method ?? '').replace(/_/g, ' ')}</td>
                    <td style={{ ...TD, color: '#94a3b8', fontSize: 12 }}>
                      {r.markedAt ? new Date(r.markedAt).toLocaleTimeString() : '\u2014'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        <div style={{ padding: '0.5rem 1rem', borderTop: '1px solid #f1f5f9', fontSize: 11, color: '#94a3b8' }}>
          Marked automatically by Python face recognition \u2014 saved to MySQL
        </div>
      </div>
    </div>
  );
}


function StudentGrades() {
  const { userId } = useSelector((s: RootState) => s.auth);
  const { data, isLoading } = useQuery({ queryKey: ['student-my-grades', userId], queryFn: () => gradeApi.studentSummary(userId!).then(r => r.data.data) });
  const d = data ?? {};
  const grades: any[] = Array.isArray(d.grades) ? d.grades : [];

  return (
    <div>
      <PageTitle title="My Grades" />
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <StatCard label="Average %" value={`${d.averagePercentage ?? 0}%`} color="#3b82f6" />
        <StatCard label="Grade"     value={d.gradeLetter ?? 'N/A'} color={d.gradeLetter?.startsWith('A') ? '#10b981' : d.gradeLetter === 'F' ? '#ef4444' : '#f59e0b'} />
        <StatCard label="Total Assessments" value={d.totalAssessments ?? 0} color="#8b5cf6" />
      </div>
      <div style={card}>
        {isLoading ? <Spinner /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>Assessment</th><th style={TH}>Obtained</th><th style={TH}>Max</th><th style={TH}>%</th><th style={TH}>Grade</th><th style={TH}>Date</th></tr></thead>
            <tbody>
              {grades.length === 0 ? <tr><td colSpan={6}><Empty msg="No grades recorded yet" /></td></tr> : grades.map((g: any) => (
                <tr key={g.id}>
                  <td style={TD}>{g.assessmentName}</td>
                  <td style={TD}>{g.marksObtained}</td>
                  <td style={TD}>{g.maxMarks}</td>
                  <td style={TD}>{g.percentage?.toFixed(1)}%</td>
                  <td style={TD}><Badge text={g.gradeLetter} type={g.gradeLetter?.startsWith('A') ? 'success' : g.gradeLetter === 'F' ? 'danger' : 'warning'} /></td>
                  <td style={TD}>{g.submittedAt?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Timetable colour palette per subject code ────────────────────────────
const SUBJECT_COLORS: Record<string, [string, string]> = {
  '23CS601-CCS':  ['#dbeafe', '#1d4ed8'],
  '23CS602-IP':   ['#ede9fe', '#6d28d9'],
  '23CS903-ESIOT':['#d1fae5', '#065f46'],
  '23PIT02-AD':   ['#fef3c7', '#92400e'],
  '23PIT04-UIUX': ['#fce7f3', '#9d174d'],
  '23OHS02-PRW':  ['#e0f2fe', '#0369a1'],
  'CT':           ['#fff7ed', '#c2410c'],
  'LIBRARY':      ['#f0fdf4', '#166534'],
  'Mini Project': ['#f5f3ff', '#4c1d95'],
  'MENTOR MEETING':['#fdf2f8','#86198f'],
};

function getSubjectColor(code: string | null, name: string | null): [string, string] {
  if (!code && !name) return ['#f8fafc', '#475569'];
  const key = code ?? name ?? '';
  for (const [k, v] of Object.entries(SUBJECT_COLORS)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  return ['#f1f5f9', '#334155'];
}

function StudentSchedule() {
  const DAYS  = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const PERIODS = [1, 2, 3, 4, 5, 6, 7];
  const PERIOD_TIMES: Record<number, string> = {
    1: '9:00 – 9:50 AM',
    2: '9:51 – 10:35 AM',
    3: '10:56 – 11:40 AM',
    4: '11:41 AM – 12:25 PM',
    5: '1:01 – 1:45 PM',
    6: '1:46 – 2:30 PM',
    7: '2:31 – 3:15 PM',
  };

  // Fetch timetable from backend (falls back to hardcoded if API not ready)
  const { data: ttData, isLoading } = useQuery({
    queryKey: ['student-timetable'],
    queryFn: async () => {
      try {
        const r = await fetch('http://localhost:8080/api/timetable');
        if (r.ok) {
          const j = await r.json();
          return (j.data ?? j) as any[];
        }
      } catch { /* fallback below */ }
      // Hardcoded fallback matching the uploaded timetable image
      return TIMETABLE_FALLBACK;
    },
    staleTime: 300000,
  });

  const rows: any[] = Array.isArray(ttData) ? ttData : TIMETABLE_FALLBACK;

  // Build lookup: day -> period -> slot
  const grid: Record<string, Record<number, any>> = {};
  DAYS.forEach(d => { grid[d] = {}; });
  rows.forEach((r: any) => {
    if (!r.is_break && r.day_name) {
      grid[r.day_name] = grid[r.day_name] ?? {};
      grid[r.day_name][r.period] = r;
    }
  });

  // Today highlight
  const todayIdx = new Date().getDay(); // 0=Sun,1=Mon...5=Fri,6=Sat
  const todayName = todayIdx >= 1 && todayIdx <= 5 ? DAYS[todayIdx - 1] : null;

  const cellStyle = (bg: string, border: string, isToday: boolean): React.CSSProperties => ({
    background: bg, border: `1px solid ${border}`,
    borderRadius: 6, padding: '6px 8px', minHeight: 58,
    boxShadow: isToday ? `0 0 0 2px ${border}` : undefined,
  });

  const thStyle: React.CSSProperties = {
    padding: '8px 10px', fontWeight: 700, fontSize: 12,
    background: '#0f172a', color: '#f8fafc',
    textAlign: 'center' as const, whiteSpace: 'nowrap' as const,
    border: '1px solid #1e293b',
  };

  const tdStyle: React.CSSProperties = {
    padding: '4px 6px', verticalAlign: 'top' as const,
    border: '1px solid #e2e8f0', minWidth: 110,
  };

  return (
    <div>
      <PageTitle title="My Timetable" action={
        <span style={{ fontSize: 11, color: '#94a3b8' }}>
          {todayName ? `Today: ${todayName}` : 'Weekend'}
        </span>
      } />

      {/* Legend */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {Object.entries(SUBJECT_COLORS).slice(0, 7).map(([code, [bg, col]]) => (
          <span key={code} style={{
            background: bg, color: col, border: `1px solid ${col}40`,
            borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 600,
          }}>{code}</span>
        ))}
      </div>

      {isLoading ? <Spinner /> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 700, fontSize: 12 }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, background: '#1e293b', minWidth: 80 }}>Period</th>
                <th style={{ ...thStyle, background: '#1e293b', minWidth: 130 }}>Time</th>
                {DAYS.map(d => (
                  <th key={d} style={{
                    ...thStyle,
                    background: d === todayName ? '#1d4ed8' : '#0f172a',
                    minWidth: 130,
                  }}>
                    {d}
                    {d === todayName && (
                      <span style={{ display: 'block', fontSize: 9, fontWeight: 400,
                        color: '#bfdbfe', marginTop: 2 }}>● TODAY</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* BREAK row after period 2 */}
              {PERIODS.map((period, idx) => {
                const showBreakBefore  = period === 3; // morning break before period 3
                const showLunchBefore  = period === 5; // lunch before period 5
                return (
                  <React.Fragment key={period}>
                    {showBreakBefore && (
                      <tr style={{ background: '#fef9c3' }}>
                        <td colSpan={2} style={{ ...tdStyle, textAlign: 'center', fontWeight: 700,
                          fontSize: 11, color: '#854d0e', background: '#fef9c3', padding: '6px' }}>
                          ☕ BREAK &nbsp; 10:36 – 10:55 AM
                        </td>
                        {DAYS.map(d => (
                          <td key={d} style={{ ...tdStyle, background: '#fef9c3' }} />
                        ))}
                      </tr>
                    )}
                    {showLunchBefore && (
                      <tr style={{ background: '#fce7f3' }}>
                        <td colSpan={2} style={{ ...tdStyle, textAlign: 'center', fontWeight: 700,
                          fontSize: 11, color: '#9d174d', background: '#fce7f3', padding: '6px' }}>
                          🍽 LUNCH BREAK &nbsp; 12:26 – 1:00 PM
                        </td>
                        {DAYS.map(d => (
                          <td key={d} style={{ ...tdStyle, background: '#fce7f3' }} />
                        ))}
                      </tr>
                    )}
                    <tr style={{ background: idx % 2 === 0 ? '#fff' : '#fafafa' }}>
                      {/* Period number */}
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700,
                        color: '#1e293b', background: '#f8fafc', fontSize: 15 }}>
                        {period}
                      </td>
                      {/* Time */}
                      <td style={{ ...tdStyle, background: '#f8fafc', color: '#475569',
                        fontSize: 10, whiteSpace: 'nowrap' }}>
                        {PERIOD_TIMES[period]}
                      </td>
                      {/* Each day */}
                      {DAYS.map(day => {
                        const slot  = grid[day]?.[period];
                        const isToday = day === todayName;
                        if (!slot || (!slot.subject_code && !slot.subject_name)) {
                          return (
                            <td key={day} style={{ ...tdStyle,
                              background: isToday ? '#eff6ff' : undefined }}>
                              <div style={{ height: 40 }} />
                            </td>
                          );
                        }
                        const [bg, col] = getSubjectColor(slot.subject_code, slot.subject_name);
                        return (
                          <td key={day} style={{ ...tdStyle }}>
                            <div style={cellStyle(bg, col, isToday)}>
                              {slot.subject_code && (
                                <div style={{ fontWeight: 700, fontSize: 11, color: col,
                                  marginBottom: 2 }}>
                                  {slot.subject_code}
                                </div>
                              )}
                              <div style={{ fontSize: 10, color: col, opacity: 0.85,
                                lineHeight: 1.3 }}>
                                {slot.subject_name ?? ''}
                              </div>
                              {slot.staff_code && (
                                <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b',
                                  marginTop: 3 }}>
                                  {slot.staff_code}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: 12, fontSize: 11, color: '#94a3b8' }}>
        Schedule loaded from database · Contact admin to update
      </div>
    </div>
  );
}

// ── Hardcoded timetable fallback (from uploaded image) ─────────────────────
const TIMETABLE_FALLBACK = [
  // Day 1
  {day_name:'Monday',   period:1, subject_code:null,            subject_name:'Mini Project',           staff_code:'SSJ', is_break:0},
  {day_name:'Monday',   period:2, subject_code:null,            subject_name:null,                     staff_code:null,  is_break:0},
  {day_name:'Monday',   period:3, subject_code:'23CS601-CCS',   subject_name:'Computer Comm. Systems', staff_code:'AAP', is_break:0},
  {day_name:'Monday',   period:4, subject_code:'23PIT02-AD',    subject_name:'Application Dev',        staff_code:'SSJ', is_break:0},
  {day_name:'Monday',   period:5, subject_code:'LIBRARY',       subject_name:'Library',                staff_code:'AAP', is_break:0},
  {day_name:'Monday',   period:6, subject_code:'23CS903-ESIOT', subject_name:'Embedded Sys & IoT',     staff_code:'SMV', is_break:0},
  {day_name:'Monday',   period:7, subject_code:'23CS602-IP',    subject_name:'Image Processing',       staff_code:'BMD', is_break:0},
  // Day 2
  {day_name:'Tuesday',  period:1, subject_code:'23CS602-IP',    subject_name:'Image Processing',       staff_code:'BMD', is_break:0},
  {day_name:'Tuesday',  period:2, subject_code:null,            subject_name:null,                     staff_code:null,  is_break:0},
  {day_name:'Tuesday',  period:3, subject_code:'23OHS02-PRW',   subject_name:'Professional Writing',   staff_code:'AMS', is_break:0},
  {day_name:'Tuesday',  period:4, subject_code:'23PIT02-AD',    subject_name:'Application Dev',        staff_code:'SSJ', is_break:0},
  {day_name:'Tuesday',  period:5, subject_code:'23CS601-CCS',   subject_name:'Computer Comm. Systems', staff_code:'AAP', is_break:0},
  {day_name:'Tuesday',  period:6, subject_code:'23PIT04-UIUX',  subject_name:'UI/UX Design',           staff_code:'MAI', is_break:0},
  {day_name:'Tuesday',  period:7, subject_code:'23CS903-ESIOT', subject_name:'Embedded Sys & IoT',     staff_code:'SMV', is_break:0},
  // Day 3
  {day_name:'Wednesday',period:1, subject_code:'23CS601-CCS',   subject_name:'Computer Comm. Systems', staff_code:'AAP', is_break:0},
  {day_name:'Wednesday',period:2, subject_code:'23OHS02-PRW',   subject_name:'Professional Writing',   staff_code:'AMS', is_break:0},
  {day_name:'Wednesday',period:3, subject_code:'23PIT04-UIUX',  subject_name:'UI/UX Design',           staff_code:'MAI', is_break:0},
  {day_name:'Wednesday',period:4, subject_code:null,            subject_name:null,                     staff_code:null,  is_break:0},
  {day_name:'Wednesday',period:5, subject_code:'23PIT02-AD',    subject_name:'Application Dev',        staff_code:'SSJ', is_break:0},
  {day_name:'Wednesday',period:6, subject_code:'23CS602-IP',    subject_name:'Image Processing',       staff_code:'BMD', is_break:0},
  {day_name:'Wednesday',period:7, subject_code:'23PIT04-UIUX',  subject_name:'UI/UX Design',           staff_code:'MAI', is_break:0},
  // Day 4
  {day_name:'Thursday', period:1, subject_code:null,            subject_name:'Mini Project',           staff_code:'AJA', is_break:0},
  {day_name:'Thursday', period:2, subject_code:null,            subject_name:null,                     staff_code:null,  is_break:0},
  {day_name:'Thursday', period:3, subject_code:'23CS602-IP',    subject_name:'Image Processing',       staff_code:'BMD', is_break:0},
  {day_name:'Thursday', period:4, subject_code:'23OHS02-PRW',   subject_name:'Professional Writing',   staff_code:'AMS', is_break:0},
  {day_name:'Thursday', period:5, subject_code:'23CS601-CCS',   subject_name:'Computer Comm. Systems', staff_code:'AAP', is_break:0},
  {day_name:'Thursday', period:6, subject_code:'23PIT04-UIUX',  subject_name:'UI/UX Design',           staff_code:'MAI', is_break:0},
  {day_name:'Thursday', period:7, subject_code:'23CS903-ESIOT', subject_name:'Embedded Sys & IoT',     staff_code:'SMV', is_break:0},
  // Day 5
  {day_name:'Friday',   period:1, subject_code:'23PIT02-AD',    subject_name:'Application Dev',        staff_code:'SSJ', is_break:0},
  {day_name:'Friday',   period:2, subject_code:null,            subject_name:null,                     staff_code:null,  is_break:0},
  {day_name:'Friday',   period:3, subject_code:'CT',            subject_name:'Competitive Training',   staff_code:'PMP', is_break:0},
  {day_name:'Friday',   period:4, subject_code:'23CS601-CCS',   subject_name:'Computer Comm. Systems', staff_code:'AAP', is_break:0},
  {day_name:'Friday',   period:5, subject_code:'23CS903-ESIOT', subject_name:'Embedded Sys & IoT',     staff_code:'SMV', is_break:0},
  {day_name:'Friday',   period:6, subject_code:null,            subject_name:null,                     staff_code:null,  is_break:0},
  {day_name:'Friday',   period:7, subject_code:null,            subject_name:'MENTOR MEETING',         staff_code:'RJP,AAP', is_break:0},
];

function StudentLeave() {
  const client = useQC();
  const [showForm, setShowForm] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['student-my-leave'], queryFn: () => leaveApi.myRequests().then(r => r.data.data) });
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<any>();
  const submitMutation = useMutation({ mutationFn: (d: any) => leaveApi.submit(d), onSuccess: () => { client.invalidateQueries({ queryKey: ['student-my-leave'] }); toast.success('Leave request submitted!'); setShowForm(false); reset(); }, onError: () => toast.error('Failed to submit') });
  const leaves: any[] = Array.isArray(data) ? data : [];

  return (
    <div>
      <PageTitle title="Leave Requests" action={<button style={btn()} onClick={() => setShowForm(true)}>+ Apply Leave</button>} />
      <div style={card}>
        {isLoading ? <Spinner /> : leaves.length === 0 ? <Empty msg="No leave requests yet. Click '+ Apply Leave' to submit one." /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={TH}>From</th><th style={TH}>To</th><th style={TH}>Days</th><th style={TH}>Reason</th><th style={TH}>Status</th><th style={TH}>Reviewed By</th></tr></thead>
            <tbody>
              {leaves.map((l: any) => {
                const days = Math.ceil((new Date(l.toDate).getTime() - new Date(l.fromDate).getTime()) / 86400000) + 1;
                return (
                  <tr key={l.id}>
                    <td style={TD}>{l.fromDate}</td>
                    <td style={TD}>{l.toDate}</td>
                    <td style={TD}>{days} day{days > 1 ? 's' : ''}</td>
                    <td style={TD}>{l.reason}</td>
                    <td style={TD}><Badge text={l.status} type={l.status === 'APPROVED' ? 'success' : l.status === 'REJECTED' ? 'danger' : 'warning'} /></td>
                    <td style={{ ...TD, color: '#64748b' }}>{l.reviewedBy ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {showForm && (
        <Modal title="Apply for Leave" onClose={() => { setShowForm(false); reset(); }}>
          <form onSubmit={handleSubmit((d) => submitMutation.mutate(d))}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="From Date"><input {...register('fromDate', { required: true })} type="date" style={inp} /></Field>
              <Field label="To Date"><input {...register('toDate', { required: true })} type="date" style={inp} /></Field>
            </div>
            <Field label="Reason for leave">
              <textarea {...register('reason', { required: true })} style={{ ...inp, minHeight: 90, resize: 'vertical' }} placeholder="Describe your reason for leave…" />
            </Field>
            <button type="submit" disabled={isSubmitting} style={{ ...btn(), width: '100%', marginTop: 8 }}>{isSubmitting ? 'Submitting…' : 'Submit Request'}</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function StudentProfile() {
  const { email, role, userId } = useSelector((s: RootState) => s.auth);
  const { data } = useQuery({ queryKey: ['student-dashboard'], queryFn: () => studentApi.myDashboard().then(r => r.data.data) });
  const d = data ?? {};
  const initial = (d.fullName ?? email ?? 'S').charAt(0).toUpperCase();
  const userKey = String(userId ?? email ?? 'student');
  const [profileImg, setProfileImg] = useState<string | null>(() => getProfileImage(userKey));
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB'); return; }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setProfileImg(dataUrl);
      saveProfileImage(userKey, dataUrl);
      setUploading(false);
      toast.success('✅ Profile photo updated!');
    };
    reader.onerror = () => { setUploading(false); toast.error('Failed to read image'); };
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    const imgs = loadProfileImages();
    delete imgs[userKey];
    localStorage.setItem(PROFILE_IMG_KEY, JSON.stringify(imgs));
    setProfileImg(null);
    toast.success('Photo removed');
  }

  return (
    <div>
      <PageTitle title="My Profile" />
      <div style={{ ...card, maxWidth: 540 }}>
        {/* Profile header with image upload */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: '1.5rem', paddingBottom: '1.5rem', borderBottom: '1px solid #e2e8f0' }}>
          {/* Avatar with camera overlay */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            {profileImg ? (
              <img
                src={profileImg}
                alt="Profile"
                style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '3px solid #3b82f6', display: 'block' }}
              />
            ) : (
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, #3b82f6, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 32, fontWeight: 700, border: '3px solid #3b82f6' }}>
                {initial}
              </div>
            )}
            {/* Camera overlay button */}
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              style={{
                position: 'absolute', bottom: 0, right: 0,
                width: 26, height: 26, borderRadius: '50%',
                background: '#1e293b', border: '2px solid #fff',
                color: '#fff', fontSize: 12, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
              title="Change photo">
              {uploading ? '⏳' : '📷'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleImageChange}
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#0f172a' }}>{d.fullName ?? 'Student'}</div>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>{email}</div>
            <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Badge text={role ?? 'STUDENT'} type="info" />
              {d.department && <Badge text={d.department} type="success" />}
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
              <button
                onClick={() => fileRef.current?.click()}
                style={btn('#3b82f6', { fontSize: 12, padding: '0.35rem 0.85rem' })}>
                📷 {profileImg ? 'Change Photo' : 'Upload Photo'}
              </button>
              {profileImg && (
                <button
                  onClick={removePhoto}
                  style={btn('#ef4444', { fontSize: 12, padding: '0.35rem 0.85rem' })}>
                  🗑 Remove
                </button>
              )}
            </div>
            {!profileImg && (
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>
                JPG, PNG, GIF up to 5MB
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '0.9rem' }}>
            <div style={{ fontSize: 12, color: '#166534', marginBottom: 4 }}>📅 Attendance</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: d.attendancePercentage >= 75 ? '#16a34a' : '#dc2626' }}>{d.attendancePercentage ?? 0}%</div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{d.attendancePercentage >= 75 ? 'Good standing' : 'Below 75% — at risk'}</div>
          </div>
          <div style={{ background: '#faf5ff', border: '1px solid #e9d5ff', borderRadius: 8, padding: '0.9rem' }}>
            <div style={{ fontSize: 12, color: '#6b21a8', marginBottom: 4 }}>🎓 Overall Grade</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#7c3aed' }}>{d.gpa ?? 'N/A'}</div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Current GPA</div>
          </div>
        </div>

        {/* Info rows */}
        {[
          ['🆔 Student ID', d.rollNumber ?? d.id ?? '—'],
          ['📚 Department',  d.department ?? '—'],
          ['🏛 Section',     d.section ?? '—'],
          ['📱 Phone',       d.phone ?? '—'],
        ].map(([label, value]) => (
          <div key={label as string} style={{ display: 'flex', padding: '0.55rem 0', borderBottom: '1px solid #f1f5f9', fontSize: 14 }}>
            <span style={{ color: '#64748b', minWidth: 140 }}>{label}</span>
            <span style={{ fontWeight: 500, color: '#1e293b' }}>{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════
   FEE MANAGEMENT (localStorage-backed, shared via key)
   Admin creates fee notices → visible on all student dashboards
══════════════════════════════════════ */

const FEES_KEY = 'smart_attendance_fees_v1';

interface FeeNotice {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  description: string;
  createdAt: string;
  type: 'TUITION' | 'EXAM' | 'LIBRARY' | 'HOSTEL' | 'OTHER';
}

function loadFees(): FeeNotice[] {
  try { return JSON.parse(localStorage.getItem(FEES_KEY) ?? '[]'); } catch { return []; }
}
function saveFees(fees: FeeNotice[]) { localStorage.setItem(FEES_KEY, JSON.stringify(fees)); }

function useFees() {
  const [fees, setFeesState] = useState<FeeNotice[]>(loadFees);
  const refresh = () => setFeesState(loadFees());
  const add = (f: Omit<FeeNotice, 'id' | 'createdAt'>) => {
    const updated = [{ ...f, id: Date.now().toString(), createdAt: new Date().toISOString() }, ...loadFees()];
    saveFees(updated); setFeesState(updated);
  };
  const remove = (id: string) => {
    const updated = loadFees().filter(f => f.id !== id);
    saveFees(updated); setFeesState(updated);
  };
  return { fees, add, remove, refresh };
}

function feeTypeColor(type: string) {
  const m: Record<string, string> = {
    TUITION: '#3b82f6', EXAM: '#8b5cf6', LIBRARY: '#f59e0b',
    HOSTEL: '#10b981', OTHER: '#64748b'
  };
  return m[type] ?? '#64748b';
}

function FeeCard({ f, onDelete }: { f: FeeNotice; onDelete?: () => void }) {
  const due  = new Date(f.dueDate);
  const now  = new Date();
  const days = Math.ceil((due.getTime() - now.getTime()) / 86400000);
  const overdue = days < 0;
  const urgent  = !overdue && days <= 7;

  return (
    <div style={{
      border: `2px solid ${overdue ? '#ef4444' : urgent ? '#f59e0b' : '#e2e8f0'}`,
      borderRadius: 10, padding: '1rem 1.2rem', background: overdue ? '#fff5f5' : urgent ? '#fffbeb' : '#fff',
      display: 'flex', alignItems: 'center', gap: 14
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: '50%', background: feeTypeColor(f.type),
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontSize: 20, flexShrink: 0
      }}>
        {f.type === 'TUITION' ? '📚' : f.type === 'EXAM' ? '📝' : f.type === 'LIBRARY' ? '📖' : f.type === 'HOSTEL' ? '🏠' : '💳'}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>{f.title}</span>
          <span style={{
            background: feeTypeColor(f.type), color: '#fff',
            fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 10
          }}>{f.type}</span>
          {overdue && <span style={{ background: '#fee2e2', color: '#dc2626', fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 10 }}>OVERDUE</span>}
          {urgent && !overdue && <span style={{ background: '#fef3c7', color: '#92400e', fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 10 }}>DUE SOON</span>}
        </div>
        {f.description && <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{f.description}</div>}
        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
          Due: <strong style={{ color: overdue ? '#dc2626' : urgent ? '#d97706' : '#374151' }}>{f.dueDate}</strong>
          {!overdue && <span style={{ marginLeft: 6 }}>({days === 0 ? 'Today!' : `${days} day${days !== 1 ? 's' : ''} left`})</span>}
          {overdue && <span style={{ marginLeft: 6, color: '#dc2626' }}>({Math.abs(days)} day{Math.abs(days) !== 1 ? 's' : ''} overdue)</span>}
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: overdue ? '#dc2626' : '#1e293b' }}>
          ₹{f.amount.toLocaleString('en-IN')}
        </div>
        {onDelete && (
          <button onClick={onDelete}
            style={{ marginTop: 6, ...btn('#ef4444', { fontSize: 11, padding: '3px 10px' }) }}>
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

function AdminFees() {
  const { fees, add, remove, refresh } = useFees();
  const [showForm, setShowForm] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<any>();
  useEffect(() => { refresh(); }, []);

  const onSubmit = (d: any) => {
    add({ title: d.title, amount: Number(d.amount), dueDate: d.dueDate, description: d.description ?? '', type: d.type });
    toast.success('Fee notice published to all students!');
    setShowForm(false); reset();
  };

  const totalDue   = fees.reduce((s, f) => s + f.amount, 0);
  const overdueCount = fees.filter(f => new Date(f.dueDate) < new Date()).length;

  return (
    <div>
      <PageTitle title="Fee Management" action={<button style={btn()} onClick={() => setShowForm(true)}>+ Add Fee Notice</button>} />

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <StatCard label="Active Notices" value={fees.length} color="#3b82f6" />
        <StatCard label="Total Amount" value={`₹${totalDue.toLocaleString('en-IN')}`} color="#8b5cf6" />
        <StatCard label="Overdue" value={overdueCount} color={overdueCount > 0 ? '#ef4444' : '#10b981'} sub={overdueCount > 0 ? 'Requires attention' : 'All on track'} />
      </div>

      <div style={{ ...card, marginBottom: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>📢 Published Fee Notices</div>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 14 }}>
          All notices below are visible on every student's dashboard in real time.
        </div>
        {fees.length === 0
          ? <Empty msg="No fee notices yet — click '+ Add Fee Notice' to publish one" />
          : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {fees.map(f => <FeeCard key={f.id} f={f} onDelete={() => { remove(f.id); toast.success('Notice removed'); }} />)}
            </div>
        }
      </div>

      {showForm && (
        <Modal title="📋 Publish Fee Notice" onClose={() => { setShowForm(false); reset(); }}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Field label="Notice Title">
              <input {...register('title', { required: true })} style={inp} placeholder="e.g. Semester Tuition Fee" />
              {errors.title && <span style={ERR}>Required</span>}
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="Fee Amount (₹)">
                <input {...register('amount', { required: true, min: 1 })} type="number" style={inp} placeholder="e.g. 45000" />
                {errors.amount && <span style={ERR}>Required</span>}
              </Field>
              <Field label="Due Date">
                <input {...register('dueDate', { required: true })} type="date" style={inp}
                  min={new Date().toISOString().split('T')[0]} />
                {errors.dueDate && <span style={ERR}>Required</span>}
              </Field>
            </div>
            <Field label="Fee Type">
              <select {...register('type', { required: true })} style={inp}>
                <option value="TUITION">📚 Tuition Fee</option>
                <option value="EXAM">📝 Exam Fee</option>
                <option value="LIBRARY">📖 Library Fee</option>
                <option value="HOSTEL">🏠 Hostel Fee</option>
                <option value="OTHER">💳 Other</option>
              </select>
            </Field>
            <Field label="Description (optional)">
              <textarea {...register('description')} style={{ ...inp, minHeight: 72, resize: 'vertical' }}
                placeholder="Additional details for students…" />
            </Field>
            <div style={{ background: '#eff6ff', borderRadius: 8, padding: '0.75rem', fontSize: 12, color: '#1e40af', marginBottom: 12 }}>
              💡 This notice will immediately appear on all students' dashboards and Fee page.
            </div>
            <button type="submit" style={{ ...btn('#10b981'), width: '100%', padding: '0.7rem', fontWeight: 600 }}>
              📢 Publish to All Students
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function StudentFees() {
  const { fees, refresh } = useFees();
  useEffect(() => { refresh(); }, []);

  const now = new Date();
  const overdue  = fees.filter(f => new Date(f.dueDate) < now);
  const upcoming = fees.filter(f => new Date(f.dueDate) >= now);
  const total    = fees.reduce((s, f) => s + f.amount, 0);

  return (
    <div>
      <PageTitle title="My Fee Notices" />

      {fees.length === 0 ? (
        <div style={{ ...card, textAlign: 'center', padding: '3rem' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
          <div style={{ fontWeight: 700, fontSize: 16, color: '#065f46' }}>No Fee Notices</div>
          <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 6 }}>You have no pending fee payments.</div>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
            <StatCard label="Total Notices"  value={fees.length}   color="#3b82f6" />
            <StatCard label="Total Payable"  value={`₹${total.toLocaleString('en-IN')}`} color="#8b5cf6" />
            <StatCard label="Overdue"        value={overdue.length} color={overdue.length > 0 ? '#ef4444' : '#10b981'} sub={overdue.length > 0 ? 'Pay immediately!' : 'None overdue'} />
            <StatCard label="Upcoming"       value={upcoming.length} color="#f59e0b" />
          </div>

          {overdue.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#dc2626', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                ⚠️ Overdue Payments
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {overdue.map(f => <FeeCard key={f.id} f={f} />)}
              </div>
            </div>
          )}

          {upcoming.length > 0 && (
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b', marginBottom: 10 }}>
                📅 Upcoming Payments
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {upcoming.map(f => <FeeCard key={f.id} f={f} />)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ── Fee notice banner for student dashboard ── */
function StudentFeeBanner() {
  const fees = loadFees();
  if (fees.length === 0) return null;
  const now = new Date();
  const overdue  = fees.filter(f => new Date(f.dueDate) < now).length;
  const urgentSoon = fees.filter(f => {
    const d = new Date(f.dueDate); const days = Math.ceil((d.getTime() - now.getTime()) / 86400000);
    return days >= 0 && days <= 7;
  }).length;
  const urgent = overdue > 0 || urgentSoon > 0;
  return (
    <div style={{
      ...card, marginBottom: 14,
      background: urgent ? '#fff5f5' : '#eff6ff',
      border: `2px solid ${urgent ? '#fca5a5' : '#bfdbfe'}`,
      display: 'flex', alignItems: 'center', gap: 14
    }}>
      <div style={{ fontSize: 32 }}>{urgent ? '⚠️' : '💳'}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: urgent ? '#dc2626' : '#1e40af' }}>
          {overdue > 0 ? `${overdue} Overdue Fee Payment${overdue > 1 ? 's' : ''}!` : `${fees.length} Fee Notice${fees.length > 1 ? 's' : ''} Pending`}
        </div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
          Total: ₹{fees.reduce((s, f) => s + f.amount, 0).toLocaleString('en-IN')} due
          {urgentSoon > 0 && !overdue && ` · ${urgentSoon} due within 7 days`}
        </div>
      </div>
      <a href="/student/fees" style={{ ...btn(urgent ? '#dc2626' : '#3b82f6', { textDecoration: 'none', fontSize: 12 }) }}>
        View Details →
      </a>
    </div>
  );
}

/* ══════════════════════════════════════
   ROUTER
══════════════════════════════════════ */
export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={qc}>
        <BrowserRouter>
          <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/unauthorized" element={<div style={{ padding: '3rem', textAlign: 'center' }}><h2>403 — Access Denied</h2></div>} />

            {/* ADMIN */}
            <Route element={<RequireAuth roles={['ADMIN']} />}>
              <Route element={<Layout />}>
                <Route path="/admin/dashboard"  element={<AdminDashboard />} />
                <Route path="/admin/students"   element={<AdminStudents />} />
                <Route path="/admin/staff"      element={<AdminStaff />} />
                <Route path="/admin/classes"    element={<AdminClasses />} />
                <Route path="/admin/attendance" element={<AdminAttendance />} />
                <Route path="/admin/grades"     element={<AdminGrades />} />
                <Route path="/admin/leave"      element={<AdminLeave />} />
                <Route path="/admin/fees"       element={<AdminFees />} />
                <Route path="/admin/reports"    element={<AdminReports />} />
                <Route path="/admin/settings"   element={<AdminSettings />} />
              </Route>
            </Route>

            {/* STAFF */}
            <Route element={<RequireAuth roles={['STAFF']} />}>
              <Route element={<Layout />}>
                <Route path="/staff/dashboard"       element={<StaffDashboard />} />
                <Route path="/staff/attendance/mark" element={<StaffMarkAttendance />} />
                <Route path="/staff/assignments"     element={<StaffAssignments />} />
                <Route path="/staff/analytics"       element={<StaffAnalytics />} />
                <Route path="/staff/grades"          element={<StaffGrades />} />
                <Route path="/staff/leave"           element={<StaffLeave />} />
              </Route>
            </Route>

            {/* STUDENT */}
            <Route element={<RequireAuth roles={['STUDENT']} />}>
              <Route element={<Layout />}>
                <Route path="/student/dashboard"    element={<StudentDashboard />} />
                <Route path="/student/attendance"   element={<StudentAttendance />} />
                <Route path="/student/assignments"  element={<StudentAssignments />} />
                <Route path="/student/grades"       element={<StudentGrades />} />
                <Route path="/student/fees"         element={<StudentFees />} />
                <Route path="/student/schedule"     element={<StudentSchedule />} />
                <Route path="/student/leave"        element={<StudentLeave />} />
                <Route path="/student/profile"      element={<StudentProfile />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}
