import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { dateTime, money, useApi } from '../hooks';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import { Empty, ErrorBox, Loading } from '../components/State';

const NEXT = { pending: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };

export default function AdminOrders() {
  const [filters, setFilters] = useState({ q: '', status: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');
  const orders = useApi(() => api('/orders', { params: { ...filters, page, limit: 10 } }), [JSON.stringify(filters), page]);

  const change = (key) => (e) => { setFilters({ ...filters, [key]: e.target.value }); setPage(1); };
  const setStatus = async (id, status) => {
    setActionError('');
    try { await api(`/orders/${id}/status`, { method: 'PATCH', body: { status } }); orders.reload(); } catch (err) { setActionError(err.message); }
  };

  return (
    <>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field"><label htmlFor="oq">Customer or order #</label><input id="oq" type="search" value={filters.q} onChange={change('q')} /></div>
        <div className="field">
          <label htmlFor="os">Status</label>
          <select id="os" value={filters.status} onChange={change('status')}>
            <option value="">All statuses</option>
            {Object.keys(NEXT).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="of">From</label><input id="of" type="date" value={filters.from} onChange={change('from')} /></div>
        <div className="field"><label htmlFor="ot">To</label><input id="ot" type="date" value={filters.to} onChange={change('to')} /></div>
      </form>
      {actionError && <p className="error" role="alert">{actionError}</p>}
      {orders.loading && !orders.data && <Loading />}
      {orders.error && <ErrorBox error={orders.error} onRetry={orders.reload} />}
      {orders.data && (orders.data.data.length === 0 ? <Empty>No orders match these filters.</Empty> : (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Placed</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Move to</th></tr></thead>
              <tbody>
                {orders.data.data.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/orders/${o.id}`}>#{o.id}</Link></td>
                    <td>{o.customer_name}<br /><span className="muted">{o.customer_email}</span></td>
                    <td>{dateTime(o.created_at)}</td>
                    <td>{o.item_count}</td>
                    <td>{money(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>
                      {NEXT[o.status].length === 0 ? <span className="muted">Final</span> : (
                        <>
                          <label className="sr-only" htmlFor={`st-${o.id}`}>New status for order {o.id}</label>
                          <select id={`st-${o.id}`} value="" onChange={(e) => e.target.value && setStatus(o.id, e.target.value)}>
                            <option value="">Select...</option>
                            {NEXT[o.status].map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={orders.data.meta.totalPages} onChange={setPage} />
        </>
      ))}
    </>
  );
}
