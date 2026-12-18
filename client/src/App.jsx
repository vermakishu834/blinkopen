import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { ProtectedRoute, AdminRoute } from './routes/guards.jsx';
import Home from './pages/Home.jsx';
import Placeholder from './pages/Placeholder.jsx';
import NotFound from './pages/NotFound.jsx';
import { useAuthStore } from './store/authStore.js';

export default function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]); // "who am I?" on every page load

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="c/:slug" element={<Placeholder title="Category" step={10} />} />
        <Route path="search" element={<Placeholder title="Search" step={10} />} />
        <Route path="login" element={<Placeholder title="Login" step={11} />} />
        <Route path="signup" element={<Placeholder title="Sign up" step={11} />} />
        <Route path="checkout" element={<ProtectedRoute><Placeholder title="Checkout" step={11} /></ProtectedRoute>} />
        <Route path="orders" element={<ProtectedRoute><Placeholder title="My orders" step={11} /></ProtectedRoute>} />
        <Route path="orders/:id" element={<ProtectedRoute><Placeholder title="Order tracking" step={11} /></ProtectedRoute>} />
        <Route path="admin/*" element={<AdminRoute><Placeholder title="Admin panel" step={12} /></AdminRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
