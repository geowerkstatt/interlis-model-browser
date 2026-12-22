/**
 * Preferences of the reader's own browser that are no part of a search, such as a folded filter sidebar, so they belong
 * in localStorage rather than in the URL a reader shares. Where the browser refuses the storage, for example in an
 * embedded page whose iframe has no access to it, a preference lasts until the page reloads.
 */
const prefix = "interlis-model-browser.";

/** The stored value of the preference, or `fallback` while none is stored or the storage cannot be read. */
export function readPreference(key, fallback) {
  try {
    const stored = window.localStorage.getItem(prefix + key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch {
    return fallback;
  }
}

/** Stores the preference where the browser allows it; see the comment at the top for when it does not. */
export function storePreference(key, value) {
  try {
    window.localStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    // The preference then lasts until the page reloads, which is all a refused storage allows.
  }
}
