import { useCallback, useEffect, useState } from 'react';
import { checkBackendHealth } from '../services/api';
import type { ApiHealthResponse } from '../types/common';

export function useBackendStatus() {
  const [status, setStatus] = useState<'loading' | 'online' | 'error'>('loading');
  const [data, setData] = useState<ApiHealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const res = await checkBackendHealth();
      setData(res);
      setStatus(res.success ? 'online' : 'error');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach PHP backend');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, data, error, refresh };
}
