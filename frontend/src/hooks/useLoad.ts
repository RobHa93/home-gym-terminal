import { useCallback, useEffect, useState } from 'react';

/** Lädt Daten beim Einblenden und auf Wunsch erneut. `key` bestimmt, wann neu geladen wird. */
export const useLoad = <T>(load: () => Promise<T>, key = '') => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    load().then(
      (result) => {
        if (!isCurrent) return;
        setData(result);
        setError(null);
      },
      (reason: Error) => isCurrent && setError(reason.message)
    );
    return () => {
      isCurrent = false;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  return { data, error, reload };
};
