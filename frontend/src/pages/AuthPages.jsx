import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, MailCheck, AlertCircle, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

const registerSchema = z.object({
  full_name: z.string().min(3, 'Nama minimal 3 karakter'),
  email: z.string().email('Format email tidak valid'),
  whatsapp: z.string().min(9, 'Nomor WhatsApp minimal 9 digit'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  confirm_password: z.string(),
}).refine((d) => d.password === d.confirm_password, {
  message: 'Konfirmasi password tidak cocok',
  path: ['confirm_password'],
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      const user = await login(values.email, values.password);
      const isAdmin = user.roles?.some((r) => r !== 'PARTICIPANT');
      navigate(isAdmin ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal masuk. Periksa email dan password Anda.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-7 sm:p-8">
        <Link to="/" className="flex items-center gap-2 font-bold text-slate-900 mb-6">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          <span>Tryout CPNS 2026–2027</span>
        </Link>
        <h1 className="text-2xl font-extrabold text-slate-900">Masuk ke Akun</h1>
        <p className="text-sm text-slate-500 mt-1">Gunakan email dan password yang telah terdaftar.</p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input {...register('email')} type="email" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="nama@email.com" />
            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input {...register('password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="••••••••" />
            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
          </div>
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs font-medium text-blue-600 hover:underline">Lupa password?</Link>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />} Masuk
          </button>
        </form>

        <div className="mt-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
          <p className="font-semibold text-slate-700 mb-1">Akun Demo:</p>
          <p>Peserta: <code>peserta@tryoutcpns.id</code> / <code>Peserta123!</code></p>
          <p>Admin: <code>admin@tryoutcpns.id</code> / <code>Admin123!</code></p>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Belum punya akun? <Link to="/register" className="text-blue-600 font-semibold hover:underline">Daftar Sekarang</Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      const res = await api.post('/auth/register', values);
      setSuccessMsg(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Registrasi gagal.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-7 sm:p-8">
        <Link to="/" className="flex items-center gap-2 font-bold text-slate-900 mb-6">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          <span>Tryout CPNS 2026–2027</span>
        </Link>
        <h1 className="text-2xl font-extrabold text-slate-900">Buat Akun Peserta</h1>
        <p className="text-sm text-slate-500 mt-1">Daftar untuk memilih jadwal batch tryout CAT.</p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
        )}
        {successMsg ? (
          <div className="mt-6 p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm space-y-3">
            <div className="flex items-center gap-2 font-bold text-base"><MailCheck className="w-5 h-5" /> Registrasi Berhasil!</div>
            <p>{successMsg}</p>
            <Link to="/login" className="inline-block px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Ke Halaman Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap</label>
              <input {...register('full_name')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Contoh: Andi Wijaya" />
              {errors.full_name && <p className="text-xs text-rose-600 mt-1">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input {...register('email')} type="email" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="andi@email.com" />
              {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nomor WhatsApp</label>
              <input {...register('whatsapp')} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="0812xxxxxxxx" />
              {errors.whatsapp && <p className="text-xs text-rose-600 mt-1">{errors.whatsapp.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input {...register('password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Minimal 8 karakter" />
              {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Konfirmasi Password</label>
              <input {...register('confirm_password')} type="password" className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" />
              {errors.confirm_password && <p className="text-xs text-rose-600 mt-1">{errors.confirm_password.message}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-60">
              {isSubmitting ? 'Memproses...' : 'Daftar Sekarang'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Sudah punya akun? <Link to="/login" className="text-blue-600 font-semibold hover:underline">Masuk</Link>
        </p>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState({ loading: true, ok: false, message: '' });

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus({ loading: false, ok: false, message: 'Token verifikasi tidak ditemukan.' });
      return;
    }
    api.get(`/auth/verify-email?token=${token}`)
      .then((res) => setStatus({ loading: false, ok: true, message: res.data.message }))
      .catch((err) => setStatus({ loading: false, ok: false, message: err.response?.data?.message || 'Verifikasi gagal.' }));
  }, [params]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 text-center">
        {status.loading ? (
          <p className="text-slate-600">Memverifikasi email Anda...</p>
        ) : (
          <>
            <h1 className={`text-xl font-bold ${status.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
              {status.ok ? 'Verifikasi Berhasil' : 'Verifikasi Gagal'}
            </h1>
            <p className="text-sm text-slate-600 mt-2">{status.message}</p>
            <Link to="/login" className="mt-6 inline-block px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold">
              Masuk ke Akun
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await api.post('/auth/forgot-password', { email });
    setMsg(res.data.message);
  };
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200">
        <h1 className="text-xl font-bold text-slate-900">Lupa Password</h1>
        <p className="text-sm text-slate-500 mt-1">Masukkan email Anda untuk menerima tautan reset password.</p>
        {msg && <div className="mt-4 p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">{msg}</div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="Email terdaftar" />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm">Kirim Tautan Reset</button>
        </form>
        <Link to="/login" className="block text-center text-sm text-blue-600 mt-4">Kembali ke Login</Link>
      </div>
    </div>
  );
}
