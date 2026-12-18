// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TimeoutError, friendlyStorageError, withTimeout } from './async';

describe('withTimeout', () => {
  it('resolves with the underlying value when fast enough', async () => {
    const value = await withTimeout(Promise.resolve('ok'), 1000, 'label');
    expect(value).toBe('ok');
  });

  it('forwards the underlying rejection', async () => {
    await expect(
      withTimeout(Promise.reject(new Error('boom')), 1000, 'label'),
    ).rejects.toThrow('boom');
  });

  it('rejects with TimeoutError when the promise hangs', async () => {
    await expect(
      withTimeout(new Promise<string>(() => {}), 5, 'عملیات معلق'),
    ).rejects.toThrow(TimeoutError);
  });

  it('does not reject before the timeout elapses', async () => {
    const slow = new Promise<string>((resolve) => setTimeout(() => resolve('late'), 10));
    const value = await withTimeout(slow, 100, 'label');
    expect(value).toBe('late');
  });
});

describe('friendlyStorageError — Persian messages for children/parents', () => {
  it('explains a timeout with an actionable message', () => {
    const err = new TimeoutError('ساخت پروفایل بیش از حد طول کشید');
    const msg = friendlyStorageError(err);
    expect(msg).toContain('طول کشید');
    expect(msg).toContain('دوباره');
  });

  it('explains a full storage quota', () => {
    const err = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    expect(friendlyStorageError(err)).toContain('حافظهٔ مرورگر');
  });

  it('explains a blocked/private-mode browser', () => {
    const err = Object.assign(new Error('denied'), { name: 'SecurityError' });
    expect(friendlyStorageError(err)).toContain('ناشناس');
  });

  it('gives a gentle generic message for unknown failures', () => {
    expect(friendlyStorageError(new Error('???'))).toContain('ناموفق بود');
  });
});
