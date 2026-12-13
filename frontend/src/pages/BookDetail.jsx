import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useCart } from '../cart';
import { dateTime, money, useApi } from '../hooks';
import BookCover from '../components/BookCover';
import Field from '../components/Field';
import Pagination from '../components/Pagination';
import { ErrorBox, Loading } from '../components/State';

function Reviews({ bookId, onChanged }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const reviews = useApi(() => api(`/books/${bookId}/reviews`, { params: { page, limit: 5 } }), [bookId, page]);
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api(`/books/${bookId}/reviews`, { method: 'POST', body: { rating: Number(rating), comment } });
      setComment('');
      setPage(1);
      reviews.reload();
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="reviews-h">
      <h2 id="reviews-h">Reviews</h2>
      {reviews.loading && !reviews.data && <Loading />}
      {reviews.error && <ErrorBox error={reviews.error} onRetry={reviews.reload} />}
      {reviews.data && (reviews.data.data.length === 0 ? <p className="muted">No reviews yet. Be the first to share what you thought.</p> : (
        <ul className="reviews">
          {reviews.data.data.map((r) => (
            <li key={r.id}>
              <p><strong>{r.reviewer}</strong> <span aria-label={`${r.rating} out of 5 stars`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span></p>
              {r.comment && <p>{r.comment}</p>}
              <time className="muted" dateTime={r.created_at}>{dateTime(r.created_at)}</time>
            </li>
          ))}
        </ul>
      ))}
      {reviews.data && <Pagination page={page} totalPages={reviews.data.meta.totalPages} onChange={setPage} />}

      {user ? (
        <form onSubmit={submit} className="form" noValidate>
          <h3>Write a review</h3>
          <Field id="rating" label="Rating" as="select" value={rating} onChange={(e) => setRating(e.target.value)}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'star' : 'stars'}</option>)}
          </Field>
          <Field id="comment" label="Comment (optional)" as="textarea" rows="3" maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting...' : 'Post review'}</button>
        </form>
      ) : (
        <p><Link to="/login" state={{ from: `/books/${bookId}` }}>Log in</Link> to write a review.</p>
      )}
    </section>
  );
}

export default function BookDetail() {
  const { id } = useParams();
  const book = useApi(() => api(`/books/${id}`), [id]);
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (book.loading && !book.data) return <Loading />;
  if (book.error) return <ErrorBox error={book.error} onRetry={book.reload} />;
  const b = book.data;

  return (
    <>
      <p><Link to="/">&larr; Back to books</Link></p>
      <article className="detail">
        <BookCover book={b} size="lg" />
        <div>
          <h1>{b.title}</h1>
          <p className="muted">by {b.authors.map((a) => a.name).join(', ')} &middot; {b.category_name}</p>
          <p className="muted">
            {b.review_count > 0 ? `${b.avg_rating} / 5 from ${b.review_count} ${b.review_count === 1 ? 'review' : 'reviews'}` : 'No ratings yet'} &middot; ISBN {b.isbn}
          </p>
          <p>{b.description}</p>
          <p className="price-lg">{money(b.price)}</p>
          {b.stock > 0 ? (
            <div className="row">
              <div className="field field-sm">
                <label htmlFor="qty">Quantity</label>
                <input id="qty" type="number" min="1" max={Math.min(b.stock, 20)} value={qty}
                  onChange={(e) => setQty(Math.max(1, Math.min(Number(e.target.value) || 1, b.stock, 20)))} />
              </div>
              <button type="button" className="btn btn-primary" onClick={() => { add(b, qty); setAdded(true); }}>Add to cart</button>
            </div>
          ) : <p className="out">Out of stock</p>}
          <p role="status" className="muted">{added ? <>Added to your cart. <Link to="/cart">View cart</Link></> : ''}</p>
        </div>
      </article>
      <Reviews bookId={id} onChanged={book.reload} />
    </>
  );
}
