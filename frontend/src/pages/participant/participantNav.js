import { LayoutDashboard, Calendar, CreditCard, FileText, Trophy, User as UserIcon, Zap } from 'lucide-react';

export const participantNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/dashboard/batches', label: 'Jadwal Tryout', icon: Calendar },
  { to: '/dashboard/drilling', label: 'Latihan Drilling', icon: Zap },
  { to: '/dashboard/payments', label: 'Pembayaran Saya', icon: CreditCard },
  { to: '/dashboard/history', label: 'Riwayat & Hasil', icon: FileText },
  { to: '/dashboard/ranking', label: 'Ranking', icon: Trophy },
  { to: '/dashboard/profile', label: 'Profil Saya', icon: UserIcon },
];
