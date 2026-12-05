import {
  LayoutDashboard, Users, Calendar, CreditCard, BookOpen,
  Activity, Settings, Trophy, Shield, Tag
} from 'lucide-react';
import api from '../../services/api';

export const adminNav = [
  { to: '/admin', label: 'Statistik', icon: LayoutDashboard, permissions: ['VIEW_MONITORING', 'VERIFY_PAYMENTS', 'MANAGE_BATCHES'] },
  { to: '/admin/payments', label: 'Validasi Pembayaran', icon: CreditCard, permissions: ['VERIFY_PAYMENTS'] },
  { to: '/admin/batches', label: 'Jadwal & Batch', icon: Calendar, permissions: ['MANAGE_BATCHES'] },
  { to: '/admin/packages', label: 'Paket & Harga', icon: Tag, permissions: ['MANAGE_SETTINGS', 'MANAGE_BATCHES'] },
  { to: '/admin/questions', label: 'Bank Soal & Excel', icon: BookOpen, permissions: ['MANAGE_QUESTIONS'] },
  { to: '/admin/monitoring', label: 'Monitoring Ujian', icon: Activity, permissions: ['VIEW_MONITORING'] },
  { to: '/admin/results', label: 'Hasil & Ranking', icon: Trophy, permissions: ['VIEW_MONITORING', 'EXPORT_REPORTS', 'MANAGE_BATCHES'] },
  { to: '/admin/participants', label: 'Manajemen Peserta', icon: Users, permissions: ['MANAGE_USERS'] },
  { to: '/admin/admins', label: 'Manajemen Admin', icon: Shield, permissions: ['MANAGE_USERS'] },
  { to: '/admin/settings', label: 'QRIS, Pengaturan & Audit', icon: Settings, permissions: ['MANAGE_SETTINGS', 'VIEW_AUDIT_LOGS'] },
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
