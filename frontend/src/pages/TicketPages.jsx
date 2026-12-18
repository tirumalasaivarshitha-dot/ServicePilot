import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, Plus, Clock3, X } from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/UI';
import { useAuth } from '../context/AuthContext';

const categories = ['Network', 'Hardware', 'Software', 'Access Management', 'Cloud Infrastructure', 'Security', 'Email and Communication', 'Other'];
const categoryLabels = {
  Network: 'Network and Internet',
  Security: 'Cybersecurity',
  'Access Management': 'Account and Access',
};
const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm';
const priorityMatrix = {
  High: { High: 'Critical', Medium: 'High', Low: 'Medium' },
  Medium: { High: 'High', Medium: 'Medium', Low: 'Low' },
  Low: { High: 'Medium', Medium: 'Low', Low: 'Low' },
};

export function CreateTicket() {
  const [form, setForm] = useState({ title: '', description: '', category: 'Network', impact: 'Medium', urgency: 'Medium', employeeId: '' });
  const [articles, setArticles] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [articleError, setArticleError] = useState('');
  const [slaTargets, setSlaTargets] = useState(null);
  const [slaError, setSlaError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();
  const submitInFlight = useRef(false);

  useEffect(() => {
    if (user.role !== 'Admin') return undefined;
    let active = true;
    api.get('/users', { params: { role: 'Employee', active: true, status: 'Approved' } })
      .then(({ data }) => { if (active) setEmployees(data.data); })
      .catch((err) => { if (active) setError(err.response?.data?.error?.message || 'Unable to load approved employees.'); });
    return () => { active = false; };
  }, [user.role]);

  useEffect(() => {
    let active = true;
    api.get('/settings/sla')
      .then(({ data }) => { if (active) setSlaTargets(data.data); })
      .catch((err) => {
        if (active) setSlaError(err.response?.data?.error?.message || 'SLA preview is unavailable; the server will calculate the deadline.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/knowledge', { params: { category: form.category } })
      .then(({ data }) => { if (active) setArticles(data.data.slice(0, 4)); })
      .catch((err) => {
        if (active) setArticleError(err.response?.data?.error?.message || 'Unable to load recommended articles.');
      });
    return () => { active = false; };
  }, [form.category]);

  async function submit(event) {
    event.preventDefault();
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/tickets', form);
      navigate(`/tickets/${data.data.ticket._id}`, { state: { successNotice: `Ticket ${data.data.ticket.ticketId} was created.` } });
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to create ticket');
    } finally {
      submitInFlight.current = false;
      setSaving(false);
    }
  }

  const priority = priorityMatrix[form.impact][form.urgency];
  const targetHours = slaTargets?.[priority];

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div><p className="text-sm font-medium text-indigo-600">Support request</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Create a ticket</h1></div>
        <Link to={user.role === 'Admin' ? '/admin' : '/employee'} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><X size={16} /> Cancel</Link>
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            {user.role === 'Admin' ? (
              <label className="block text-sm font-medium text-slate-700 sm:col-span-3">Employee account
                <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputClass}>
                  <option value="">Select an approved employee</option>
                  {employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} · {employee.department}</option>)}
                </select>
              </label>
            ) : [['Employee', user.name], ['Email', user.email], ['Department', user.department || 'General']].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 truncate text-sm font-semibold text-slate-800">{value}</p></div>)}
          </div>
          <label className="block text-sm font-medium text-slate-700">Ticket title<input required minLength={5} maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></label>
          <label className="block text-sm font-medium text-slate-700">Detailed issue description<textarea required minLength={10} maxLength={5000} rows={6} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} /></label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-medium text-slate-700">Issue category<select value={form.category} onChange={(e) => { setArticleError(''); setForm({ ...form, category: e.target.value }); }} className={inputClass}>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item] || item}</option>)}</select></label>
            <label className="block text-sm font-medium text-slate-700">Business impact<select value={form.impact} onChange={(e) => setForm({ ...form, impact: e.target.value })} className={inputClass}>{['High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="block text-sm font-medium text-slate-700">Urgency<select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })} className={inputClass}>{['High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-indigo-100 bg-indigo-50 p-4">
            <div><p className="text-sm font-semibold text-slate-800">Estimated priority: <span className="text-indigo-700">{priority}</span></p><p className="mt-1 text-xs text-slate-600">{targetHours ? `Target response within ${targetHours} ${targetHours === 1 ? 'hour' : 'hours'} of submission.` : slaError || 'Loading response-time target...'}</p></div>
            <Badge tone={priority === 'Critical' || priority === 'High' ? 'red' : priority === 'Medium' ? 'amber' : 'slate'}>{priority}</Badge>
          </div>
          <button disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{saving ? 'Submitting...' : 'Submit ticket'}</button>
        </form>
        <aside className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Suggested articles</h2>
          {articleError && <p role="alert" className="mt-3 text-sm text-red-600">{articleError}</p>}
          {articles.length ? <div className="mt-4 space-y-3">{articles.map((article) => <Link key={article._id} to={`/knowledge/${article._id}`} className="block rounded-lg border border-slate-200 p-3 text-sm font-medium text-slate-700 hover:border-indigo-300">{article.title}</Link>)}</div> : <p className="mt-3 text-sm text-slate-500">No matching articles found.</p>}
        </aside>
      </div>
    </div>
  );
}

