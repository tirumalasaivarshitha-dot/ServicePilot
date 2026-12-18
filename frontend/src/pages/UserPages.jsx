import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { Badge } from '../components/UI';

const specializations = [
  'Network',
  'Hardware',
  'Software',
  'Security',
  'Cloud Infrastructure',
  'Access Management',
  'Email and Communication',
  'Other',
];

export function UserManagement({ role: roleFilter }) {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: '',
    role: roleFilter || 'Employee',
    specializations: ['Network'],
  });
  const [invitationForm, setInvitationForm] = useState({ email: '', specialization: 'Network' });
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [loadingInvitation, setLoadingInvitation] = useState(false);

  const load = useCallback(async () => {
    const { data } = await api.get('/users', { params: roleFilter ? { role: roleFilter } : {} });
    setUsers(data.data);
  }, [roleFilter]);

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.error?.message || 'Unable to load users'));
  }, [load]);

  async function create(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/users', form);
      setForm({
        name: '',
        email: '',
        password: '',
        department: '',
        role: roleFilter || 'Employee',
        specializations: ['Network'],
      });
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to create account');
    }
  }

  async function updateStatus(user, status) {
    if (!window.confirm(`${status} ${user.name}'s account?`)) return;
    setError('');
    try {
      await api.patch(`/users/${user._id}/status`, { status });
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to update account status');
    }
  }

  async function createInvitation(event) {
    event.preventDefault();
    setError('');
    setInvitation(null);
    setCopied(false);
    setLoadingInvitation(true);
    try {
      const { data } = await api.post('/users/technician-invitations', invitationForm);
      setInvitation(data.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to create technician invitation');
    } finally {
      setLoadingInvitation(false);
    }
  }

  async function copyInvitationCode() {
    try {
      await navigator.clipboard.writeText(invitation.invitationCode);
      setCopied(true);
    } catch {
      setError('Could not copy the invitation code. Select and copy it manually.');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
      <div className="space-y-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <form onSubmit={create} className="h-fit rounded-xl border border-slate-200 bg-white p-5">
          <h1 className="font-semibold text-slate-900">Create {roleFilter ? roleFilter.toLowerCase() : 'employee or technician'} account</h1>
          <p className="mt-1 text-xs text-slate-500">New accounts remain pending until an administrator approves them.</p>
          {!roleFilter && (
            <label className="mt-3 block text-sm font-medium text-slate-700">Role
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                <option>Employee</option>
                <option>Technician</option>
              </select>
            </label>
          )}
          {['name', 'email', 'department', 'password'].map((field) => (
            <label key={field} className="mt-3 block text-sm font-medium capitalize text-slate-700">{field}
              <input required type={field === 'email' ? 'email' : field === 'password' ? 'password' : 'text'} minLength={field === 'password' ? 8 : field === 'name' ? 2 : undefined} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          ))}
          {(roleFilter === 'Technician' || (!roleFilter && form.role === 'Technician')) && (
            <label className="mt-3 block text-sm font-medium text-slate-700">Primary specialization
              <select value={form.specializations[0]} onChange={(e) => setForm({ ...form, specializations: [e.target.value] })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                {specializations.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          )}
          <button className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Create pending account</button>
        </form>

        {roleFilter !== 'Employee' && <form onSubmit={createInvitation} className="h-fit rounded-xl border border-indigo-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Invite a technician</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">Creates a single-use invitation bound to this email. It expires after 24 hours.</p>
          <label className="mt-3 block text-sm font-medium text-slate-700">Email
            <input required type="email" value={invitationForm.email} onChange={(e) => setInvitationForm({ ...invitationForm, email: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="mt-3 block text-sm font-medium text-slate-700">Specialization
            <select value={invitationForm.specialization} onChange={(e) => setInvitationForm({ ...invitationForm, specialization: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              {specializations.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <button disabled={loadingInvitation} className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{loadingInvitation ? 'Creating invitation...' : 'Create invitation'}</button>
          {invitation && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-sm font-semibold text-emerald-900">Invitation created for {invitation.email}</p>
              <p className="mt-1 text-xs text-emerald-800">Expires {new Date(invitation.expiresAt).toLocaleString()}. This code is shown only once.</p>
              <code className="mt-2 block break-all rounded bg-white p-2 text-xs text-slate-800">{invitation.invitationCode}</code>
              <button type="button" onClick={copyInvitationCode} className="mt-2 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900">{copied ? 'Copied' : 'Copy invitation code'}</button>
            </div>
          )}
        </form>}
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <h1 className="border-b border-slate-200 px-5 py-4 text-lg font-semibold text-slate-900">{roleFilter ? `Manage ${roleFilter.toLowerCase()}s` : 'Account management'}</h1>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const status = user.status || (user.active ? 'Approved' : 'Deactivated');
                return (
                  <tr key={user._id}>
                    <td className="px-5 py-4"><p className="font-medium text-slate-900">{user.name}</p><p className="text-xs text-slate-500">{user.email}</p></td>
                    <td className="px-5 py-4">{user.role}</td>
                    <td className="px-5 py-4"><Badge tone={status === 'Approved' ? 'green' : status === 'Pending' ? 'amber' : 'slate'}>{status}</Badge></td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        {status !== 'Approved' && user.role !== 'Admin' && <button onClick={() => updateStatus(user, 'Approved')} className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800">{status === 'Deactivated' ? 'Activate' : 'Approve'}</button>}
                        {status === 'Pending' && <button onClick={() => updateStatus(user, 'Rejected')} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700">Reject</button>}
                        {status === 'Approved' && user.role !== 'Admin' && <button onClick={() => updateStatus(user, 'Deactivated')} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">Deactivate</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function ApprovalRequests() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await api.get('/users', { params: { status: 'Pending' } });
    setUsers(data.data);
  }, []);

  useEffect(() => {
    load()
      .catch((err) => setError(err.response?.data?.error?.message || 'Unable to load approval requests'))
      .finally(() => setLoading(false));
  }, [load]);

  async function review(user, status) {
    if (status === 'Rejected' && !window.confirm(`Reject ${user.name}'s account request?`)) return;
    setError('');
    try {
      await api.patch(`/users/${user._id}/status`, { status });
      await load();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to update approval request');
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4">
        <h1 className="text-lg font-semibold text-slate-900">Approval requests</h1>
        <p className="mt-1 text-sm text-slate-500">Review new employee and technician accounts before granting access.</p>
      </div>
      {error && <p role="alert" className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {loading ? <p className="p-5 text-sm text-slate-500">Loading requests...</p> : users.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-500">There are no pending approval requests.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {users.map((user) => (
            <article key={user._id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="font-semibold text-slate-900">{user.name}</p>
                <p className="text-sm text-slate-500">{user.email} · {user.department} · {user.role}</p>
                {user.role === 'Technician' && <p className="mt-1 text-xs text-slate-500">Specialization: {user.specializations?.join(', ') || 'Not specified'}</p>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => review(user, 'Approved')} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white">Approve</button>
                <button onClick={() => review(user, 'Rejected')} className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700">Reject</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
