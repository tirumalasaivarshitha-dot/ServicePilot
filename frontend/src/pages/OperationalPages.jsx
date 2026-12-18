import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../services/api';
import { Badge } from '../components/UI';
import { useAuth } from '../context/AuthContext';

const colors = ['#4f46e5', '#f59e0b', '#0ea5e9', '#10b981', '#64748b', '#ef4444', '#8b5cf6'];

export function TicketHistoryPage() {
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/tickets/history')
      .then(({ data }) => setTickets(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load ticket history.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <header className="border-b border-slate-200 p-5"><h1 className="text-xl font-bold text-slate-900">Ticket history</h1><p className="mt-1 text-sm text-slate-500">Resolved, closed, and revoked tickets available to your account.</p></header>
      {error && <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {loading ? <p className="p-5 text-sm text-slate-500">Loading ticket history...</p> : tickets.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No ticket history yet.</p> : (
        <div className="divide-y divide-slate-100">
          {tickets.map((ticket) => <Link key={ticket._id} to={`/tickets/${ticket._id}`} className="flex flex-wrap items-center justify-between gap-3 p-5 hover:bg-slate-50"><span><span className="block font-semibold text-slate-900">{ticket.ticketId} · {ticket.title}</span><span className="mt-1 block text-xs text-slate-500">{ticket.createdBy?.name || 'Employee'} · {ticket.assignedTechnician?.name || 'Unassigned'}</span></span><Badge>{ticket.status}</Badge></Link>)}
        </div>
      )}
    </section>
  );
}

export function FeedbackPage() {
  const { user } = useAuth();
  const [feedback, setFeedback] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const endpoint = user.role === 'Technician' ? '/tickets/feedback/received' : '/tickets/feedback';

  useEffect(() => {
    api.get(endpoint)
      .then(({ data }) => setFeedback(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load feedback.'))
      .finally(() => setLoading(false));
  }, [endpoint]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <header className="border-b border-slate-200 p-5"><h1 className="text-xl font-bold text-slate-900">{user.role === 'Technician' ? 'Feedback received' : 'Feedback and ratings'}</h1><p className="mt-1 text-sm text-slate-500">Ratings are linked to resolved tickets and their assigned technicians.</p></header>
      {error && <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {loading ? <p className="p-5 text-sm text-slate-500">Loading feedback...</p> : feedback.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No feedback has been submitted yet.</p> : (
        <div className="divide-y divide-slate-100">
          {feedback.map((item) => <article key={item._id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><Link to={`/tickets/${item._id}`} className="font-semibold text-indigo-700">{item.ticketId} · {item.title}</Link><p className="mt-1 text-xs text-slate-500">Employee: {item.createdBy?.name || 'Unavailable'} · Technician: {item.assignedTechnician?.name || 'Unassigned'}</p></div><Badge tone="amber">{item.feedbackRating}/5 overall</Badge></div>
            <p className="mt-3 text-sm text-slate-600">Response {item.responseTimeRating ?? '—'}/5 · Technical knowledge {item.technicalKnowledgeRating ?? '—'}/5 · Communication {item.communicationRating ?? '—'}/5 · Solution {item.solutionQualityRating ?? '—'}/5</p>
            <p className="mt-1 text-sm text-slate-600">Issue resolved: {item.issueResolved === null ? 'Not recorded' : item.issueResolved ? 'Yes' : 'No'}</p>
            {item.feedbackComment && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{item.feedbackComment}</p>}
          </article>)}
        </div>
      )}
    </section>
  );
}

export function TechnicianPerformancePage() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/dashboard/technician')
      .then(({ data }) => setDashboard(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load performance.'));
  }, []);

  return (
    <div className="space-y-5">
      <header><h1 className="text-2xl font-bold text-slate-900">My performance</h1><p className="mt-1 text-sm text-slate-500">Metrics include only tickets assigned to your technician account.</p></header>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!dashboard ? <p className="text-sm text-slate-500">Loading performance...</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Assigned tickets" value={dashboard.counts.totalAssignedTickets} />
            <Metric label="Resolved tickets" value={dashboard.counts.resolvedTickets} />
            <Metric label="Employee rating" value={`${dashboard.counts.averageEmployeeRating}/5 (${dashboard.counts.ratingCount})`} />
            <Metric label="Overdue tickets" value={dashboard.counts.overdueTickets} />
          </div>
          <section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Recent assigned work</h2>{dashboard.recentTickets.length === 0 ? <p className="mt-3 text-sm text-slate-500">No tickets are assigned to you.</p> : <div className="mt-3 divide-y divide-slate-100">{dashboard.recentTickets.map((ticket) => <Link key={ticket._id} to={`/tickets/${ticket._id}`} className="flex items-center justify-between gap-3 py-3"><span><span className="block font-medium text-slate-900">{ticket.ticketId} · {ticket.title}</span><span className="text-xs text-slate-500">{ticket.createdBy?.name || 'Employee'} · {ticket.category}</span></span><Badge>{ticket.status}</Badge></Link>)}</div>}</section>
        </>
      )}
    </div>
  );
}

export function AdminReportsPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/dashboard/stats')
      .then(({ data }) => setStats(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load reports.'))
  }, []);

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-bold text-slate-900">Reports and analytics</h1><p className="mt-1 text-sm text-slate-500">Operational measures calculated from persisted tickets and feedback.</p></header>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!stats ? <p className="text-sm text-slate-500">Loading reports...</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Average resolution" value={`${stats.averageResolutionMinutes} min`} />
            <Metric label="SLA compliance" value={`${stats.slaCompliancePercentage}%`} />
            <Metric label="Average satisfaction" value={`${stats.feedbackAverages.averageRating.toFixed(2)}/5`} />
            <Metric label="Feedback responses" value={stats.feedbackAverages.totalFeedback} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCard title="Ticket status distribution">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={stats.statusDistribution} dataKey="count" nameKey="_id" outerRadius={100} label>{stats.statusDistribution.map((item, index) => <Cell key={item._id} fill={colors[index % colors.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Ticket category distribution">
              <ResponsiveContainer width="100%" height="100%"><BarChart data={stats.categoryDistribution}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#4f46e5" /></BarChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Monthly ticket trends">
              <ResponsiveContainer width="100%" height="100%"><BarChart data={stats.monthlyTicketTrends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="_id" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#0ea5e9" /></BarChart></ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Technician workload">
              <ResponsiveContainer width="100%" height="100%"><BarChart data={stats.technicianWorkloadDistribution}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="technician" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="unresolved" fill="#f59e0b" /></BarChart></ResponsiveContainer>
            </ChartCard>
          </div>
          <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <h2 className="p-5 font-semibold text-slate-900">Technician performance</h2>
            <table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Technician</th><th className="px-5 py-3">Resolved</th><th className="px-5 py-3">Avg. time</th><th className="px-5 py-3">Rating</th><th className="px-5 py-3">SLA compliance</th></tr></thead><tbody className="divide-y divide-slate-100">{stats.technicianPerformance.map((item) => <tr key={item.technician}><td className="px-5 py-3">{item.technician}</td><td className="px-5 py-3">{item.resolvedTickets}</td><td className="px-5 py-3">{item.averageResolutionMinutes} min</td><td className="px-5 py-3">{item.averageRating}/5 ({item.ratedTickets})</td><td className="px-5 py-3">{item.slaCompliancePercentage}%</td></tr>)}</tbody></table>
          </section>
        </>
      )}
    </div>
  );
}

export function SlaSettingsPage() {
  const [values, setValues] = useState({ Critical: 1, High: 4, Medium: 24, Low: 48 });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/settings/sla')
      .then(({ data }) => setValues(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load SLA settings.'))
      .finally(() => setLoading(false));
  }, []);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.put('/settings/sla', { responseHours: values });
      setValues(data.data);
      setMessage('SLA policy saved. New tickets will use these response targets.');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to save SLA settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-900">SLA settings</h1>
      <p className="mt-1 text-sm text-slate-500">Set response targets for tickets created or reprioritized from now on.</p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
      {loading ? <p className="mt-4 text-sm text-slate-500">Loading SLA settings...</p> : (
        <form onSubmit={save} className="mt-5 space-y-4">
          {Object.entries(values).map(([priority, hours]) => <label key={priority} className="block text-sm font-medium text-slate-700">{priority} priority response time (hours)<input required type="number" min="0.25" max="720" step="0.25" value={hours} onChange={(e) => setValues({ ...values, [priority]: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>)}
          <button disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Save SLA policy'}</button>
        </form>
      )}
    </section>
  );
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/audit-logs')
      .then(({ data }) => setLogs(data.data.logs))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load audit logs.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <header className="border-b border-slate-200 p-5"><h1 className="text-xl font-bold text-slate-900">Audit logs</h1><p className="mt-1 text-sm text-slate-500">Account, ticket, and policy actions recorded by ServicePilot.</p></header>
      {error && <p role="alert" className="m-5 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {loading ? <p className="p-5 text-sm text-slate-500">Loading audit logs...</p> : logs.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No audit activity recorded yet.</p> : (
        <div className="divide-y divide-slate-100">
          {logs.map((log) => <article key={log._id} className="p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold text-slate-900">{log.action}</p><time className="text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</time></div><p className="mt-1 text-sm text-slate-600">{log.details}</p><p className="mt-1 text-xs text-slate-500">{log.actor?.name || log.actorRole} · {log.actorRole} · {log.resourceType} {log.resourceId || ''}</p>{(log.previousStatus || log.newStatus || log.reason) && <p className="mt-1 text-xs text-slate-500">{log.previousStatus && `${log.previousStatus} → `}{log.newStatus}{log.reason && ` · ${log.reason}`}</p>}</article>)}
        </div>
      )}
    </section>
  );
}

function Metric({ label, value }) {
  return <section className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></section>;
}

function ChartCard({ title, children }) {
  return <section className="h-80 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">{title}</h2><div className="mt-3 h-64">{children}</div></section>;
}
