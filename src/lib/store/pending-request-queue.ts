/**
 * Resolver bookkeeping shared by the approval and question stores.
 *
 * Each pending tool call parks a promise here until the user answers, the
 * stream aborts, or the session is cleared. Abort listeners are detached on
 * every settle path so a cancelled request cannot resolve twice.
 */
export class PendingRequestQueue<Result> {
  private resolvers = new Map<string, (value: Result) => void>();
  private detachAbort = new Map<string, () => void>();

  /** Park a promise until `settle` or `cancel` is called for `id`. */
  wait(
    id: string,
    {
      abortSignal,
      onAbort,
      abortValue,
    }: { abortSignal?: AbortSignal; onAbort: () => void; abortValue: Result },
  ): Promise<Result> {
    return new Promise<Result>((resolve) => {
      const settle = (value: Result) => {
        this.detachAbort.get(id)?.();
        this.detachAbort.delete(id);
        this.resolvers.delete(id);
        resolve(value);
      };

      this.resolvers.set(id, settle);

      if (!abortSignal) return;

      const handler = () => {
        onAbort();
        settle(abortValue);
      };
      abortSignal.addEventListener("abort", handler, { once: true });
      this.detachAbort.set(id, () =>
        abortSignal.removeEventListener("abort", handler),
      );
    });
  }

  /** Resolve a parked request. Returns false when nothing is waiting. */
  settle(id: string, value: Result): boolean {
    const resolver = this.resolvers.get(id);
    if (!resolver) return false;
    resolver(value);
    return true;
  }

  /** Drop a parked request without the user answering it. */
  cancel(id: string, value: Result): void {
    this.detachAbort.get(id)?.();
    this.detachAbort.delete(id);
    const resolver = this.resolvers.get(id);
    this.resolvers.delete(id);
    resolver?.(value);
  }
}
