import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client.js';
import { isObjectId } from '../utils/ids.js';
import { isFinished } from '../utils/orderUi.js';

// Loads one order and re-checks it every 5 seconds until it is delivered/cancelled.
// `fetchedAt` lets the countdown tick locally between polls.
export function useOrder(id, pollMs = 5000) {
  const [state, setState] = useState({ status: 'loading', order: null, fetchedAt: 0, error: null });

  const load = useCallback(async () => {
    // The id comes from the address bar: only a real 24-hex id may reach the API path.
    if (!isObjectId(id)) {
      setState({ status: 'error', order: null, fetchedAt: 0, error: new ApiError(404, 'Order not found') });
      return;
    }
    try {
      const { order } = await api.get(`/orders/${id}`);
      setState({ status: 'ready', order, fetchedAt: Date.now(), error: null });
    } catch (error) {
      // A failed background refresh keeps showing the last good data.
      setState((s) => (s.order ? s : { status: 'error', order: null, fetchedAt: 0, error }));
    }
  }, [id]);

  useEffect(() => {
    setState({ status: 'loading', order: null, fetchedAt: 0, error: null });
    load();
  }, [load]);

  const finished = state.order ? isFinished(state.order.status) : false;
  useEffect(() => {
    if (!pollMs || finished || state.status !== 'ready') return undefined;
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [load, pollMs, finished, state.status]);

  return state;
}
