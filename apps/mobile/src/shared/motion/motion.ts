import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

let currentReduced = false;
let initialized = false;
const listeners = new Set<(value: boolean) => void>();

function notify(next: boolean) {
  if (next === currentReduced) {
    return;
  }
  currentReduced = next;
  listeners.forEach(listener => listener(next));
}

function ensureInitialized() {
  if (initialized) {
    return;
  }
  initialized = true;
  void AccessibilityInfo.isReduceMotionEnabled()
    .then(value => notify(Boolean(value)))
    .catch(() => {});
  AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
    notify(Boolean(value));
  });
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(currentReduced);
  useEffect(() => {
    ensureInitialized();
    setReduced(currentReduced);
    listeners.add(setReduced);
    return () => {
      listeners.delete(setReduced);
    };
  }, []);
  return reduced;
}
