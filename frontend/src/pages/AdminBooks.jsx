import { useState } from 'react';
import { api } from '../api';
import { money, useApi } from '../hooks';
import BookCover from '../components/BookCover';
import Field from '../components/Field';
import Pagination from '../components/Pagination';
import { Empty, ErrorBox, Loading } from '../components/State';

const blank = { title: '', isbn: '', description: '', price: '', stock: '', categoryId: '', authorIds: [] };

export function validateBook(v) {
  const e = {};
  if (!v.title.trim()) e.title = 'Title is required.';
  if (!/^[0-9X-]{10,17}$/.test(v.isbn.trim())) e.isbn = 'ISBN must be 10-17 digits (hyphens allowed).';
  if (v.price === '' || Number(v.price) < 0) e.price = 'Enter a price of 0 or more.';
  if (v.stock === '' || !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0) e.stock = 'Enter a whole number of 0 or more.';
  if (!v.categoryId) e.categoryId = 'Choose a category.';
  if (v.authorIds.length === 0) e.authorIds = 'Choose at least one author.';
  return e;
}

function BookForm({ initial, book, categories, authors, onSaved, onCancel, reloadAuthors }) {
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [newAuthor, setNewAuthor] = useState('');
  const [current, setCurrent] = useState(book);
  const errors = validateBook(values);
  const bind = (k) => ({
    value: values[k],
    onChange: (e) => setValues({ ...values, [k]: e.target.value }),
    onBlur: () => setTouched({ ...touched, [k]: true }),
    error: touched[k] ? errors[k] : '',
  });

  const save = async (e) => {
    e.preventDefault();
    setTouched({ title: true, isbn: true, price: true, stock: true, categoryId: true, authorIds: true });
    if (Object.keys(errors).length) return;
    setBusy(true);
    setError('');
    const body = { ...values, title: values.title.trim(), isbn: values.isbn.trim(), price: Number(values.price), stock: Number(values.stock), categoryId: Number(values.categoryId), authorIds: values.authorIds.map(Number) };
    try {
      const saved = current ? await api(`/books/${current.id}`, { method: 'PUT', body }) : await api('/books', { method: 'POST', body });
      setCurrent(saved);
      onSaved(saved);
    } catch (err) {
      setError(err.details ? `${err.message}: ${err.details.map((d) => `${d.field} ${d.message}`).join('; ')}` : err.message);
    } finally { setBusy(false); }
  };

  const addAuthor = async () => {
    if (newAuthor.trim().length < 2) return;
    try {
      const a = await api('/authors', { method: 'POST', body: { name: newAuthor.trim() } });
      await reloadAuthors();
      setValues((v) => ({ ...v, authorIds: [...v.authorIds, String(a.id)] }));
      setNewAuthor('');
    } catch (err) { setError(err.message); }
  };

  const uploadCover = async (e) => {
    const file = e.target.files[0];
    if (!file || !current) return;
    const fd = new FormData();
    fd.append('cover', file);
    setError('');
    try { setCurrent(await api(`/books/${current.id}/cover`, { method: 'POST', formData: fd })); onSaved(null); } catch (err) { setError(err.message); }
  };

  return (
    <form className="form panel" onSubmit={save} noValidate aria-label={current ? 'Edit book' : 'New book'}>
      <h2>{current ? 'Edit book' : 'New book'}</h2>
      <Field id="b-title" label="Title" {...bind('title')} />
      <Field id="b-isbn" label="ISBN" {...bind('isbn')} />
      <Field id="b-desc" label="Description" as="textarea" rows="3" value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })} />
      <div className="row">
        <Field id="b-price" label="Price ($)" type="number" min="0" step="0.01" {...bind('price')} />
        <Field id="b-stock" label="Stock" type="number" min="0" step="1" {...bind('stock')} />
      </div>
      <Field id="b-cat" label="Category" as="select" {...bind('categoryId')}>
        <option value="">Select...</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Field>
      <Field id="b-auth" label="Authors" as="select" multiple size="5" hint="Hold Ctrl or Cmd to select several."
        value={values.authorIds} onBlur={() => setTouched({ ...touched, authorIds: true })}
        onChange={(e) => setValues({ ...values, authorIds: [...e.target.selectedOptions].map((o) => o.value) })}
        error={touched.authorIds ? errors.authorIds : ''}>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </Field>
      <div className="row">
        <Field id="b-newauthor" label="Add a new author" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} />
        <button type="button" className="btn btn-ghost" onClick={addAuthor}>Add author</button>
      </div>
      {current && (
        <div>
          <BookCover book={current} size="sm" />
          <Field id="b-cover" label="Cover image (JPEG, PNG or WebP, max 2 MB)" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadCover} />
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save book'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Close</button>
      </div>
    </form>
  );
}

export default function AdminBooks() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | book
  const [actionError, setActionError] = useState('');
  const books = useApi(() => api('/books', { params: { q, page, limit: 10, sort: 'title' } }), [q, page]);
  const categories = useApi(() => api('/categories'), []);
  const authors = useApi(() => api('/authors'), []);

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.title}"? This cannot be undone.`)) return;
    setActionError('');
    try { await api(`/books/${b.id}`, { method: 'DELETE' }); books.reload(); } catch (err) { setActionError(err.message); }
  };
  const toInitial = (b) => ({ title: b.title, isbn: b.isbn, description: b.description, price: String(b.price), stock: String(b.stock), categoryId: String(b.category_id), authorIds: b.authors.map((a) => String(a.id)) });

  return (
    <>
      <div className="row row-between">
        <div className="field"><label htmlFor="bq">Search books</label><input id="bq" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>Add book</button>
      </div>
      {actionError && <p className="error" role="alert">{actionError}</p>}

      {editing && categories.data && authors.data && (
        <BookForm key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? blank : toInitial(editing)} book={editing === 'new' ? null : editing}
          categories={categories.data.data} authors={authors.data.data}
          reloadAuthors={async () => authors.reload()}
          onSaved={() => books.reload()} onCancel={() => setEditing(null)} />
      )}

      {books.loading && !books.data && <Loading />}
      {books.error && <ErrorBox error={books.error} onRetry={books.reload} />}
      {books.data && (books.data.data.length === 0 ? <Empty>No books found.</Empty> : (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Title</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {books.data.data.map((b) => (
                  <tr key={b.id}>
                    <td>{b.title}<br /><span className="muted">{b.authors.map((a) => a.name).join(', ')}</span></td>
                    <td>{b.category_name}</td><td>{money(b.price)}</td>
                    <td className={b.stock < 5 ? 'out' : undefined}>{b.stock}</td>
                    <td className="actions">
                      <button type="button" className="btn btn-ghost" onClick={() => setEditing(b)}>Edit<span className="sr-only"> {b.title}</span></button>
                      <button type="button" className="btn btn-ghost" onClick={() => remove(b)}>Delete<span className="sr-only"> {b.title}</span></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={books.data.meta.totalPages} onChange={setPage} />
        </>
      ))}
    </>
  );
}
