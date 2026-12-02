import { useCallback, useEffect, useState } from "react";

/** Loads data once on mount. Returns { data, loading, error, reload, setData }. */
export default function useApi(fn) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    return fn()
      .then((data) => setState({ data, loading: false, error: "" }))
      .catch((e) => setState({ data: null, loading: false, error: e.message }));
  }, [fn]);

  useEffect(() => {
    load();
  }, [load]);

  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload: load, setData };
}
