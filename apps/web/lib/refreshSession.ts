type Post = () => Promise<unknown>;
type WithLock = (fn: () => Promise<void>) => Promise<void>;

/**
 * One silent refresh at a time. Concurrent callers in a tab share the same promise, and `withLock`
 * (Web Locks) serialises refreshes across tabs.
 */
export function createRefresher({ post, withLock }: { post: Post; withLock?: WithLock }): () => Promise<void> {
  let inFlight: Promise<void> | null = null;

  const attempt = async (): Promise<void> => {
    await post();
  };

  return () =>
    (inFlight ??= (withLock ? withLock(attempt) : attempt()).finally(() => {
      inFlight = null;
    }));
}
