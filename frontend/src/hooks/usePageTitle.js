import { useEffect } from 'react';
import { APP_NAME } from '@/config';

const DEFAULT_TITLE = `${APP_NAME} · Jobs that fit your life`;

/**
 * Sets the browser tab title for the current page ("Sign in · Rolespire").
 * Screen readers announce it after navigation, and it is what search
 * engines and browser history show. Call with no title for the home page.
 */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : DEFAULT_TITLE;
  }, [title]);
}
