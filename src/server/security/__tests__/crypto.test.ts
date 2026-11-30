import { describe, expect, it } from 'vitest';
import {
  generateSecureToken,
  hashPasscode,
  hashToken,
  verifyPasscode,
} from '../crypto';

describe('Security Crypto Helpers', () => {
  it('generates URL-safe 256-bit tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(42);
    expect(hashToken(t1)).toHaveLength(64);
    expect(hashToken(t1)).toBe(hashToken(t1));
  });

  it('hashes and verifies 4-6 digit PINs using scrypt timing-safe equality', () => {
    const stored = hashPasscode('2408');
    expect(stored).toContain(':');
    expect(verifyPasscode('2408', stored)).toBe(true);
    expect(verifyPasscode('9999', stored)).toBe(false);
    expect(verifyPasscode('2408', 'malformed')).toBe(false);
  });
});
