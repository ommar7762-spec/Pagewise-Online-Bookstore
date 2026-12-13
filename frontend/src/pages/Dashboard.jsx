import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { money, useApi } from '../hooks';
import { ErrorBox, Loading } from '../components/State';

export default function Dashboard() {
  const stats = useApi(() => api('/admin/stats'), []);
  if (stats.loading && !stats.data) return <Loading label="Loading dashboard..." />;
  if (stats.error) return <ErrorBox error={stats.error} onRetry={stats.reload} />;
  const { totals, ordersByStatus, revenueByDay, topBooks } = stats.data;

  return (
    <>
      <ul className="stats">
        <li><span className="stat-value">{money(totals.revenue)}</span><span className="muted">Revenue (excl. cancelled)</span></li>
        <li><span className="stat-value">{totals.orders}</span><span className="muted">Orders</span></li>
        <li><span className="stat-value">{totals.books}</span><span className="muted">Books</span></li>
        <li><span className="stat-value">{totals.users}</span><span className="muted">Users</span></li>
      </ul>

      <section aria-labelledby="rev-h" className="panel">
        <h2 id="rev-h">Revenue, last 30 days</h2>
        <div role="img" aria-label="Line chart of daily revenue for the last 30 days">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={revenueByDay} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5dae1" />
              <XAxis dataKey="day" tickFormatter={(d) => d.slice(5)} interval={4} stroke="#5b6575" />
              <YAxis stroke="#5b6575" width={48} />
              <Tooltip formatter={(v) => money(v)} />
              <Line type="monotone" dataKey="revenue" stroke="#0f6b6b" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="two-col">
        <section aria-labelledby="st-h" className="panel">
          <h2 id="st-h">Orders by status</h2>
          <div role="img" aria-label="Bar chart of order counts by status">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={ordersByStatus} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#d5dae1" />
                <XAxis dataKey="status" stroke="#5b6575" />
                <YAxis allowDecimals={false} stroke="#5b6575" width={32} />
                <Tooltip />
                <Bar dataKey="count" fill="#14213d" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section aria-labelledby="top-h" className="panel">
          <h2 id="top-h">Best sellers</h2>
          {topBooks.length === 0 ? <p className="muted">No sales yet.</p> : (
            <ol className="plain">{topBooks.map((b) => <li key={b.id}><span>{b.title}</span><strong>{b.sold} sold</strong></li>)}</ol>
          )}
        </section>
      </div>
    </>
  );
}
