export const minLength = 6;
/** The most that readers use of a password with AES-256, in bytes. A Hindi letter takes three. */
const maxBytes = 127;

export const shortHint = `Use at least ${minLength} letters or numbers.`;
export const differentHint = 'The two passwords are different.';
export const longHint = 'This password is too long.';

/** What is wrong with a password. `again` is undefined when the person can see it. */
export function checkPassword(password: string, again?: string): string | undefined {
  if (password.length < minLength) return shortHint;
  if (new TextEncoder().encode(password).length > maxBytes) return longHint;
  return again !== undefined && again !== password ? differentHint : undefined;
}
