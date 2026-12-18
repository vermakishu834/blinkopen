import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { ProtectedRoute, AdminRoute } from './routes/guards.jsx';
import Home from './pages/Home.jsx';
import Placeholder from './pages/Placeholder.jsx';
import CategoryPage from './pages/CategoryPage.jsx';
import SearchPage from './pages/SearchPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import NotFound from './pages/NotFound.jsx';
import { useAuthStore } from './store/authStore.js';
import { useCartStore } from './store/cartStore.js';

export default function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]); // "who am I?" on every page load

  // Load the server cart when someone logs in; wipe it from memory when they log out.
  const userId = useAuthStore((s) => s.user?._id);
  useEffect(() => {
    const cart = useCartStore.getState();
    if (userId) cart.fetchCart(); else cart.reset();
  }, [userId]);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="c/:slug" element={<CategoryPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="signup" element={<AuthPage mode="signup" />} />
        <Route path="checkout" element={<ProtectedRoute><Placeholder title="Checkout" step={11} /></ProtectedRoute>} />
        <Route path="orders" element={<ProtectedRoute><Placeholder title="My orders" step={11} /></ProtectedRoute>} />
        <Route path="orders/:id" element={<ProtectedRoute><Placeholder title="Order tracking" step={11} /></ProtectedRoute>} />
        <Route path="admin/*" element={<AdminRoute><Placeholder title="Admin panel" step={12} /></AdminRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
