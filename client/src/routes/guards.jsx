import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import Skeleton from '../components/Skeleton.jsx';
import EmptyState from '../components/EmptyState.jsx';

// IMPORTANT: these guards only improve the user experience (redirect, friendly message).
// They are NOT security. The server checks login and role on every request, so someone
// who bypasses these in dev tools still gets 401/403 and no data.
export function ProtectedRoute({ children }) {
  const { user, status } = useAuthStore();
  const location = useLocation();
  if (status === 'loading') return <Skeleton className="h-40 w-full" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export function AdminRoute({ children }) {
  const { user, status } = useAuthStore();
  if (status === 'loading') return <Skeleton className="h-40 w-full" />;
  if (!user) return <Navigate to="/login" replace state={{ from: '/admin' }} />;
  if (user.role !== 'admin') {
    return <EmptyState icon="🔒" title="Admins only" hint="Your account does not have access to this page." />;
  }
  return children;
}
