import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, UserRound, Wrench } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const roles = [
  { value: 'Employee', description: 'Report and track support requests', icon: UserRound },
  { value: 'Technician', description: 'Manage assigned support work', icon: Wrench },
  { value: 'Admin', description: 'Manage accounts and operations', icon: ShieldCheck },
];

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

const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [role, setRole] = useState('Employee');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', { ...form, role });
      login(data.data);
      const actualRole = data.data.user.role;
      navigate(actualRole === 'Admin' ? '/admin' : actualRole === 'Technician' ? '/technician' : '/employee');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to log in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your ServicePilot workspace">
      <form onSubmit={submit} className="space-y-4">
        <RoleSelector value={role} onChange={setRole} options={roles} label="Choose your role" />
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <label className="block text-sm font-medium text-slate-700">Email<input required autoComplete="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} /></label>
        <PasswordField label="Password" value={form.password} onChange={(password) => setForm({ ...form, password })} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} autoComplete="current-password" />
        <button disabled={loading} className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">New to ServicePilot? <Link className="font-semibold text-indigo-600" to="/register">Create an account</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const [role, setRole] = useState('Employee');
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: '',
    specialization: 'Network',
    invitationCode: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = role === 'Technician' ? '/auth/register/technician' : '/auth/register';
      const registration = { ...form };
      delete registration.confirmPassword;
      const payload = role === 'Technician'
        ? registration
        : { name: registration.name, email: registration.email, department: registration.department, password: registration.password };
      await api.post(endpoint, payload);
      setSuccess(`Your ${role.toLowerCase()} account was submitted for administrator approval. You can sign in after it is approved.`);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to create your account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Choose the account type you were invited to use" wide>
      <form onSubmit={submit} className="space-y-4">
        <RoleSelector value={role} onChange={(nextRole) => { setRole(nextRole); setError(''); }} options={roles.slice(0, 2)} label="Account type" />
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{success} <Link className="font-semibold underline" to="/login">Sign in</Link></p>}
        <label className="block text-sm font-medium text-slate-700">Full name<input required minLength={2} maxLength={100} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} /></label>
        <label className="block text-sm font-medium text-slate-700">Email<input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} /></label>
        <label className="block text-sm font-medium text-slate-700">Department<input required maxLength={100} autoComplete="organization-title" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputClass} /></label>
        {role === 'Technician' && (
          <div className="space-y-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">Technician approval required</p>
            <p className="text-xs leading-5 text-amber-800">Technician accounts require a one-time invitation issued by a ServicePilot administrator. Role access is assigned by the server after the invitation is verified.</p>
            <label className="block text-sm font-medium text-slate-700">Specialization<select required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className={inputClass}>{specializations.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            <label className="block text-sm font-medium text-slate-700">Invitation code<input required autoComplete="one-time-code" value={form.invitationCode} onChange={(e) => setForm({ ...form, invitationCode: e.target.value.trim() })} className={inputClass} /></label>
          </div>
        )}
        <PasswordField label="Password" value={form.password} onChange={(password) => setForm({ ...form, password })} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} autoComplete="new-password" minLength={8} />
        <PasswordField label="Confirm password" value={form.confirmPassword} onChange={(confirmPassword) => setForm({ ...form, confirmPassword })} visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} autoComplete="new-password" minLength={8} />
        <button disabled={loading || Boolean(success)} className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Creating account...' : success ? 'Submitted for approval' : role === 'Technician' ? 'Create invited technician account' : 'Create employee account'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-indigo-600" to="/login">Sign in</Link></p>
    </AuthShell>
  );
}

function RoleSelector({ value, onChange, options, label }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-700">{label}</legend>
      <div className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map(({ value: option, description, icon: Icon }) => {
          const selected = value === option;
          return (
            <button key={option} type="button" aria-pressed={selected} onClick={() => onChange(option)} className={`rounded-lg border p-3 text-left transition-colors ${selected ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}`}>
              <span className="flex items-center gap-2 text-sm font-semibold"><Icon size={16} />{option === 'Admin' ? 'Admin' : option}</span>
              <span className="mt-1 block text-[11px] leading-4 text-slate-500">{description}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  autoComplete,
  minLength,
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">{label}
      <span className="relative mt-1 block">
        <input required type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} pr-11`} />
        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={onToggle} className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-indigo-600">{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </span>
    </label>
  );
}

function AuthShell({ title, subtitle, children, wide = false }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8">
      <section className={`w-full ${wide ? 'max-w-xl' : 'max-w-md'} rounded-2xl border border-slate-200 bg-white p-8 shadow-sm`}>
        <p className="text-sm font-bold uppercase tracking-widest text-indigo-600">ServicePilot</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
        {children}
      </section>
    </main>
  );
}
