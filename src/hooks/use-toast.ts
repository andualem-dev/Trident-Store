"use client";
// Minimal global toast store (no external state lib) adapted from shadcn/ui.
import * as React from "react";
import type { ToastActionElement, ToastProps } from "@/components/ui/toast";

const TOAST_LIMIT = 4;
const TOAST_TIMEOUT = 5000;

type ToasterToast = Omit<ToastProps, "title"> & {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: ToastActionElement;
};

let count = 0;
function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return count.toString();
}

type State = { toasts: ToasterToast[] };

const listeners: Array<(state: State) => void> = [];
let memoryState: State = { toasts: [] };

function dispatch(action:
  | { type: "add"; toast: ToasterToast }
  | { type: "remove"; id?: string }
) {
  if (action.type === "add") {
    memoryState = { toasts: [action.toast, ...memoryState.toasts].slice(0, TOAST_LIMIT) };
  } else {
    memoryState = { toasts: action.id ? memoryState.toasts.filter((t) => t.id !== action.id) : [] };
  }
  listeners.forEach((l) => l(memoryState));
}

export function toast(props: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  variant?: "default" | "destructive" | "success";
  action?: ToastActionElement;
}) {
  const id = genId();
  const dismiss = () => dispatch({ type: "remove", id });
  dispatch({
    type: "add",
    toast: {
      id,
      open: true,
      onOpenChange: (open) => { if (!open) dismiss(); },
      ...props,
    },
  });
  setTimeout(dismiss, TOAST_TIMEOUT);
  return { id, dismiss };
}

export function useToast() {
  const [state, setState] = React.useState<State>(memoryState);
  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const i = listeners.indexOf(setState);
      if (i > -1) listeners.splice(i, 1);
    };
  }, []);
  return {
    ...state,
    toast,
    dismiss: (id?: string) => dispatch({ type: "remove", id }),
  };
}
