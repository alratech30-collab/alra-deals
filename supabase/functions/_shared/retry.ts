// Retry with exponential backoff and a per-attempt timeout.

export interface RetryOptions {
  retries?: number
  baseDelayMs?: number
  timeoutMs?: number
  onAttemptError?: (err: unknown, attempt: number) => void
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Operation timed out after ${ms}ms`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const retries = opts.retries ?? 3
  const baseDelayMs = opts.baseDelayMs ?? 500
  const timeoutMs = opts.timeoutMs ?? 20_000
  let lastErr: unknown

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await withTimeout(fn(), timeoutMs)
    } catch (err) {
      lastErr = err
      opts.onAttemptError?.(err, attempt)
      if (attempt === retries) break
      const delay = baseDelayMs * 2 ** attempt + Math.floor(Math.random() * 100)
      await new Promise((r) => setTimeout(r, delay))
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}
