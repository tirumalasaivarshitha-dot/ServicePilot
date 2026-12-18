import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({ name: user.name || '', department: user.department || '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [success, setSuccess] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) {
          updateUser(data.data);
          setForm({ name: data.data.name, department: data.data.department || '' });
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error?.message || 'Unable to load your profile.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [updateUser]);

  async function saveProfile(event) {
    event.preventDefault();
    setSavingProfile(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.patch('/auth/me', form);
      updateUser(data.data);
      setSuccess('Profile updated.');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to update your profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setSavingPassword(true);
    setPasswordError('');
    setPasswordSuccess('');
    try {
      const { data } = await api.patch('/auth/password', passwordForm);
      setPasswordForm({ currentPassword: '', newPassword: '' });
      setPasswordSuccess(data.data.message);
    } catch (err) {
      setPasswordError(err.response?.data?.error?.message || 'Unable to update your password.');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><p className="text-sm font-medium text-indigo-600">Account</p><h1 className="mt-1 text-2xl font-bold text-slate-900">My profile</h1></div>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Personal details</h2>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}
        {loading ? <p className="mt-4 text-sm text-slate-500">Loading profile...</p> : (
          <form onSubmit={saveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Full name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
            <label className="text-sm font-medium text-slate-700">Email<input readOnly value={user.email} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-500" /></label>
            <label className="text-sm font-medium text-slate-700">Department<input maxLength={100} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
            <div className="text-sm font-medium text-slate-700">Role<p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-600">{user.role}</p></div>
            <div className="text-sm font-medium text-slate-700">Registered<p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-600">{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Not available'}</p></div>
            <div className="text-sm font-medium text-slate-700">Account status<p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-600">{user.active ? 'Active' : 'Inactive'}</p></div>
            <div className="sm:col-span-2"><button disabled={savingProfile} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{savingProfile ? 'Saving...' : 'Save profile'}</button></div>
          </form>
        )}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Change password</h2>
        {passwordError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{passwordError}</p>}
        {passwordSuccess && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{passwordSuccess}</p>}
        <form onSubmit={changePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Current password<input required type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
          <label className="text-sm font-medium text-slate-700">New password<input required type="password" minLength={8} autoComplete="new-password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
          <div className="sm:col-span-2"><button disabled={savingPassword} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">{savingPassword ? 'Updating...' : 'Update password'}</button></div>
        </form>
      </section>
    </div>
  );
}

export function UnauthorizedPage() {
  return <UtilityState title="Unauthorized" text="You do not have permission to access this page." />;
}

export function NotFoundPage() {
  return <UtilityState title="Page not found" text="The requested page does not exist." />;
}

function UtilityState({ title, text }) {
  return <div className="flex min-h-[60vh] items-center justify-center"><section className="text-center"><h1 className="text-3xl font-bold text-slate-900">{title}</h1><p className="mt-2 text-slate-500">{text}</p><Link to="/login" className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Go to login</Link></section></div>;
}
