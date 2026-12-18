import { Outlet } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import ToastContainer from './ToastContainer.jsx';
import LocationModal from './LocationModal.jsx';
import CartDrawer from './CartDrawer.jsx';
import CartBar from './CartBar.jsx';

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4">
        <Outlet />
      </main>
      <Footer />
      <LocationModal />
      <CartDrawer />
      <CartBar />
      <ToastContainer />
    </div>
  );
}
