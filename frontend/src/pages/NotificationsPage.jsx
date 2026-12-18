import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Circle } from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/UI';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api.get('/notifications')
      .then(({ data }) => {
        if (active) {
          setNotifications(data.data.notifications);
          setUnreadCount(data.data.unreadCount);
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error?.message || 'Unable to load notifications.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function markRead(notification) {
    if (notification.readAt) return true;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch(`/notifications/${notification._id}/read`);
      setNotifications((current) => current.map((item) => item._id === notification._id ? data.data : item));
      const nextUnreadCount = Math.max(0, unreadCount - 1);
      setUnreadCount(nextUnreadCount);
      window.dispatchEvent(new CustomEvent('servicepilot:notifications-updated', { detail: { unreadCount: nextUnreadCount } }));
      return true;
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to mark the notification as read.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function markAllRead() {
    setSaving(true);
    setError('');
    try {
      await api.patch('/notifications/read-all');
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })));
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('servicepilot:notifications-updated', { detail: { unreadCount: 0 } }));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to mark notifications as read.');
    } finally {
      setSaving(false);
    }
  }

  async function openTicket(notification) {
    if (!await markRead(notification)) return;
    navigate(`/tickets/${notification.ticket}`);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-medium text-indigo-600">Updates</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Notifications</h1></div>
        <button type="button" onClick={markAllRead} disabled={saving || unreadCount === 0} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"><CheckCheck size={16} /> Mark all as read</button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? <div className="space-y-3 p-5"><div className="h-16 animate-pulse rounded-lg bg-slate-100" /><div className="h-16 animate-pulse rounded-lg bg-slate-100" /></div> : notifications.length === 0 ? (
          <div className="p-10 text-center"><Bell className="mx-auto text-slate-300" size={32} /><p className="mt-3 font-medium text-slate-800">You’re all caught up</p><p className="mt-1 text-sm text-slate-500">Ticket updates and messages will appear here.</p></div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notification) => (
              <article key={notification._id} className={`flex items-start gap-4 p-5 ${notification.readAt ? '' : 'bg-indigo-50/50'}`}>
                <Circle size={10} className={`mt-2 shrink-0 ${notification.readAt ? 'text-transparent' : 'fill-indigo-600 text-indigo-600'}`} />
                <button type="button" onClick={() => openTicket(notification)} disabled={saving} className="min-w-0 flex-1 text-left disabled:opacity-60">
                  <div className="flex flex-wrap items-center gap-2"><p className="font-medium text-slate-900">{notification.message}</p><Badge tone="indigo">{notification.ticketId}</Badge></div>
                  <p className="mt-1 text-xs text-slate-500">{new Date(notification.createdAt).toLocaleString()}</p>
                </button>
                {!notification.readAt && <button type="button" onClick={() => markRead(notification)} disabled={saving} className="shrink-0 text-xs font-semibold text-indigo-600 hover:text-indigo-800 disabled:opacity-50">Mark read</button>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
