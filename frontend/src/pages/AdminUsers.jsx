import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { dateTime, useApi } from '../hooks';
import Pagination from '../components/Pagination';
import { Empty, ErrorBox, Loading } from '../components/State';

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');
  const users = useApi(() => api('/users', { params: { q, role, page, limit: 10 } }), [q, role, page]);

  const changeRole = async (id, newRole) => {
    setActionError('');
    try { await api(`/users/${id}/role`, { method: 'PATCH', body: { role: newRole } }); users.reload(); } catch (err) { setActionError(err.message); }
  };

  return (
    <>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field"><label htmlFor="uq">Name or email</label><input id="uq" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="field">
          <label htmlFor="ur">Role</label>
          <select id="ur" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option><option value="admin">admin</option><option value="staff">staff</option><option value="customer">customer</option>
          </select>
        </div>
      </form>
      {actionError && <p className="error" role="alert">{actionError}</p>}
      {users.loading && !users.data && <Loading />}
      {users.error && <ErrorBox error={users.error} onRetry={users.reload} />}
      {users.data && (users.data.data.length === 0 ? <Empty>No users match these filters.</Empty> : (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Joined</th><th scope="col">Role</th></tr></thead>
              <tbody>
                {users.data.data.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td><td>{u.email}</td><td>{dateTime(u.created_at)}</td>
                    <td>
                      <label className="sr-only" htmlFor={`role-${u.id}`}>Role for {u.name}</label>
                      <select id={`role-${u.id}`} value={u.role} disabled={u.id === me.id} onChange={(e) => changeRole(u.id, e.target.value)}>
                        <option value="admin">admin</option><option value="staff">staff</option><option value="customer">customer</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={users.data.meta.totalPages} onChange={setPage} />
        </>
      ))}
    </>
  );
}
