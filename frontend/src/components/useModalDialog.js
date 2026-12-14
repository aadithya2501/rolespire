import { useEffect, useLayoutEffect, useRef } from 'react';

/** Gives focus back to the element that opened the dialog, if it is still on the page. */
function returnFocus(openerRef) {
  const opener = openerRef.current;
  openerRef.current = null;
  if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) opener.focus();
}

/**
 * Shows a native <dialog> as a modal while `open` is true, and gives focus back
 * to what opened it when it closes (WCAG 2.4.3) — also when the dialog is taken
 * off the page while open, which browsers don't handle on their own.
 *
 * @param {boolean} open
 * @returns {import('react').RefObject<HTMLDialogElement>} for the <dialog> element
 */
export function useModalDialog(open) {
  const ref = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      openerRef.current = document.activeElement;
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
      returnFocus(openerRef);
    }
  }, [open]);

  // Removed while open: close it first (so nothing is left inert), then hand focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) {
        dialog.close();
        returnFocus(openerRef);
      }
    };
  }, []);

  return ref;
}
