import { createHash, randomBytes } from 'node:crypto';

/** 256 random bits, safe in a URL. */
export const randomToken = () => randomBytes(32).toString('base64url');
/** Only the hash is stored, so a database leak gives no usable token. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
