import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3, Inbox, LoaderCircle, TicketCheck, CalendarClock, Plus, X, Users, Wrench } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import api from '../services/api';
import { Card, Badge } from '../components/UI';
import { useAuth } from '../context/AuthContext';

export function EmployeeDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/dashboard/employee')
      .then(({ data }) => { if (active) setDashboard(data.data); })
      .catch((err) => {
        if (active) setError(err.response?.data?.error?.message || 'Unable to load your dashboard.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const counts = dashboard?.counts;
  const chartColors = ['#4f46e5', '#f59e0b', '#0ea5e9', '#10b981', '#64748b', '#f97316', '#8b5cf6'];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-600">{dashboard?.employee?.department || user.department || 'Employee'}</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Welcome back, {dashboard?.employee?.name || user.name}</h1>
          <p className="mt-1 text-sm text-slate-500">Here’s an overview of your support requests.</p>
        </div>
        <Link to="/tickets/create" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          <Plus size={17} /> Create new ticket
        </Link>
      </div>

      {error && <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Loading dashboard">
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />)}
        </div>
      ) : dashboard && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card title="Total tickets" value={counts.total} icon={Inbox} />
            <Card title="Open tickets" value={counts.open} icon={Clock3} tone="amber" />
            <Card title="In progress" value={counts.inProgress} icon={LoaderCircle} />
            <Card title="Resolved" value={counts.resolved} icon={CheckCircle2} tone="green" />
            <Card title="Revoked" value={counts.revoked} icon={X} tone="slate" />
            <Card title="Overdue" value={counts.overdue} icon={AlertTriangle} tone="red" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-slate-900">Ticket status</h2>
                <Link to="/tickets" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">Track my tickets</Link>
              </div>
              {dashboard.statusDistribution.length === 0 ? (
                <div className="py-12 text-center">
                  <Inbox className="mx-auto text-slate-300" size={32} />
                  <p className="mt-3 text-sm text-slate-500">No tickets yet. Create a ticket to get started.</p>
                  <Link to="/tickets/create" className="mt-3 inline-block text-sm font-semibold text-indigo-600">Raise a ticket</Link>
                </div>
              ) : (
                <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row">
                  <div className="h-52 w-full sm:w-1/2">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={dashboard.statusDistribution} dataKey="count" nameKey="_id" innerRadius={55} outerRadius={82} paddingAngle={3}>
                          {dashboard.statusDistribution.map((item, index) => <Cell key={item._id} fill={chartColors[index % chartColors.length]} />)}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-full space-y-3 sm:w-1/2">
                    {dashboard.statusDistribution.map((item, index) => (
                      <div key={item._id} className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-slate-600"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />{item._id}</span>
                        <span className="font-semibold text-slate-900">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h2 className="font-semibold text-slate-900">Upcoming SLA deadlines</h2>
                <CalendarClock size={18} className="text-slate-400" />
              </div>
              {dashboard.upcomingDeadlines.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No upcoming deadlines in the next 7 days.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {dashboard.upcomingDeadlines.map((ticket) => (
                    <Link key={ticket._id} to={`/tickets/${ticket._id}`} className="block px-5 py-4 hover:bg-slate-50">
                      <div className="flex items-start justify-between gap-3"><span className="font-medium text-slate-900">{ticket.ticketId} · {ticket.title}</span><Badge tone="amber">{ticket.priority}</Badge></div>
                      <p className="mt-1 text-xs text-slate-500">Due {new Date(ticket.slaDeadline).toLocaleString()}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <RecentTickets tickets={dashboard.recentTickets} />
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-900">Recent activity</h2>
              {dashboard.recentActivity.length === 0 ? <p className="mt-4 text-sm text-slate-500">Your ticket activity will appear here.</p> : (
                <div className="mt-4 space-y-4">
                  {dashboard.recentActivity.map((item, index) => (
                    <Link key={`${item.ticketObjectId}-${item.createdAt}-${index}`} to={`/tickets/${item.ticketObjectId}`} className="flex gap-3">
                      <Clock3 size={16} className="mt-0.5 shrink-0 text-indigo-500" />
                      <span><span className="block text-sm text-slate-700">{item.details}</span><span className="mt-1 block text-xs text-slate-500">{item.ticketId} · {new Date(item.createdAt).toLocaleString()}</span></span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="font-semibold text-slate-900">Recommended knowledge articles</h2><Link to="/knowledge" className="text-sm font-semibold text-indigo-600">Find a solution</Link></div>
            {dashboard.recommendedArticles.length === 0 ? <p className="mt-3 text-sm text-slate-500">No matching articles are available yet.</p> : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dashboard.recommendedArticles.map((article) => <Link key={article._id} to={`/knowledge/${article._id}`} className="rounded-lg border border-slate-200 p-4 hover:border-indigo-300"><Badge tone="indigo">{article.category}</Badge><h3 className="mt-2 font-medium text-slate-900">{article.title}</h3><p className="mt-1 line-clamp-2 text-sm text-slate-500">{article.content}</p></Link>)}
              </div>
            )}
          </section>

          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-slate-900">Quick actions</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <QuickAction to="/tickets/create" icon={Plus} label="Create a ticket" />
              <QuickAction to="/tickets" icon={TicketCheck} label="Track my tickets" />
              <QuickAction to="/knowledge" icon={Inbox} label="Search knowledge base" />
              <QuickAction to="/notifications" icon={CalendarClock} label="View notifications" />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function QuickAction({ to, icon: Icon, label }) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50">
      <Icon size={18} className="text-indigo-600" />
      {label}
    </Link>
  );
}

export function TechnicianDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/dashboard/technician')
      .then(({ data }) => setDashboard(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load technician dashboard.'));
  }, []);
  const counts = dashboard?.counts;
  return (
    <DashboardShell title="Technician dashboard">
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!counts ? <p className="text-sm text-slate-500">Loading technician statistics...</p> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card title="Total assigned" value={counts.totalAssignedTickets} icon={TicketCheck} />
          <Card title="Pending" value={counts.pendingTickets} icon={Clock3} tone="amber" />
          <Card title="In progress" value={counts.inProgressTickets} icon={LoaderCircle} />
          <Card title="Critical" value={counts.criticalTickets} icon={AlertTriangle} tone="red" />
          <Card title="Overdue" value={counts.overdueTickets} icon={AlertTriangle} tone="red" />
          <Card title="Resolved" value={counts.resolvedTickets} icon={CheckCircle2} tone="green" />
          <Card title="Average employee rating" value={`${counts.averageEmployeeRating}/5 (${counts.ratingCount})`} icon={CheckCircle2} tone="indigo" />
        </div>
      )}
      <RecentTickets tickets={dashboard?.recentTickets || []} />
    </DashboardShell>
  );
}

export function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/dashboard/stats')
      .then(({ data }) => setStats(data.data))
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load administrator analytics.'));
  }, []);
  return (
    <DashboardShell title="Administrator dashboard" action={<Link to="/admin/approvals" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Review approvals</Link>}>
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!stats ? <p className="text-sm text-slate-500">Loading analytics...</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card title="Employees" value={stats.totalEmployees} icon={Users} />
            <Card title="Technicians" value={stats.totalTechnicians} icon={Wrench} />
            <Card title="Pending approvals" value={stats.pendingApprovals} icon={Clock3} tone="amber" />
            <Card title="Total tickets" value={stats.totalTickets} icon={Inbox} />
            <Card title="Open tickets" value={stats.openTickets} icon={Clock3} tone="amber" />
            <Card title="Assigned" value={stats.assignedTickets} icon={TicketCheck} />
            <Card title="In progress" value={stats.inProgressTickets} icon={LoaderCircle} />
            <Card title="Resolved" value={stats.resolvedTickets} icon={CheckCircle2} tone="green" />
            <Card title="Closed" value={stats.closedTickets} icon={CheckCircle2} tone="slate" />
            <Card title="Overdue" value={stats.overdueTickets} icon={AlertTriangle} tone="red" />
            <Card title="Critical" value={stats.criticalTickets} icon={AlertTriangle} tone="red" />
            <Card title="Active technicians" value={stats.activeTechnicians} icon={TicketCheck} />
            <Card title="Avg resolution" value={`${stats.averageResolutionMinutes} min`} icon={Clock3} />
            <Card title="SLA compliance" value={`${stats.slaCompliancePercentage}%`} icon={CheckCircle2} tone="green" />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Distribution title="Category distribution" rows={stats.categoryDistribution} />
            <Distribution title="Priority distribution" rows={stats.priorityDistribution} />
          </div>
        </>
      )}
    </DashboardShell>
  );
}

function DashboardShell({ title, action, children }) {
  return <div><div className="mb-6 flex items-center justify-between"><h1 className="text-2xl font-bold text-slate-900">{title}</h1>{action}</div>{children}</div>;
}

function Distribution({ title, rows }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <div key={row._id} className="flex items-center justify-between text-sm">
            <span className="text-slate-600">{row._id}</span>
            <Badge tone="indigo">{row.count}</Badge>
          </div>
        ))}
      </div>
    </section>
  );
}

function RecentTickets({ tickets }) {
  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold text-slate-900">Recent tickets</h2></div>
      {tickets.length === 0 ? <p className="p-5 text-sm text-slate-500">No tickets to display.</p> : <div className="divide-y divide-slate-100">{tickets.slice(0, 8).map((ticket) => <Link key={ticket._id} to={`/tickets/${ticket._id}`} className="flex items-center justify-between px-5 py-4 hover:bg-slate-50"><div><p className="font-medium text-slate-900">{ticket.ticketId} · {ticket.title}</p><p className="mt-1 text-xs text-slate-500">{ticket.category}</p></div><Badge>{ticket.status}</Badge></Link>)}</div>}
    </section>
  );
}
