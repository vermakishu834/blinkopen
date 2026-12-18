import { useEffect, useState } from 'react';
import { formatCountdown } from '../utils/orderUi.js';

// The SERVER says "N seconds left" at the moment it answered; we only count down from there.
// (Using the phone's own clock vs. the ETA would be wrong if the phone's clock is off.)
export default function Countdown({ secondsRemaining, fetchedAt }) {
  const left = () => Math.max(0, secondsRemaining - Math.floor((Date.now() - fetchedAt) / 1000));
  const [value, setValue] = useState(left);
  useEffect(() => {
    setValue(left());
    const t = setInterval(() => setValue(left()), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRemaining, fetchedAt]);
  return (
    <div role="timer" aria-label="Time until delivery" className="text-5xl font-extrabold tabular-nums text-brand-700">
      {formatCountdown(value)}
    </div>
  );
}
