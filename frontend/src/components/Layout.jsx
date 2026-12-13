import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useCart } from '../cart';
import Notifications from './Notifications';

export default function Layout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const isStaff = user && (user.role === 'staff' || user.role === 'admin');

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <Link to="/" className="brand">Pagewise</Link>
        <nav aria-label="Main">
          <NavLink to="/" end>Books</NavLink>
          <NavLink to="/cart">Cart{count > 0 && <span className="count" aria-label={`${count} items`}>{count}</span>}</NavLink>
          {user && <NavLink to="/orders">My orders</NavLink>}
          {isStaff && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <div className="header-actions">
          <Notifications />
          {user ? (
            <>
              <span className="muted">{user.name}</span>
              <button type="button" className="btn btn-ghost" onClick={async () => { await logout(); navigate('/'); }}>Log out</button>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost" to="/login">Log in</Link>
              <Link className="btn btn-primary" to="/register">Sign up</Link>
            </>
          )}
        </div>
      </header>
      <main id="main" className="container"><Outlet /></main>
      <footer className="site-footer">Pagewise - Web Programming Capstone Project</footer>
    </>
  );
}
