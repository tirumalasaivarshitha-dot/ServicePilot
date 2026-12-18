import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket,
  Users,
  BookOpen,
  UserRound,
  LogOut,
  Menu,
  X,
  Plus,
  ChevronDown,
  Bell,
  Wrench,
  Clock3,
  BarChart3,
  Star,
  Settings,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState('');

  const dashboardPath = user.role === 'Admin' ? '/admin' : user.role === 'Technician' ? '/technician' : '/employee';
  const links = user.role === 'Admin'
    ? [
      { to: dashboardPath, label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { to: '/admin/approvals', label: 'Approval Requests', icon: Bell },
      { to: '/admin/employees', label: 'Manage Employees', icon: Users },
      { to: '/admin/technicians', label: 'Manage Technicians', icon: Wrench },
      { to: '/tickets', label: 'All Tickets', icon: Ticket },
      { to: '/tickets/create', label: 'Create Ticket', icon: Plus },
      { to: '/ticket-history', label: 'Ticket History', icon: Clock3 },
      { to: '/admin/reports', label: 'Reports and Analytics', icon: BarChart3 },
      { to: '/admin/feedback', label: 'Feedback and Ratings', icon: Star },
      { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
      { to: '/profile', label: 'Profile', icon: UserRound },
    ]
    : user.role === 'Technician'
    ? [
      { to: dashboardPath, label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { to: '/tickets', label: 'Assigned Tickets', icon: Ticket },
      { to: '/tickets?status=In%20Progress', label: 'In Progress', icon: Clock3 },
      { to: '/tickets?status=Resolved', label: 'Resolved Tickets', icon: CheckCircle2 },
      { to: '/ticket-history', label: 'Ticket History', icon: FileText },
      { to: '/technician/performance', label: 'My Performance', icon: BarChart3 },
      { to: '/technician/feedback', label: 'Feedback', icon: Star },
      { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'Profile', icon: UserRound },
    ]
    : [
      { to: dashboardPath, label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { to: '/tickets/create', label: 'Create Ticket', icon: Plus, exact: true },
      { to: '/tickets', label: 'My Tickets', icon: Ticket, exact: true },
      { to: '/ticket-history', label: 'Ticket History', icon: Clock3 },
      { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/profile', label: 'Profile', icon: UserRound },
    ];

  useEffect(() => {
    let active = true;
    function handleNotificationUpdate(event) {
      setUnreadCount(event.detail.unreadCount);
    }
    async function refreshUnreadCount() {
      try {
        const { data } = await api.get('/notifications', { params: { limit: 1 } });
        if (active) {
          setUnreadCount(data.data.unreadCount);
          setNotificationError('');
        }
      } catch (error) {
        if (active) setNotificationError(error.response?.data?.error?.message || 'Unable to load notifications.');
      }
    }
    refreshUnreadCount();
    const timer = window.setInterval(refreshUnreadCount, 60000);
    window.addEventListener('servicepilot:notifications-updated', handleNotificationUpdate);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('servicepilot:notifications-updated', handleNotificationUpdate);
    };
  }, []);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 px-4 py-6 text-white transition-transform md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-8 px-3">
          <p className="text-xl font-bold tracking-tight">ServicePilot</p>
          <p className="mt-1 text-xs text-slate-400">Intelligent Support. Effortless Resolution.</p>
        </div>
        <nav className="space-y-1">
          {links.map(({ to, label, icon: Icon, exact }) => (
            <NavLink key={to} to={to} end={exact} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <button onClick={handleLogout} className="absolute bottom-6 left-4 right-4 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white">
          <LogOut size={18} /> Logout
        </button>
      </aside>
      <button onClick={() => setOpen(!open)} className="fixed left-4 top-4 z-50 rounded-lg border border-slate-200 bg-white p-2 text-slate-700 md:hidden">
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
      <main className="md:ml-64">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 md:px-8">
          <p className="ml-10 text-sm font-semibold text-slate-700 md:ml-0">{user.role} workspace</p>
          <div className="relative">
            <div className="flex items-center gap-2">
              <NavLink to="/notifications" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} title={notificationError || 'Notifications'} className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-50">
                <Bell size={19} />
                {unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </NavLink>
              <button type="button" onClick={() => setProfileOpen(!profileOpen)} aria-expanded={profileOpen} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">{user.name?.slice(0, 1)?.toUpperCase()}</span>
              <span className="hidden text-left sm:block"><span className="block font-semibold">{user.name}</span><span className="block text-xs text-slate-500">{user.department || user.role}</span></span>
              <ChevronDown size={16} className="text-slate-400" />
            </button>
            </div>
            {profileOpen && <div className="absolute right-0 top-full z-30 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
              <NavLink to="/profile" onClick={() => setProfileOpen(false)} className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">My profile</NavLink>
              <button type="button" onClick={handleLogout} className="block w-full rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">Log out</button>
            </div>}
          </div>
        </header>
        <div className="p-6 md:p-8"><Outlet /></div>
      </main>
    </div>
  );
}
