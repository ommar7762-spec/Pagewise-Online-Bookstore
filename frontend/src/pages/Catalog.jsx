import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { money, useApi } from '../hooks';
import BookCover from '../components/BookCover';
import Pagination from '../components/Pagination';
import { Empty, ErrorBox, Loading } from '../components/State';

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) || '';
  const [qInput, setQInput] = useState(get('q'));

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '1', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  // debounce the search box
  useEffect(() => {
    const t = setTimeout(() => { if (qInput !== get('q')) update({ q: qInput }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qInput]);

  const categories = useApi(() => api('/categories'), []);
  const query = Object.fromEntries(params.entries());
  const books = useApi(() => api('/books', { params: { ...query, limit: 12 } }), [params.toString()]);

  const page = Number(get('page') || 1);

  return (
    <>
      <h1>Find your next read</h1>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="q">Search title, author or ISBN</label>
          <input id="q" type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="category">Category</label>
          <select id="category" value={get('category')} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.data && categories.data.data.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.book_count})</option>)}
          </select>
        </div>
        <div className="field field-sm">
          <label htmlFor="minPrice">Min price</label>
          <input id="minPrice" type="number" min="0" value={get('minPrice')} onChange={(e) => update({ minPrice: e.target.value })} />
        </div>
        <div className="field field-sm">
          <label htmlFor="maxPrice">Max price</label>
          <input id="maxPrice" type="number" min="0" value={get('maxPrice')} onChange={(e) => update({ maxPrice: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" value={get('sort') || 'newest'} onChange={(e) => update({ sort: e.target.value })}>
            <option value="newest">Newest</option>
            <option value="title">Title A-Z</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
        <label className="check">
          <input type="checkbox" checked={get('inStock') === 'true'} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} />
          In stock only
        </label>
      </form>

      {books.loading && !books.data && <Loading label="Loading books..." />}
      {books.error && <ErrorBox error={books.error} onRetry={books.reload} />}
      {books.data && (
        <>
          <p className="muted" aria-live="polite">{books.data.meta.total} {books.data.meta.total === 1 ? 'book' : 'books'} found</p>
          {books.data.data.length === 0 ? (
            <Empty>No books match these filters. Try removing a filter or searching for something else.</Empty>
          ) : (
            <ul className="grid">
              {books.data.data.map((b) => (
                <li key={b.id} className="card">
                  <Link to={`/books/${b.id}`} className="card-link">
                    <BookCover book={b} />
                    <h2>{b.title}</h2>
                  </Link>
                  <p className="muted">{b.authors.map((a) => a.name).join(', ')}</p>
                  <p className="row">
                    <strong className="price">{money(b.price)}</strong>
                    <span className={b.stock > 0 ? 'muted' : 'out'}>{b.stock > 0 ? `${b.stock} in stock` : 'Out of stock'}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Pagination page={page} totalPages={books.data.meta.totalPages} onChange={(p) => update({ page: String(p) })} />
        </>
      )}
    </>
  );
}
