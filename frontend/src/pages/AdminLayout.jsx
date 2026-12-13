import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

export default function AdminLayout() {
  const { user } = useAuth();
  return (
    <>
      <h1>Administration</h1>
      <nav className="subnav" aria-label="Admin">
        <NavLink to="/admin" end>Dashboard</NavLink>
        <NavLink to="/admin/orders">Orders</NavLink>
        <NavLink to="/admin/books">Books</NavLink>
        {user.role === 'admin' && <NavLink to="/admin/users">Users</NavLink>}
      </nav>
      <Outlet />
    </>
  );
}
