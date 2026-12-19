import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

// No 0/O or 1/I, so codes are easy to read aloud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateRoomCode = (): string =>
  `BULL-${Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

export const generateToken = (): string => randomBytes(32).toString('base64url');

export function tokensMatch(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
