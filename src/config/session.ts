// Session timing, shared by the in-tab idle timer (Layout) and by the start-up
// check that ends a saved login after the browser/tab was closed.
// Change the limits here and both places follow.

/** Minutes without activity before the user is logged out (tab open or not). */
export const IDLE_TIMEOUT_MINUTES = 10;

/** How many minutes before logout the "you will be logged out" warning shows. */
export const IDLE_WARNING_MINUTES = 1;

/**
 * How long the site may be closed (no tab open) and still keep the user logged in when they
 * come back. Longer than this and they must log in again. Keep it comfortably above the 1-minute
 * throttling browsers apply to background tabs, otherwise a hidden-but-open tab looks "closed".
 */
export const CLOSED_TAB_GRACE_MINUTES = 2;
