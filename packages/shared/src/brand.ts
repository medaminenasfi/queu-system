/**
 * Dowr's own colours, for the places CSS can't reach: PDF posters, emails, a phone's home screen.
 * The screens read the same values from `apps/web/src/app/globals.css`; a test compares the two.
 */
export const BRAND = {
  primary: '#1c449c',
  foreground: '#121a2b',
  muted: '#5a6579',
  background: '#f3f5f8',
} as const;
