import { useCallback, useRef, useState } from 'react';
import { readableError } from '../api/client';

export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const run = useCallback(async (task: () => Promise<void>) => {
    if (lock.current) {
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (e) {
      setError(readableError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, notice, setNotice, run };
}

export type Task = ReturnType<typeof useTask>;
