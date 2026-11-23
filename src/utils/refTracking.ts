/**
 * refTracking.ts
 * Which Facebook group / post a guest came from: links shared there end in ?ref=fb1 (etc.).
 * The code is kept for the visit (sessionStorage) and added to the end of every pre-filled
 * LINE message, e.g. "... (มาจาก: fb1)", so the admin can see which post brought the booking.
 *
 * Only a-z 0-9 - _ (at most 30 characters) is accepted; anything else is ignored.
 * Written without browser-only types so the server code that shares src/ still compiles.
 */

const STORAGE_KEY = 'jaew_ref';
const REF_PATTERN = /^[a-z0-9_-]{1,30}$/;

type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void };

let memoryRef: string | null = null;

function sessionStore(): StorageLike | undefined {
  try {
    return (globalThis as { sessionStorage?: StorageLike }).sessionStorage;
  } catch {
    return undefined; // blocked (some in-app browsers / private mode)
  }
}

/** "FB1 " -> "fb1"; anything with other characters or longer than 30 -> null. */
export function sanitizeRef(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim().toLowerCase();
  return REF_PATTERN.test(value) ? value : null;
}

/** Reads ?ref=... from the page address and remembers it for this visit. */
export function captureRefFromUrl(
  search: string = (globalThis as { location?: { search?: string } }).location?.search || ''
): string | null {
  let ref: string | null = null;
  try {
    ref = sanitizeRef(new URLSearchParams(search).get('ref'));
  } catch {
    ref = null;
  }
  if (ref) {
    memoryRef = ref;
    try {
      sessionStore()?.setItem(STORAGE_KEY, ref);
    } catch {
      // storage full / blocked - the code still lives in memory for this page
    }
  }
  return getRef();
}

export function getRef(): string | null {
  if (memoryRef) return memoryRef;
  try {
    const saved = sanitizeRef(sessionStore()?.getItem(STORAGE_KEY));
    if (saved) memoryRef = saved;
    return saved;
  } catch {
    return null;
  }
}

/** "สวัสดีครับ" -> "สวัสดีครับ (มาจาก: fb1)" when the guest came from a tagged link. */
export function withRefNote(message: string, ref: string | null = getRef()): string {
  return ref ? `${message} (มาจาก: ${ref})` : message;
}
