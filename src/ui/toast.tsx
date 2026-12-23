import { Toaster, toast } from 'sonner';

/** Shows a short notification at the bottom of the screen. */
export function notify(text: string, kind: 'info' | 'error' = 'info'): void {
  if (kind === 'error') toast.error(text, { duration: 6000 });
  else toast(text, { duration: 3200 });
}

/** Sonner's toaster, unstyled and given the sheet's paper and ink in styles.css. */
export function Toasts() {
  return (
    <Toaster
      position="bottom-center"
      visibleToasts={3}
      gap={8}
      offset={24}
      mobileOffset={16}
      toastOptions={{
        unstyled: true,
        classNames: { toast: 'toast', error: 'toast-error' },
      }}
    />
  );
}
