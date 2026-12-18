// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { hashPin, isValidPinFormat, randomSalt, verifyPin } from './crypto';

describe('pin hashing', () => {
  it('hashes deterministically with the same salt', async () => {
    const salt = randomSalt();
    const h1 = await hashPin('1234', salt);
    const h2 = await hashPin('1234', salt);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('produces different hashes for different salts', async () => {
    const h1 = await hashPin('1234', randomSalt());
    const h2 = await hashPin('1234', randomSalt());
    expect(h1).not.toBe(h2);
  });

  it('verifies the correct pin and rejects a wrong one', async () => {
    const salt = randomSalt();
    const hash = await hashPin('9876', salt);
    expect(await verifyPin('9876', salt, hash)).toBe(true);
    expect(await verifyPin('1111', salt, hash)).toBe(false);
  });

  it('validates pin format', () => {
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('12')).toBe(false);
    expect(isValidPinFormat('abcd')).toBe(false);
    expect(isValidPinFormat('12345')).toBe(false);
  });
});

describe('hashPin fallback (regression: profile creation failed without crypto.subtle)', () => {
  const originalCrypto = globalThis.crypto;

  afterEach(() => {
    // Restore the real crypto object no matter what a test replaced.
    Object.defineProperty(globalThis, 'crypto', {
      value: originalCrypto,
      writable: true,
      configurable: true,
    });
  });

  it('produces the same digest as WebCrypto when crypto.subtle is missing', async () => {
    const salt = 'fixed-test-salt';
    const pin = '2468';

    // Reference digest from the environment's real WebCrypto.
    const reference = await hashPin(pin, salt);

    // Simulate an insecure context / in-app browser without crypto.subtle.
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    const fallback = await hashPin(pin, salt);
    expect(fallback).toBe(reference);
    expect(fallback).toMatch(/^[0-9a-f]{64}$/);
  });

  it('still verifies pins end-to-end in the fallback mode', async () => {
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      writable: true,
      configurable: true,
    });
    const salt = randomSalt();
    const hash = await hashPin('1357', salt);
    expect(await verifyPin('1357', salt, hash)).toBe(true);
    expect(await verifyPin('0000', salt, hash)).toBe(false);
  });

  it('randomSalt falls back to a hex string without crypto.getRandomValues', () => {
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      writable: true,
      configurable: true,
    });
    const salt = randomSalt();
    expect(salt).toMatch(/^[0-9a-f]{32}$/);
  });
});
