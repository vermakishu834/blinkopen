import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';

export default function NotFound() {
  return (
    <EmptyState
      icon="🧭"
      title="Page not found"
      hint="That page does not exist."
      action={<Link to="/" className="rounded-xl bg-brand-600 px-5 py-3 font-semibold text-white">Go home</Link>}
    />
  );
}
