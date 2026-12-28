import { useEffect } from "react";
import { markSeen } from "../helpers/sessionActivity";

// Frequent enough that a crashed/killed tab is noticed well inside the closed-tab grace
// period, rare enough to cost nothing.
const HEARTBEAT_MS = 10_000;

/**
 * While `enabled` (the user is signed in and a tab is open), keeps saving "the app is open
 * right now". It also saves the time when the tab is being closed, so the start-up check can
 * tell how long the site stayed closed. Any open tab keeps the value fresh, so extra tabs
 * work fine.
 */
const useSessionHeartbeat = (enabled: boolean = true): void => {
  useEffect(() => {
    if (!enabled) return;

    markSeen();
    const timer = setInterval(() => markSeen(), HEARTBEAT_MS);
    const onPageHide = () => markSeen();
    window.addEventListener("pagehide", onPageHide);

    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [enabled]);
};

export default useSessionHeartbeat;
