type Post = () => Promise<unknown>;
type WithLock = (fn: () => Promise<void>) => Promise<void>;

const statusOf = (err: unknown) => (err as { response?: { status?: number } } | null)?.response?.status;

/**
 * One silent refresh at a time. Concurrent callers in a tab share the same promise, `withLock`
 * (Web Locks) serialises refreshes across tabs, and a 409 means another tab rotated the token
 * moments ago: the shared cookie already holds the new one, so retry once.
 */
export function createRefresher({ post, withLock }: { post: Post; withLock?: WithLock }): () => Promise<void> {
  let inFlight: Promise<void> | null = null;

  const attempt = async (): Promise<void> => {
    try {
      await post();
    } catch (err) {
      if (statusOf(err) !== 409) throw err;
      await post();
    }
  };

  return () =>
    (inFlight ??= (withLock ? withLock(attempt) : attempt()).finally(() => {
      inFlight = null;
    }));
}
