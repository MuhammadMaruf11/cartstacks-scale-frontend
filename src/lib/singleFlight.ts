export interface SingleFlightGate {
  readonly busy: boolean;
  run<T>(operation: () => Promise<T>): Promise<T>;
}

/** Coalesces overlapping calls for the same UI action and releases after success or failure. */
export function createSingleFlightGate(): SingleFlightGate {
  let current: Promise<unknown> | null = null;
  return {
    get busy() {
      return current !== null;
    },
    run<T>(operation: () => Promise<T>): Promise<T> {
      if (current) return current as Promise<T>;
      const request = Promise.resolve().then(operation);
      current = request;
      const clear = () => {
        if (current === request) current = null;
      };
      void request.then(clear, clear);
      return request;
    },
  };
}
