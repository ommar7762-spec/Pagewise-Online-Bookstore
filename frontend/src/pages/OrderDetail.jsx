import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { dateTime, money, useApi } from '../hooks';
import StatusBadge from '../components/StatusBadge';
import { ErrorBox, Loading } from '../components/State';

export default function OrderDetail() {
  const { id } = useParams();
  const order = useApi(() => api(`/orders/${id}`), [id]);
  if (order.loading && !order.data) return <Loading />;
  if (order.error) return <ErrorBox error={order.error} onRetry={order.reload} />;
  const o = order.data;

  return (
    <>
      <p><Link to="/orders">&larr; All orders</Link></p>
      <h1>Order #{o.id}</h1>
      <p><StatusBadge status={o.status} /> <span className="muted">placed {dateTime(o.created_at)}</span></p>
      <p><strong>Ships to:</strong> {o.shipping_address}</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Book</th><th scope="col">Price</th><th scope="col">Qty</th><th scope="col">Subtotal</th></tr></thead>
          <tbody>
            {o.items.map((i) => (
              <tr key={i.book_id}><td><Link to={`/books/${i.book_id}`}>{i.title}</Link></td><td>{money(i.unit_price)}</td><td>{i.quantity}</td><td>{money(i.unit_price * i.quantity)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="total">Total: <strong>{money(o.total)}</strong></p>
    </>
  );
}
