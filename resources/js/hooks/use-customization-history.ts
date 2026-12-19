import { useCallback, useRef, useState } from 'react';

interface HistoryState<T> {
    past: T[];
    present: T;
    future: T[];
}

const MAX_HISTORY_STEPS = 40;
const COALESCE_WINDOW_MS = 450;

export function useCustomizationHistory<T>(initialState: T | (() => T)) {
    const [history, setHistory] = useState<HistoryState<T>>(() => ({
        past: [],
        present: typeof initialState === 'function' ? (initialState as () => T)() : initialState,
        future: [],
    }));

    const lastMergeRef = useRef<{ key: string; timestamp: number } | null>(null);

    const applyUpdate = useCallback((updater: (prev: T) => T, mergeKey?: string) => {
        const now = Date.now();
        const lastMerge = lastMergeRef.current;
        const shouldCoalesce =
            Boolean(mergeKey) && lastMerge !== null && lastMerge.key === mergeKey && now - lastMerge.timestamp < COALESCE_WINDOW_MS;

        if (mergeKey) {
            lastMergeRef.current = { key: mergeKey, timestamp: now };
        } else {
            lastMergeRef.current = null;
        }

        setHistory((curr) => {
            const next = updater(curr.present);
            if (Object.is(next, curr.present)) {
                return curr;
            }

            if (shouldCoalesce) {
                return {
                    past: curr.past,
                    present: next,
                    future: [],
                };
            }

            const nextPast = [...curr.past, curr.present].slice(-MAX_HISTORY_STEPS);

            return {
                past: nextPast,
                present: next,
                future: [],
            };
        });
    }, []);

    const undo = useCallback(() => {
        lastMergeRef.current = null;
        setHistory((curr) => {
            if (curr.past.length === 0) {
                return curr;
            }
            const previous = curr.past[curr.past.length - 1];
            const remainingPast = curr.past.slice(0, -1);

            return {
                past: remainingPast,
                present: previous,
                future: [curr.present, ...curr.future],
            };
        });
    }, []);

    const redo = useCallback(() => {
        lastMergeRef.current = null;
        setHistory((curr) => {
            if (curr.future.length === 0) {
                return curr;
            }
            const [next, ...remainingFuture] = curr.future;

            return {
                past: [...curr.past, curr.present].slice(-MAX_HISTORY_STEPS),
                present: next,
                future: remainingFuture,
            };
        });
    }, []);

    const replacePresentWithoutHistory = useCallback((updater: (prev: T) => T) => {
        setHistory((curr) => {
            const next = updater(curr.present);
            if (Object.is(next, curr.present)) {
                return curr;
            }
            return {
                ...curr,
                present: next,
            };
        });
    }, []);

    const resetHistory = useCallback((nextState: T) => {
        lastMergeRef.current = null;
        setHistory({
            past: [],
            present: nextState,
            future: [],
        });
    }, []);

    return {
        state: history.present,
        canUndo: history.past.length > 0,
        canRedo: history.future.length > 0,
        applyUpdate,
        replacePresentWithoutHistory,
        resetHistory,
        undo,
        redo,
    };
}
