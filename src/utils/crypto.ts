const encoder = new TextEncoder();

function subtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) throw new Error('WebCrypto unavailable in this environment');
  return c.subtle;
}

/** Hash a PIN as `sha256(salt:pin)` — the plaintext PIN is never persisted. */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = encoder.encode(`${salt}:${pin}`);
  const digest = await subtle().digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPin(pin: string, salt: string, expectedHash: string): Promise<boolean> {
  const hash = await hashPin(pin, salt);
  return hash === expectedHash;
}

export function isValidPinFormat(pin: string): boolean {
  return /^[0-9]{4}$/.test(pin);
}
