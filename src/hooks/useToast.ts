import { useCallback, useEffect, useRef, useState } from "react";

export interface ToastState {
  text: string;
  open: boolean;
}

export function useToast() {
  const [toast, setToast] = useState<ToastState>({ text: "", open: false });
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast({ text: msg, open: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, open: false }));
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  return { toast, showToast };
}
