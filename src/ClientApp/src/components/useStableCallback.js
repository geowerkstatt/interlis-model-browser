import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * A function that keeps its identity across renders and always calls the latest `callback`. A component that skips
 * rendering while its props stay the same (memo) can take it as a prop without rendering again each time the
 * callback's closure changes. Call it from event handlers only, never while rendering: it sees the latest callback
 * once that render is committed.
 */
export function useStableCallback(callback) {
  const latest = useRef(callback);
  useLayoutEffect(() => {
    latest.current = callback;
  });
  return useCallback((...args) => latest.current(...args), []);
}