export function TicketList() {
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || '';
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const { user } = useAuth();

  function setStatus(value) {
    const nextParams = new URLSearchParams(searchParams);
    if (value) nextParams.set('status', value);
    else nextParams.delete('status');
    setSearchParams(nextParams);
  }

  useEffect(() => {
    let active = true;
    api.get('/tickets', {
      params: {
        search: search || undefined,
        status: status || undefined,
        priority: priority || undefined,
        category: category || undefined,
        sort,
        page,
        limit: 20,
        ...(user.role === 'Admin' && showArchived ? { archived: 'true' } : {}),
      },
    })
      .then(({ data }) => {
        if (!active) return;
        setTickets(data.data.tickets);
        setPagination(data.data.pagination);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error?.message || 'Unable to load tickets.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, status, priority, category, sort, page, showArchived, refresh, user.role]);

  async function setArchiveState(ticket, archive) {
    const action = archive ? 'archive' : 'restore';
    if (!window.confirm(`${archive ? 'Archive' : 'Restore'} ticket ${ticket.ticketId}?`)) return;
    setError('');
    try {
      await api.patch(`/tickets/${ticket._id}/${action}`, archive ? { reason: 'Archived by administrator' } : {});
      setRefresh((value) => value + 1);
    } catch (err) {
      setError(err.response?.data?.error?.message || `Unable to ${action} ticket.`);
    }
  }

  function clearFilters() {
    setLoading(true);
    setError('');
    setSearch('');
    setStatus('');
    setPriority('');
    setCategory('');
    setSort('-createdAt');
    setPage(1);
  }

  function updateFilter(setter, value) {
    setter(value);
    setPage(1);
    setLoading(true);
    setError('');
  }

  function updatePage(nextPage) {
    setPage(nextPage);
    setLoading(true);
    setError('');
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div><p className="text-sm font-medium text-indigo-600">{user.role === 'Employee' ? 'Your requests' : user.role === 'Admin' ? 'Organization requests' : 'Assigned support queue'}</p><h1 className="mt-1 text-2xl font-bold text-slate-900">{user.role === 'Employee' ? 'My tickets' : user.role === 'Admin' ? 'All tickets' : 'Assigned tickets'}</h1></div>
        <div className="flex gap-2">{user.role !== 'Technician' && <Link to="/tickets/create" className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} /> Create ticket</Link>}{user.role === 'Admin' && <button type="button" onClick={() => setShowArchived((value) => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">{showArchived ? 'Show active' : 'Show archived'}</button>}</div>
      </div>
      <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-5">
        <label className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input value={search} onChange={(e) => updateFilter(setSearch, e.target.value)} placeholder="Search by ticket ID or title" className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm" /></label>
        <select value={status} onChange={(e) => updateFilter(setStatus, e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="">All statuses</option>{['Open', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed', 'Reopened', 'Revoked'].map((item) => <option key={item}>{item}</option>)}</select>
        <select value={priority} onChange={(e) => updateFilter(setPriority, e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="">All priorities</option>{['Critical', 'High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}</select>
        <select value={category} onChange={(e) => updateFilter(setCategory, e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="">All categories</option>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item] || item}</option>)}</select>
        <select value={sort} onChange={(e) => updateFilter(setSort, e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm" aria-label="Sort tickets"><option value="-createdAt">Newest first</option><option value="createdAt">Oldest first</option><option value="slaDeadline">SLA soonest</option><option value="-slaDeadline">SLA latest</option></select>
        <button type="button" onClick={clearFilters} className="text-left text-sm font-semibold text-slate-600 hover:text-indigo-600 xl:col-span-5">Clear filters</button>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {error && <p role="alert" className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {loading ? <p className="p-5 text-sm text-slate-500">Loading tickets...</p> : tickets.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-medium text-slate-800">{search || status || priority || category ? 'No tickets match these filters.' : 'No tickets yet.'}</p>
            {user.role === 'Employee' && <Link to="/tickets/create" className="mt-3 inline-block text-sm font-semibold text-indigo-600">Create your first ticket</Link>}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Ticket</th><th className="px-5 py-3">Category</th><th className="px-5 py-3">Technician</th><th className="px-5 py-3">Priority</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Created</th><th className="px-5 py-3">SLA deadline</th><th className="px-5 py-3">Action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{tickets.map((ticket) => <tr key={ticket._id} className="hover:bg-slate-50"><td className="px-5 py-4"><p className="font-semibold text-slate-900">{ticket.ticketId}</p><p className="mt-1 max-w-xs truncate text-slate-600">{ticket.title}</p>{user.role === 'Admin' && <p className="mt-1 text-xs text-slate-500">{ticket.createdBy?.name || 'Employee'}</p>}</td><td className="px-5 py-4 text-slate-600">{categoryLabels[ticket.category] || ticket.category}</td><td className="px-5 py-4 text-slate-600">{ticket.assignedTechnician?.name || 'Unassigned'}</td><td className="px-5 py-4"><PriorityBadge value={ticket.priority} /></td><td className="px-5 py-4"><StatusBadge value={ticket.status} /></td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{new Date(ticket.createdAt).toLocaleDateString()}</td><td className="whitespace-nowrap px-5 py-4 text-slate-600">{new Date(ticket.slaDeadline).toLocaleString()}</td><td className="px-5 py-4"><div className="flex gap-2"><Link to={`/tickets/${ticket._id}`} className="font-semibold text-indigo-600">View details</Link>{user.role === 'Admin' && <button type="button" onClick={() => setArchiveState(ticket, !showArchived)} className="font-semibold text-slate-600">{showArchived ? 'Restore' : 'Archive'}</button>}</div></td></tr>)}</tbody>
            </table></div>
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm">
              <p className="text-slate-500">{pagination.total} ticket{pagination.total === 1 ? '' : 's'} · Page {page} of {Math.max(1, pagination.pages)}</p>
              <div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => updatePage(page - 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-50">Previous</button><button type="button" disabled={page >= pagination.pages || loading} onClick={() => updatePage(page + 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-50">Next</button></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function TicketDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const [ticketRecord, setTicketRecord] = useState(null);
  const [loadedId, setLoadedId] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const ticket = ticketRecord?.id === id ? ticketRecord.data : null;
  const [comment, setComment] = useState('');
  const [resolutionReport, setResolutionReport] = useState({
    problemIdentified: '',
    rootCause: '',
    troubleshootingSteps: '',
    solutionImplemented: '',
    preventionRecommendations: '',
    additionalNotes: '',
  });
  const [reopenReason, setReopenReason] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [editForm, setEditForm] = useState({ title: '', description: '', category: '', impact: '', urgency: '' });
  const [technicians, setTechnicians] = useState([]);
  const [technicianId, setTechnicianId] = useState('');
  const [rating, setRating] = useState(5);
  const [responseTimeRating, setResponseTimeRating] = useState(5);
  const [technicalKnowledgeRating, setTechnicalKnowledgeRating] = useState(5);
  const [communicationRating, setCommunicationRating] = useState(5);
  const [solutionQualityRating, setSolutionQualityRating] = useState(5);
  const [issueResolved, setIssueResolved] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(0);

  async function load() {
    const { data } = await api.get(`/tickets/${id}`);
    setTicketRecord({ id, data: data.data });
    setLoadedId(id);
    setError('');
  }
  useEffect(() => {
    let active = true;
    api.get(`/tickets/${id}`)
      .then(({ data }) => {
        if (active) {
          setTicketRecord({ id, data: data.data });
          setPriority(data.data.priority);
          setEditForm({
            title: data.data.title,
            description: data.data.description,
            category: data.data.category,
            impact: data.data.impact,
            urgency: data.data.urgency,
          });
          setLoadedId(id);
          setLoadError(null);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setLoadError({ id, message: err.response?.data?.error?.message || 'Unable to load ticket.' });
      });
    if (user.role === 'Admin') {
      api.get('/users', { params: { role: 'Technician', active: true } })
        .then(({ data }) => { if (active) setTechnicians(data.data); })
        .catch((err) => { if (active) setError(err.response?.data?.error?.message || 'Unable to load technicians.'); });
    }
    return () => { active = false; };
  }, [id, user.role]);
  useEffect(() => {
    const initialClock = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => {
      window.clearTimeout(initialClock);
      window.clearInterval(timer);
    };
  }, []);

  async function statusUpdate(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.patch(`/tickets/${id}/status`, { status: nextStatus, resolutionReport, reopenReason });
      setNextStatus('');
      setReopenReason('');
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to update status.');
    } finally {
      setSaving(false);
    }
  }
  async function addComment(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post(`/tickets/${id}/comments`, { message: comment });
      setComment('');
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to add a message.');
    } finally {
      setSaving(false);
    }
  }
  async function assign(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.patch(`/tickets/${id}/assign`, { technicianId });
      setTechnicianId('');
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to assign ticket.');
    } finally {
      setSaving(false);
    }
  }
  async function submitFeedback(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post(`/tickets/${id}/feedback`, {
        rating,
        responseTimeRating,
        technicalKnowledgeRating,
        communicationRating,
        solutionQualityRating,
        issueResolved,
        comment: feedback,
      });
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to submit feedback.');
    } finally {
      setSaving(false);
    }
  }

  async function revoke(event) {
    event.preventDefault();
    if (!window.confirm(`Revoke ticket ${ticket.ticketId}?`)) return;
    setError('');
    setSaving(true);
    try {
      await api.post(`/tickets/${id}/revoke`, { reason: revokeReason });
      setRevokeReason('');
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to revoke ticket.');
    } finally {
      setSaving(false);
    }
  }

  async function changePriority(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.patch(`/tickets/${id}/priority`, { priority });
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to change priority.');
    } finally {
      setSaving(false);
    }
  }

  async function saveTicketEdits(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.patch(`/tickets/${id}`, editForm);
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to update ticket.');
    } finally {
      setSaving(false);
    }
  }

  async function changeArchiveState() {
    const archive = !ticket.archivedAt;
    if (!window.confirm(`${archive ? 'Archive' : 'Restore'} ticket ${ticket.ticketId}?`)) return;
    setError('');
    setSaving(true);
    try {
      await api.patch(`/tickets/${id}/${archive ? 'archive' : 'restore'}`, archive ? { reason: 'Archived by administrator' } : {});
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || `Unable to ${archive ? 'archive' : 'restore'} ticket.`);
    } finally {
      setSaving(false);
    }
  }

  if (loadedId !== id && loadError?.id !== id) return <div className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" aria-label="Loading ticket" />;
  if (!ticket) return <div><p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{loadError?.id === id ? loadError.message : 'Unable to load ticket.'}</p><Link to="/tickets" className="mt-4 inline-block text-sm font-semibold text-indigo-600">Back to tickets</Link></div>;

  const overdue = now > 0 && !['Resolved', 'Closed', 'Revoked'].includes(ticket.status) && new Date(ticket.slaDeadline) < new Date(now);
  const remainingMilliseconds = new Date(ticket.slaDeadline).getTime() - now;
  const countdown = now === 0
    ? 'Calculating time remaining...'
    : remainingMilliseconds <= 0
    ? 'Past due'
    : `${Math.floor(remainingMilliseconds / 3600000)}h ${Math.floor((remainingMilliseconds % 3600000) / 60000)}m remaining`;
  const transitions = {
    Open: ['Assigned', 'In Progress', 'On Hold'],
    Assigned: ['In Progress', 'Open', 'On Hold'],
    'In Progress': ['Resolved', 'On Hold'],
    'On Hold': ['In Progress', 'Resolved'],
    Resolved: ['Closed', 'Reopened'],
    Closed: ['Reopened'],
    Reopened: ['Assigned', 'In Progress', 'On Hold'],
  };
  const nextStatuses = (transitions[ticket.status] || []).filter((status) => {
    if (user.role === 'Employee') return ['Closed', 'Reopened'].includes(status);
    if (user.role === 'Technician') return !['Closed', 'Reopened'].includes(status);
    return status !== 'Resolved';
  });
  const progress = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
  const progressIndex = ticket.status === 'Reopened' ? 2 : progress.indexOf(ticket.status);

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div>
        {location.state?.successNotice && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{location.state.successNotice}</p>}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-semibold text-indigo-600">{ticket.ticketId}</p><h1 className="mt-1 text-2xl font-bold text-slate-900">{ticket.title}</h1></div>
            <div className="flex gap-2"><PriorityBadge value={ticket.priority} /><StatusBadge value={ticket.status} />{ticket.archivedAt && <Badge tone="slate">Archived</Badge>}</div>
          </div>
          <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-600">{ticket.description}</p>
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
            <p><span className="text-slate-500">Category:</span> <strong>{categoryLabels[ticket.category] || ticket.category}</strong></p>
            <p><span className="text-slate-500">Impact / Urgency:</span> <strong>{ticket.impact} / {ticket.urgency}</strong></p>
            <p><span className="text-slate-500">Assigned technician:</span> <strong>{ticket.assignedTechnician?.name || 'Unassigned'}</strong>{ticket.assignedTechnician?.specializations?.length > 0 && <span className="block text-xs text-slate-500">{ticket.assignedTechnician.specializations.join(', ')}</span>}</p>
            <p><span className="text-slate-500">Created:</span> <strong>{new Date(ticket.createdAt).toLocaleString()}</strong></p>
            <p><span className="text-slate-500">Last updated:</span> <strong>{new Date(ticket.updatedAt).toLocaleString()}</strong></p>
            <p><span className="text-slate-500">SLA deadline:</span> <strong className={overdue ? 'text-red-600' : ''}>{new Date(ticket.slaDeadline).toLocaleString()}</strong><span className={`block text-xs ${overdue ? 'text-red-600' : 'text-slate-500'}`}>{countdown}</span></p>
          </div>
          {ticket.resolutionReport ? (
            <section className="mt-5 rounded-lg border border-emerald-100 bg-emerald-50 p-4">
              <h2 className="text-sm font-semibold text-emerald-900">Technician resolution report</h2>
              <dl className="mt-3 space-y-3 text-sm text-emerald-900">
                <div><dt className="font-semibold">Problem identified</dt><dd className="mt-1 whitespace-pre-wrap">{ticket.resolutionReport.problemIdentified}</dd></div>
                <div><dt className="font-semibold">Root cause</dt><dd className="mt-1 whitespace-pre-wrap">{ticket.resolutionReport.rootCause}</dd></div>
                <div><dt className="font-semibold">Troubleshooting steps</dt><dd className="mt-1 whitespace-pre-wrap">{ticket.resolutionReport.troubleshootingSteps}</dd></div>
                <div><dt className="font-semibold">Solution implemented</dt><dd className="mt-1 whitespace-pre-wrap">{ticket.resolutionReport.solutionImplemented}</dd></div>
                <div><dt className="font-semibold">Prevention recommendations</dt><dd className="mt-1 whitespace-pre-wrap">{ticket.resolutionReport.preventionRecommendations}</dd></div>
                {ticket.resolutionReport.additionalNotes && <div><dt className="font-semibold">Additional notes</dt><dd className="mt-1 whitespace-pre-wrap">{ticket.resolutionReport.additionalNotes}</dd></div>}
                <div><dt className="font-semibold">Resolved by</dt><dd className="mt-1">{ticket.resolutionReport.technician?.name || ticket.assignedTechnician?.name || 'Technician'} · {new Date(ticket.resolutionReport.resolvedAt).toLocaleString()}</dd></div>
              </dl>
            </section>
          ) : ticket.resolutionNotes && <div className="mt-5 rounded-lg border border-emerald-100 bg-emerald-50 p-4"><h2 className="text-sm font-semibold text-emerald-900">Resolution notes</h2><p className="mt-2 whitespace-pre-wrap text-sm text-emerald-800">{ticket.resolutionNotes}</p></div>}
          {ticket.status === 'Reopened' && ticket.reopenReason && <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50 p-4"><h2 className="text-sm font-semibold text-amber-900">Reopen reason</h2><p className="mt-1 text-sm text-amber-800">{ticket.reopenReason}</p></div>}
          {ticket.status === 'Revoked' && ticket.revocationReason && <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4"><h2 className="text-sm font-semibold text-slate-900">Revocation reason</h2><p className="mt-1 text-sm text-slate-700">{ticket.revocationReason}</p></div>}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-slate-800">Ticket progress</h2>
            <div className="mt-4 grid grid-cols-5 gap-2">
                {progress.map((status, index) => <div key={status} className="text-center"><div className={`mx-auto h-2 rounded-full ${ticket.status !== 'Revoked' && index <= progressIndex ? 'bg-indigo-600' : 'bg-slate-200'}`} /><p className={`mt-2 text-[11px] ${ticket.status !== 'Revoked' && index <= progressIndex ? 'font-semibold text-indigo-700' : 'text-slate-500'}`}>{status}</p></div>)}
            </div>
            {['On Hold', 'Reopened', 'Revoked'].includes(ticket.status) && <p className="mt-3 text-xs font-medium text-amber-700">Current state: {ticket.status}</p>}
          </div>
        </div>
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Conversation</h2>
          <div className="mt-4 space-y-3">{ticket.comments?.length ? ticket.comments.map((item) => <div key={item._id} className="rounded-lg bg-slate-50 p-3"><p className="text-sm text-slate-700">{item.message}</p><p className="mt-2 text-xs text-slate-500">{item.author?.name || 'User'} · {item.author?.role || 'Account'} · {new Date(item.createdAt).toLocaleString()}</p></div>) : <p className="text-sm text-slate-500">No messages yet. Send additional information or contact your technician here.</p>}</div>
          <form onSubmit={addComment} className="mt-4 flex gap-2"><input required maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a message" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button disabled={saving} className="rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Sending...' : 'Send'}</button></form>
        </section>
        {ticket.activityHistory?.length > 0 && <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6"><h2 className="font-semibold text-slate-900">Activity history</h2><div className="mt-4 space-y-3">{ticket.activityHistory.map((item, index) => <div key={`${item.createdAt}-${index}`} className="flex gap-3 text-sm"><Clock3 size={16} className="mt-0.5 text-slate-400" /><div><p className="text-slate-700">{item.details}</p><p className="text-xs text-slate-500">{item.performedBy?.name ? `${item.performedBy.name} · ` : ''}{item.performedByRole || 'Account'} · {item.previousStatus ? `${item.previousStatus} → ` : ''}{item.newStatus || ''} · {new Date(item.createdAt).toLocaleString()}</p>{item.reason && <p className="mt-1 text-xs text-slate-600">Reason: {item.reason}</p>}</div></div>)}</div></section>}
      </div>
      <aside className="space-y-6">
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {nextStatuses.length > 0 && (
          <form onSubmit={statusUpdate} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-slate-900">{user.role === 'Employee' ? 'Ticket actions' : 'Update status'}</h2>
            <select required value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className={inputClass}>
              <option value="">Select status</option>
              {nextStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            {nextStatus === 'Resolved' && (
              <div className="mt-3 space-y-3">
                {[
                  ['problemIdentified', 'Actual problem identified', 2000],
                  ['rootCause', 'Root cause', 2000],
                  ['troubleshootingSteps', 'Troubleshooting steps performed', 5000],
                  ['solutionImplemented', 'Solution implemented', 5000],
                  ['preventionRecommendations', 'Prevention recommendations', 3000],
                ].map(([field, label, maxLength]) => <label key={field} className="block text-sm font-medium text-slate-700">{label}<textarea required maxLength={maxLength} value={resolutionReport[field]} onChange={(e) => setResolutionReport({ ...resolutionReport, [field]: e.target.value })} className={inputClass} rows={3} /></label>)}
                <label className="block text-sm font-medium text-slate-700">Additional notes (optional)<textarea maxLength={3000} value={resolutionReport.additionalNotes} onChange={(e) => setResolutionReport({ ...resolutionReport, additionalNotes: e.target.value })} className={inputClass} rows={2} /></label>
              </div>
            )}
            {nextStatus === 'Reopened' && <textarea required maxLength={1000} value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Why does this ticket need to be reopened?" className={`${inputClass} mt-3`} rows={3} />}
            <button disabled={saving} className="mt-3 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Update ticket'}</button>
          </form>
        )}
        {((user.role === 'Employee' && ['Open', 'Assigned'].includes(ticket.status)) || (user.role === 'Admin' && !['Resolved', 'Closed', 'Revoked'].includes(ticket.status))) && (
          <form onSubmit={revoke} className="rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="font-semibold text-amber-900">Revoke ticket</h2>
            <p className="mt-1 text-xs text-amber-800">{user.role === 'Admin' ? 'Administrator revocation is recorded in the ticket history.' : 'Available before work begins. After work starts, an administrator must revoke it.'}</p>
            <textarea required minLength={3} maxLength={1000} value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)} placeholder="Reason for revoking this request" className={`${inputClass} mt-3`} rows={3} />
            <button disabled={saving} className="mt-3 w-full rounded-lg border border-amber-400 bg-white px-4 py-2 text-sm font-semibold text-amber-900 disabled:opacity-50">Revoke ticket</button>
          </form>
        )}
        {user.role === 'Employee' && ['In Progress', 'On Hold', 'Reopened'].includes(ticket.status) && <p className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">Work has started. Contact an administrator if this ticket must be revoked.</p>}
        {user.role === 'Admin' && !['Resolved', 'Closed', 'Revoked'].includes(ticket.status) && <form onSubmit={assign} className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Assign technician</h2><select required value={technicianId} onChange={(e) => setTechnicianId(e.target.value)} className={inputClass}><option value="">Select technician</option>{technicians.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select><button disabled={saving} className="mt-3 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Assign</button></form>}
        {user.role === 'Admin' && (
          <>
            <form onSubmit={changePriority} className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-900">Change priority</h2>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClass}>{['Critical', 'High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}</select>
              <button disabled={saving || priority === ticket.priority} className="mt-3 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save priority</button>
            </form>
            <form onSubmit={saveTicketEdits} className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-900">Edit ticket</h2>
              <label className="mt-3 block text-sm font-medium text-slate-700">Title<input required minLength={5} maxLength={160} value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} className={inputClass} /></label>
              <label className="mt-3 block text-sm font-medium text-slate-700">Description<textarea required minLength={10} maxLength={5000} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className={inputClass} rows={4} /></label>
              <label className="mt-3 block text-sm font-medium text-slate-700">Category<select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className={inputClass}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
              {['impact', 'urgency'].map((field) => <label key={field} className="mt-3 block text-sm font-medium capitalize text-slate-700">{field}<select value={editForm[field]} onChange={(e) => setEditForm({ ...editForm, [field]: e.target.value })} className={inputClass}>{['High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}</select></label>)}
              <button disabled={saving} className="mt-3 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Save ticket details</button>
            </form>
            <button type="button" disabled={saving} onClick={changeArchiveState} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">{ticket.archivedAt ? 'Restore ticket' : 'Archive ticket'}</button>
          </>
        )}
        {user.role === 'Employee' && ['Resolved', 'Closed'].includes(ticket.status) && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-slate-900">Resolution feedback</h2>
            {ticket.feedbackRating !== null && ticket.feedbackRating !== undefined ? (
              <div className="mt-3 text-sm text-slate-600"><p>Overall: {ticket.feedbackRating}/5 · Response: {ticket.responseTimeRating ?? '—'}/5 · Technical knowledge: {ticket.technicalKnowledgeRating ?? '—'}/5 · Communication: {ticket.communicationRating ?? '—'}/5 · Solution: {ticket.solutionQualityRating ?? '—'}/5</p><p className="mt-2">Issue resolved: {ticket.issueResolved === null ? 'Not recorded' : ticket.issueResolved ? 'Yes' : 'No'}</p>{ticket.feedbackComment && <p className="mt-2">{ticket.feedbackComment}</p>}</div>
            ) : (
              <form onSubmit={submitFeedback}>
                {[['Overall rating', rating, setRating], ['Response time', responseTimeRating, setResponseTimeRating], ['Technical knowledge', technicalKnowledgeRating, setTechnicalKnowledgeRating], ['Communication', communicationRating, setCommunicationRating], ['Solution quality', solutionQualityRating, setSolutionQualityRating]].map(([label, value, setter]) => <label key={label} className="mt-3 block text-sm font-medium text-slate-700">{label}<select value={value} onChange={(e) => setter(Number(e.target.value))} className={inputClass}>{[5, 4, 3, 2, 1].map((item) => <option key={item} value={item}>{item} star{item === 1 ? '' : 's'}</option>)}</select></label>)}
                <label className="mt-3 block text-sm font-medium text-slate-700">Is the issue resolved?<select value={String(issueResolved)} onChange={(e) => setIssueResolved(e.target.value === 'true')} className={inputClass}><option value="true">Yes</option><option value="false">No, it persists</option></select></label>
                <textarea maxLength={1000} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Written feedback (optional)" className={`${inputClass} mt-3`} rows={3} />
                <button disabled={saving} className="mt-3 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Submitting...' : 'Submit feedback'}</button>
              </form>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}

function PriorityBadge({ value }) {
  const tones = { Critical: 'red', High: 'amber', Medium: 'indigo', Low: 'slate' };
  return <Badge tone={tones[value] || 'slate'}>{value}</Badge>;
}

function StatusBadge({ value }) {
  const tones = { Open: 'blue', Assigned: 'indigo', 'In Progress': 'amber', 'On Hold': 'amber', Resolved: 'green', Closed: 'slate', Reopened: 'indigo', Revoked: 'slate' };
  return <Badge tone={tones[value] || 'slate'}>{value}</Badge>;
}
