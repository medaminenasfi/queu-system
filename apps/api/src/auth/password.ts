import { hash, verify } from '@node-rs/argon2';

// argon2id with the OWASP minimum of 19 MiB
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
const dummy = hash('no-account-has-this-password', OPTIONS);

export const hashPassword = (password: string) => hash(password, OPTIONS);

/** Takes the same time whether or not the account exists. */
export async function verifyPassword(stored: string | null | undefined, password: string) {
  const matches = await verify(stored ?? (await dummy), password);
  return Boolean(stored) && matches;
}
