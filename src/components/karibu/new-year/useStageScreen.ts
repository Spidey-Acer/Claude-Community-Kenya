"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

function onFullscreen(change: () => void) {
  document.addEventListener("fullscreenchange", change);
  return () => document.removeEventListener("fullscreenchange", change);
}
const never = () => () => {};

/**
 * Full screen for the projector. iPhones have no such thing, so the button
 * hides itself there.
 */
export function useFullscreen() {
  const supported = useSyncExternalStore(never, () => document.fullscreenEnabled === true, () => false);
  const on = useSyncExternalStore(onFullscreen, () => document.fullscreenElement !== null, () => false);
  const toggle = useCallback(() => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    // Refused, for example inside another page's frame. The page works the same without it.
    change.catch(() => {});
  }, []);
  return { supported, on, toggle };
}

/** Keeps the screen lit while `wanted`: a laptop must not sleep at one minute to midnight. */
export function useScreenAwake(wanted: boolean) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);

  useEffect(() => {
    // The browser lets go of the lock whenever the page is hidden, so ask again on return.
    if (!wanted || !visible || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let left = false;
    navigator.wakeLock.request("screen").then(
      (held) => {
        if (left) void held.release();
        else lock = held;
      },
      // Low battery, usually. Nothing to tell the visitor.
      () => {},
    );
    return () => {
      left = true;
      void lock?.release();
    };
  }, [wanted, visible]);
}
