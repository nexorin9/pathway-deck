/**
 * API 重试工具 — 指数退避重试
 *
 * 用于网络故障场景的自动重试，基于 HTTP 状态码判断：
 * - 5xx 服务端错误可重试
 * - 4xx 客户端错误不重试
 * - 网络错误（fetch 抛异常）可重试
 */

export interface RetryOptions {
  /** 最大重试次数（默认 3） */
  maxRetries?: number;
  /** 基础延迟 ms（默认 1000） */
  baseDelay?: number;
  /** 最大延迟 ms（默认 8000） */
  maxDelay?: number;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 8000,
};

/** 判断 HTTP 状态码是否可重试 */
function isRetryableStatus(status: number): boolean {
  return status >= 500 || status === 429;
}

/** 计算第 n 次重试的延迟（带 jitter） */
function getDelay(attempt: number, baseDelay: number, maxDelay: number): number {
  const exponential = Math.min(baseDelay * 2 ** attempt, maxDelay);
  const jitter = Math.random() * 0.3 * exponential;
  return exponential + jitter;
}

/**
 * 包装异步函数，失败时按指数退避重试。
 * 仅对网络错误和 5xx/429 响应重试。
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions
): Promise<T> {
  const { maxRetries, baseDelay, maxDelay } = { ...DEFAULT_OPTIONS, ...options };

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      // 如果是最后一次尝试，不再重试
      if (attempt >= maxRetries) break;

      // 检查是否可重试
      const status = (err as { status?: number }).status;
      if (status !== undefined && !isRetryableStatus(status)) {
        // 4xx 等不可重试错误，直接抛出
        throw err;
      }

      // 等待后重试
      const delay = getDelay(attempt, baseDelay, maxDelay);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('重试失败');
}
