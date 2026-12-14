import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import * as authApi from '@/api/auth';
import { onUnauthenticated } from '@/api/client';
import { rememberSession } from './sessionHint';

/**
 * Session state for the whole app.
 *   status: 'loading' (checking the session) | 'authenticated' | 'guest'
 */
const AuthContext = createContext(null);

const initialState = { status: 'loading', user: null };

function reducer(state, action) {
  switch (action.type) {
    case 'signedIn':
      return { status: 'authenticated', user: action.user };
    case 'signedOut':
      return { status: 'guest', user: null };
    default:
      throw new Error(`Unknown auth action: ${action.type}`);
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Restore the session on first load.
  useEffect(() => {
    const controller = new AbortController();

    authApi.fetchCurrentUser({ signal: controller.signal }).then(
      // As a transition: the page on screen stays until the signed-in layout is ready to show.
      (user) => startTransition(() => dispatch({ type: 'signedIn', user })),
      (error) => {
        if (error?.name !== 'AbortError') dispatch({ type: 'signedOut' });
      },
    );

    return () => controller.abort();
  }, []);

  // Remember the outcome, so the next visit to "/" knows whether to wait for this check.
  useEffect(() => {
    if (state.status !== 'loading') rememberSession(state.status === 'authenticated');
  }, [state.status]);

  // Any 401 from the API means the session ended (expired, signed out elsewhere).
  useEffect(() => onUnauthenticated(() => dispatch({ type: 'signedOut' })), []);

  const login = useCallback(async (credentials) => {
    const user = await authApi.login(credentials);
    dispatch({ type: 'signedIn', user });
    return user;
  }, []);

  const register = useCallback(async (data) => {
    const user = await authApi.register(data);
    dispatch({ type: 'signedIn', user });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Even if the request fails, the user asked to leave: clear local state.
      dispatch({ type: 'signedOut' });
    }
  }, []);

  /** Forget the signed-in user when the server already ended the session (the account was deleted). */
  const forget = useCallback(() => dispatch({ type: 'signedOut' }), []);

  /** Replace the signed-in user after an account change (e.g. a new name). */
  const updateUser = useCallback((user) => dispatch({ type: 'signedIn', user }), []);

  const value = useMemo(
    () => ({
      ...state,
      isAuthenticated: state.status === 'authenticated',
      login,
      register,
      logout,
      updateUser,
      forget,
    }),
    [state, login, register, logout, updateUser, forget],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** @returns {{ status: string, user: object|null, isAuthenticated: boolean, login: Function, register: Function, logout: Function, updateUser: Function, forget: Function }} */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
