'use client';

import { useRouter } from 'next/navigation';
import {
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import { NavigationContext, type Navigation } from './navigation-context';
import styles from './navigation-progress.module.css';

/** Below this, a navigation feels immediate and the bar would only flash. */
export const BAR_DELAY_MS = 100;
export const ANNOUNCE_DELAY_MS = 1000;

/** Renders its children once it has been mounted for a while. */
function After({ ms, children }: { ms: number; children: ReactNode }) {
  const [due, setDue] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDue(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return due ? children : null;
}

/**
 * Thin bar at the top of the viewport while a navigation waits. It shows
 * activity, never an estimate. Long waits are announced politely.
 */
export function NavigationProgress({ pending }: { pending: boolean }) {
  return (
    <>
      <div className="sr-only" aria-live="polite">
        {pending ? (
          <After ms={ANNOUNCE_DELAY_MS}>Carregando página…</After>
        ) : null}
      </div>
      {pending ? (
        <After ms={BAR_DELAY_MS}>
          {createPortal(
            <div
              className={styles.bar}
              aria-hidden="true"
              data-navigation-progress=""
            />,
            document.body,
          )}
        </After>
      ) : null}
    </>
  );
}

/**
 * Runs the navigations below it in one transition and shows the bar until
 * the destination renders. The state lives here, so it outlasts a menu or
 * dialog that closes on click.
 */
export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const navigation = useMemo<Navigation>(
    () => ({
      push: (...args) => startTransition(() => router.push(...args)),
      replace: (...args) => startTransition(() => router.replace(...args)),
      refresh: () => startTransition(() => router.refresh()),
    }),
    [router],
  );
  return (
    <NavigationContext value={navigation}>
      {children}
      <NavigationProgress pending={pending} />
    </NavigationContext>
  );
}

/** The router's navigations, reported to the bar when there is a provider. */
export function useNavigation(): Navigation {
  const router = useRouter();
  return useContext(NavigationContext) ?? router;
}
