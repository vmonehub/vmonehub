'use client';

import { useSyncExternalStore } from 'react';

// ✅ HYDRATION-SAFE: Uses React's recommended useSyncExternalStore to detect
// client-side mounting WITHOUT causing a double-render. The useState(false→true)
// pattern triggers TWO renders (SSR null → mount → children), which can
// interfere with focus management. This approach renders children on the
// FIRST client render directly.
const emptySubscribe = () => () => {};

export default function ClientOnly({ children }: { children: React.ReactNode }) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,   // client snapshot
    () => false,  // server snapshot
  );

  if (!isClient) return null;

  return <>{children}</>;
}
