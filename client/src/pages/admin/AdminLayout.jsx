import { NavLink, Outlet } from 'react-router-dom';

const tab = ({ isActive }) =>
  `rounded-lg px-4 py-2 text-sm font-semibold ${isActive ? 'bg-brand-600 text-white' : 'bg-white text-slate-700 shadow-sm hover:bg-brand-50'}`;

// Only reachable through <AdminRoute> (UX). Every API call below is checked again on the server.
export default function AdminLayout() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold">Admin panel</h1>
      <nav className="mt-3 flex gap-2" aria-label="Admin sections">
        <NavLink to="/admin/products" className={tab}>Products</NavLink>
        <NavLink to="/admin/orders" className={tab}>Orders</NavLink>
        <NavLink to="/admin/users" className={tab}>Users</NavLink>
      </nav>
      <div className="mt-5"><Outlet /></div>
    </div>
  );
}
