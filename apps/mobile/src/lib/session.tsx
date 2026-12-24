import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { clearCachedData } from './queryClient';
import { supabase } from './supabase';

type SessionState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; userId: string; email: string };

const SessionContext = createContext<SessionState>({ status: 'loading' });
export const useSession = () => useContext(SessionContext);

/** For screens that only exist while signed in. */
export function useUser() {
  const session = useSession();
  // The last frame before the sign-in screens take over can still render a signed-in screen.
  return session.status === 'signedIn' ? session : { userId: '', email: '' };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const lastUser = useRef<string | null>(null);

  useEffect(() => {
    const apply = (session: Session | null) => {
      const userId = session?.user.id ?? null;
      if (lastUser.current && lastUser.current !== userId) void clearCachedData();
      lastUser.current = userId;
      setState((previous) => {
        if (!session) return { status: 'signedOut' };
        const email = session.user.email ?? '';
        const same = previous.status === 'signedIn' && previous.userId === session.user.id && previous.email === email;
        return same ? previous : { status: 'signedIn', userId: session.user.id, email };
      });
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session), () => apply(null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}
