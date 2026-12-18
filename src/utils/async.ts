/** Thrown when a wrapped promise does not settle within the timeout. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

/**
 * Reject with a TimeoutError if `promise` does not settle within `ms`.
 *
 * Needed because IndexedDB operations can hang forever when another tab holds
 * an old database version open ("blocked" upgrade) — without this, profile
 * creation would freeze on «در حال ساخت…» with no feedback.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new TimeoutError(label));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
}

/**
 * Map low-level storage errors to short, actionable Persian messages for
 * children/parents. Keeps technical details in the console for debugging.
 */
export function friendlyStorageError(err: unknown): string {
  // Log for diagnosis without leaking anything sensitive.
  console.warn('[hamyar] storage error:', err);

  if (err instanceof TimeoutError) {
    return 'عملیات بیش از حد طول کشید. لطفاً صفحه را کامل ببند و دوباره باز کن؛ اگر دیگر تب برنامه باز است، آن را ببند و دوباره امتحان کن.';
  }
  const name = (err as { name?: string } | null)?.name ?? '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return 'حافظهٔ مرورگر پر شده است. چند عکس یا فایل از مرورگر پاک کن و دوباره تلاش کن.';
  }
  if (name === 'VersionError' || name === 'UpgradeError') {
    return 'نسخهٔ داده‌های برنامه قدیمی است. صفحه را ببند و دوباره باز کن تا به‌روزرسانی شود.';
  }
  if (name === 'InvalidStateError' || name === 'SecurityError' || name === 'NotFoundError') {
    return 'مرورگر اجازهٔ ذخیره‌سازی نمی‌دهد. اگر از حالت ناشناس یا مرورگر خصوصی استفاده می‌کنی، برنامه را در حالت عادی باز کن.';
  }
  return 'ساخت پروفایل ناموفق بود. لطفاً دوباره تلاش کن.';
}
