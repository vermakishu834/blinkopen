import EmptyState from '../components/EmptyState.jsx';

// Temporary page for routes we build in later steps.
export default function Placeholder({ title, step }) {
  return <EmptyState icon="🚧" title={title} hint={`Coming in step ${step}.`} />;
}
