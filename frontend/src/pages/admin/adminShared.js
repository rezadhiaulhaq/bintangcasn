import {
  LayoutDashboard, Users, Calendar, CreditCard, BookOpen,
  Activity, Settings, Trophy, Shield, Tag, BarChart3, FolderDown, ShieldCheck, Mail, Share2
} from 'lucide-react';
import api from '../../services/api';

export const adminNav = [
  { to: '/admin', label: 'Statistik', icon: LayoutDashboard, permissions: ['VIEW_MONITORING', 'VERIFY_PAYMENTS', 'MANAGE_BATCHES'] },
  { to: '/admin/analytics', label: 'Analitik Pengunjung', icon: BarChart3, permissions: ['VIEW_MONITORING', 'VERIFY_PAYMENTS', 'MANAGE_BATCHES'] },
  { to: '/admin/payments', label: 'Validasi Pembayaran', icon: CreditCard, permissions: ['VERIFY_PAYMENTS'] },
  { to: '/admin/referrals', label: 'Referal & Sumber', icon: Share2, permissions: ['VERIFY_PAYMENTS', 'MANAGE_BATCHES', 'MANAGE_SETTINGS'] },
  { to: '/admin/batches', label: 'Jadwal & Batch', icon: Calendar, permissions: ['MANAGE_BATCHES'] },
  { to: '/admin/packages', label: 'Paket & Harga', icon: Tag, permissions: ['MANAGE_SETTINGS', 'MANAGE_BATCHES'] },
  { to: '/admin/modules', label: 'Modul & Link GDrive', icon: FolderDown, permissions: ['MANAGE_SETTINGS', 'MANAGE_BATCHES'] },
  { to: '/admin/mail', label: 'Kotak Masuk & Email', icon: Mail, permissions: ['MANAGE_SETTINGS', 'VERIFY_PAYMENTS', 'MANAGE_BATCHES'] },
  { to: '/admin/questions', label: 'Bank Soal & Excel', icon: BookOpen, permissions: ['MANAGE_QUESTIONS'] },
  { to: '/admin/monitoring', label: 'Monitoring Peserta', icon: Activity, permissions: ['VIEW_MONITORING'] },
  { to: '/admin/results', label: 'Hasil & Ranking', icon: Trophy, permissions: ['VIEW_MONITORING', 'EXPORT_REPORTS', 'MANAGE_BATCHES'] },
  { to: '/admin/participants', label: 'Manajemen Peserta', icon: Users, permissions: ['MANAGE_USERS'] },
  { to: '/admin/admins', label: 'Manajemen Admin', icon: Shield, permissions: ['MANAGE_USERS'] },
  { to: '/admin/settings', label: 'Pembayaran, QRIS & Pengaturan', icon: Settings, permissions: ['MANAGE_SETTINGS', 'VIEW_AUDIT_LOGS'] },
  { to: '/admin/profile', label: 'Profil & Sandi Admin', icon: ShieldCheck },
];

async function downloadProtectedExcel(endpoint, filename) {
  const res = await api.get(endpoint, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = url;
  a.setAttribute('download', filename);
  document.body.appendChild(a);
  a.click();
  a.remove();
}
export { downloadProtectedExcel };
