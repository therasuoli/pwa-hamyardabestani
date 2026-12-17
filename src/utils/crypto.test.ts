// @vitest-environment node
import { describe, expect, it } from 'vitest';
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
