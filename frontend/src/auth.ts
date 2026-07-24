const STORAGE_KEY = "second_brain_credentials";

/** Stored as a ready-to-send "Basic <base64>" value so api.ts never has to
 * touch the raw password again after login. sessionStorage (not
 * localStorage) so credentials don't outlive the browser tab. */
export function getStoredAuthHeader(): string | null {
  return sessionStorage.getItem(STORAGE_KEY);
}

export function setStoredCredentials(username: string, password: string): void {
  sessionStorage.setItem(STORAGE_KEY, `Basic ${btoa(`${username}:${password}`)}`);
}

export function clearStoredCredentials(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
