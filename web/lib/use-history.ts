import { useCallback, useState } from 'react';

interface Steps<Value> {
  past: readonly Value[];
  now: Value;
  future: readonly Value[];
}

/** More would keep a lot of old drawings in memory. */
const maxSteps = 100;

/** A value with undo and redo. */
export function useHistory<Value>(initial: Value) {
  const [{ past, now, future }, setSteps] = useState<Steps<Value>>({
    past: [],
    now: initial,
    future: [],
  });
  return {
    value: now,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    /** A new step, which can be undone. */
    add: useCallback(
      (value: Value) =>
        setSteps((steps) => ({
          past: [...steps.past, steps.now].slice(-maxSteps),
          now: value,
          future: [],
        })),
      [],
    ),
    /** Changes the value without a step. */
    replace: useCallback((value: Value) => setSteps((steps) => ({ ...steps, now: value })), []),
    undo: useCallback(
      () =>
        setSteps((steps) => {
          const before = steps.past.at(-1);
          return steps.past.length === 0
            ? steps
            : {
                past: steps.past.slice(0, -1),
                now: before as Value,
                future: [steps.now, ...steps.future],
              };
        }),
      [],
    ),
    redo: useCallback(
      () =>
        setSteps((steps) =>
          steps.future.length === 0
            ? steps
            : {
                past: [...steps.past, steps.now],
                now: steps.future[0],
                future: steps.future.slice(1),
              },
        ),
      [],
    ),
    reset: useCallback((value: Value) => setSteps({ past: [], now: value, future: [] }), []),
  };
}
