import { CLOSED_TAB_GRACE_MINUTES, IDLE_TIMEOUT_MINUTES } from "../config/session";

// The login is kept in localStorage, which survives closing the tab or browser. The idle
// timer in Layout is an in-memory timer, so it stops existing when the tab is closed.
// Two times are saved so a login left behind can be judged when the app starts:
//   - lastActivityAt: the user last DID something (mouse, keys, scroll...).
//   - lastSeenAt:     the app was last OPEN in some tab (heartbeat + written when a tab closes).
// Rules at start-up:
//   - no tab has been open for CLOSED_TAB_GRACE_MINUTES or more  -> the site was closed: log in again
//   - no activity for IDLE_TIMEOUT_MINUTES or more               -> idle: log in again
// Keeping both separate means a tab left open and idle for a few minutes, then refreshed,
// is NOT treated as "closed".

const LAST_ACTIVITY_KEY = "lastActivityAt";
const LAST_SEEN_KEY = "lastSeenAt";
const SAVED_LOGIN_KEYS = ["userData", "userLogged"];

// Activity events (mouse moves, scrolls...) fire constantly; saving at most this often is plenty.
const WRITE_THROTTLE_MS = 5_000;
let lastWrite = 0;

// The click on "Logout" is still being delivered to the idle timer's own listeners when
// logout runs, and would immediately record "activity" again. Ignore activity briefly
// after the times were cleared so a logout really leaves nothing behind.
const SUPPRESS_AFTER_CLEAR_MS = 1_000;
let suppressUntil = 0;

/** Records "the user is active right now". Safe to call on every activity event. */
export const touchActivity = (now: number = Date.now()): void => {
  if (now < suppressUntil || now - lastWrite < WRITE_THROTTLE_MS) return;
  lastWrite = now;
  localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
};

/** Records "the app is open right now" (called by a heartbeat and when a tab is closing). */
export const markSeen = (now: number = Date.now()): void => {
  if (now < suppressUntil) return;
  localStorage.setItem(LAST_SEEN_KEY, String(now));
};

/** Forgets the saved activity/seen times (used when the user logs out). */
export const clearActivity = (now: number = Date.now()): void => {
  lastWrite = 0;
  suppressUntil = now + SUPPRESS_AFTER_CLEAR_MS;
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  localStorage.removeItem(LAST_SEEN_KEY);
};

/**
 * Call once at start-up, before the user/login state is read from localStorage.
 * Discards the saved login (so the user lands on the login page) when:
 *  - the site was closed (no open tab) for CLOSED_TAB_GRACE_MINUTES or more, or
 *  - the user has been inactive for IDLE_TIMEOUT_MINUTES or more, or
 *  - there is no activity time at all (a login saved by an older version of the app).
 * A missing "seen" time alone does not expire a login (older version), the idle rule still applies.
 */
export const expireStaleSession = (now: number = Date.now()): void => {
  const hasSavedLogin = SAVED_LOGIN_KEYS.some((key) => localStorage.getItem(key) !== null);
  if (!hasSavedLogin) return;

  const idleLimitMs = IDLE_TIMEOUT_MINUTES * 60 * 1000;
  const closedLimitMs = CLOSED_TAB_GRACE_MINUTES * 60 * 1000;

  const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
  const isIdleExpired =
    !Number.isFinite(lastActivity) || lastActivity <= 0 || now - lastActivity >= idleLimitMs;

  const lastSeen = Number(localStorage.getItem(LAST_SEEN_KEY));
  const isClosedTooLong =
    Number.isFinite(lastSeen) && lastSeen > 0 && now - lastSeen >= closedLimitMs;

  if (!isIdleExpired && !isClosedTooLong) return;

  SAVED_LOGIN_KEYS.forEach((key) => localStorage.removeItem(key));
  clearActivity();
};
