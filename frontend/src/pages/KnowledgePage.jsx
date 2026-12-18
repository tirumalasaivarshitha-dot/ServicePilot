import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/UI';
import { useAuth } from '../context/AuthContext';

const categories = ['Network', 'Hardware', 'Software', 'Access Management', 'Cloud Infrastructure', 'Security', 'Email and Communication', 'Other'];
const categoryLabels = {
  Network: 'Network and Internet',
  Security: 'Cybersecurity',
  'Access Management': 'Account and Access',
};
const emptyForm = { title: '', content: '', category: 'Network', keywords: '' };

export default function KnowledgePage() {
  const { user } = useAuth();
  const [articles, setArticles] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/knowledge', { params: { search: search || undefined, category: category || undefined } })
      .then(({ data }) => { if (active) setArticles(data.data); })
      .catch((err) => { if (active) setError(err.response?.data?.error?.message || 'Unable to load knowledge articles.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, category]);

  async function create(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.post('/knowledge', {
        ...form,
        keywords: form.keywords.split(',').map((item) => item.trim()).filter(Boolean),
      });
      setForm(emptyForm);
      setSuccess('Article published.');
      const { data } = await api.get('/knowledge', { params: { search: search || undefined, category: category || undefined } });
      setArticles(data.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to publish article.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this knowledge article?')) return;
    setError('');
    try {
      await api.delete(`/knowledge/${id}`);
      setArticles((current) => current.filter((article) => article._id !== id));
      setSuccess('Article deleted.');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to delete article.');
    }
  }

  return (
    <div>
      <div className="mb-6"><p className="text-sm font-medium text-indigo-600">Self-service support</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Knowledge base</h1><p className="mt-1 text-sm text-slate-500">Search practical guidance for common IT issues.</p></div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section>
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
            <label className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input value={search} onChange={(e) => { setSearch(e.target.value); setLoading(true); setError(''); }} placeholder="Search articles and keywords" className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm" /></label>
            <select value={category} onChange={(e) => { setCategory(e.target.value); setLoading(true); setError(''); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">All categories</option>{categories.map((item) => <option key={item} value={item}>{categoryLabels[item] || item}</option>)}</select>
          </div>
          {loading ? <div className="space-y-3"><div className="h-32 animate-pulse rounded-xl bg-white" /><div className="h-32 animate-pulse rounded-xl bg-white" /></div> : articles.length ? (
            <div className="grid gap-3">
              {articles.map((article) => <article key={article._id} className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold text-slate-900">{article.title}</h2><p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{article.content}</p></div><Badge tone="indigo">{categoryLabels[article.category] || article.category}</Badge></div><div className="mt-4 flex items-center justify-between"><Link to={`/knowledge/${article._id}`} className="text-sm font-semibold text-indigo-600 hover:text-indigo-800">Read article</Link>{user.role === 'Admin' && <button type="button" onClick={() => remove(article._id)} className="text-sm font-semibold text-red-600">Delete</button>}</div></article>)}
            </div>
          ) : <div className="rounded-xl border border-slate-200 bg-white p-8 text-center"><h2 className="font-semibold text-slate-800">No articles found</h2><p className="mt-1 text-sm text-slate-500">Try another search or category.</p></div>}
        </section>
        {user.role === 'Admin' && <form onSubmit={create} className="h-fit rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-slate-900">Publish article</h2>{['title', 'keywords'].map((field) => <label key={field} className="mt-3 block text-sm font-medium capitalize text-slate-700">{field === 'keywords' ? 'Keywords (comma separated)' : field}<input required value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>)}<label className="mt-3 block text-sm font-medium text-slate-700">Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">{categories.map((item) => <option key={item} value={item}>{categoryLabels[item] || item}</option>)}</select></label><label className="mt-3 block text-sm font-medium text-slate-700">Content<textarea required rows={6} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><button disabled={saving} className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Publishing...' : 'Publish article'}</button></form>}
      </div>
    </div>
  );
}

export function KnowledgeArticlePage() {
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get(`/knowledge/${id}`)
      .then(({ data }) => { if (active) setArticle(data.data); })
      .catch((err) => { if (active) setError(err.response?.data?.error?.message || 'Unable to load this article.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function vote(helpful) {
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post(`/knowledge/${id}/feedback`, { helpful });
      setArticle((current) => ({ ...current, ...data.data }));
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Unable to save feedback.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="h-48 animate-pulse rounded-xl bg-white" aria-label="Loading article" />;
  if (!article) return <div><p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error || 'Article not found.'}</p><Link to="/knowledge" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600"><ArrowLeft size={16} /> Back to knowledge base</Link></div>;

  return (
    <article className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 md:p-8">
      <Link to="/knowledge" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600"><ArrowLeft size={16} /> Knowledge base</Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-slate-500">{article.createdBy?.name ? `By ${article.createdBy.name}` : 'Support article'}</p><h1 className="mt-1 text-2xl font-bold text-slate-900">{article.title}</h1></div><Badge tone="indigo">{categoryLabels[article.category] || article.category}</Badge></div>
      <p className="mt-6 whitespace-pre-wrap text-sm leading-7 text-slate-700">{article.content}</p>
      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <section className="mt-8 border-t border-slate-200 pt-5">
        <h2 className="font-semibold text-slate-900">Was this article helpful?</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" disabled={saving} onClick={() => vote(true)} className={`rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50 ${article.userVote === true ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-300 text-slate-700'}`}>Helpful ({article.helpfulCount})</button>
          <button type="button" disabled={saving} onClick={() => vote(false)} className={`rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50 ${article.userVote === false ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-300 text-slate-700'}`}>Not helpful ({article.notHelpfulCount})</button>
        </div>
      </section>
    </article>
  );
}
