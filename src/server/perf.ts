/** Opt-in durations only. Keep names fixed and omit user data and query parameters. */
export async function measureServer<T>(name: string, load: () => PromiseLike<T>): Promise<T> {
  if (process.env.PERF_LOG !== "1") return load();
  const startedAt = performance.now();
  try {
    return await load();
  } finally {
    console.log(`[perf] ${name}=${Math.round(performance.now() - startedAt)}ms`);
  }
}
