import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { dateTime, money, useApi } from '../hooks';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import { Empty, ErrorBox, Loading } from '../components/State';

export default function Orders() {
  const [page, setPage] = useState(1);
  const orders = useApi(() => api('/orders', { params: { page, limit: 10 } }), [page]);

  return (
    <>
      <h1>My orders</h1>
      {orders.loading && !orders.data && <Loading />}
      {orders.error && <ErrorBox error={orders.error} onRetry={orders.reload} />}
      {orders.data && (orders.data.data.length === 0 ? <Empty>You have not placed any orders yet. <Link to="/">Browse books</Link></Empty> : (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Order</th><th scope="col">Placed</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {orders.data.data.map((o) => (
                  <tr key={o.id}>
                    <td><Link to={`/orders/${o.id}`}>#{o.id}</Link></td>
                    <td>{dateTime(o.created_at)}</td>
                    <td>{o.item_count}</td>
                    <td>{money(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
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
