import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';

/** Route guard: requires login and, optionally, one of the given roles. (The API enforces the same rules.) */
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="state" role="status">Loading...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return <p className="state state-error" role="alert">You do not have access to this page.</p>;
  }
  return children;
}
