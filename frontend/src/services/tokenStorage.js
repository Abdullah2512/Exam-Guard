/**
 * The backend returns a bearer token in the response body and sets no cookies,
 * so the browser has to hold it. sessionStorage survives a page refresh but is
 * scoped to one tab and cleared when that tab closes.
 */
const STORAGE_KEY = 'examguard.session'

export function saveToken({ accessToken, expiresAt }) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken, expiresAt }))
}

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}

export function getAccessToken() {
  return readSession()?.accessToken ?? null
}

/** Expiry as epoch milliseconds, or null when unknown. */
export function getTokenExpiry() {
  const expiry = Date.parse(readSession()?.expiresAt)
  return Number.isNaN(expiry) ? null : expiry
}

export function clearToken() {
  sessionStorage.removeItem(STORAGE_KEY)
}
