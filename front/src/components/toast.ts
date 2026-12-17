export type ToastKind = "success" | "error" | "warning" | "info" | "workflow";

export type Toast = {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
  duration: number;
  leaving: boolean;
};

type Options = { message?: string; duration?: number };

const MAX_TOASTS = 4;
const LEAVE_MS = 200;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners)
    listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts() {
  return toasts;
}

function show(kind: ToastKind, title: string, options: Options = {}) {
  const same = toasts.find((t) => !t.leaving && t.kind === kind && t.title === title && t.message === options.message);
  if (same)
    return same.id;
  const id = nextId++;
  const duration = options.duration ?? (kind === "error" ? 8000 : 5000);
  toasts = [...toasts, { id, kind, title, message: options.message, duration, leaving: false }];
  const visible = toasts.filter((t) => !t.leaving);
  if (visible.length > MAX_TOASTS)
    dismiss(visible[0].id);
  emit();
  return id;
}

export function dismiss(id: number) {
  if (!toasts.some((t) => t.id === id && !t.leaving))
    return;
  toasts = toasts.map((t) => (t.id === id ? { ...t, leaving: true } : t));
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, LEAVE_MS);
}

export const toast = {
  success: (title: string, options?: Options) => show("success", title, options),
  error: (title: string, options?: Options) => show("error", title, options),
  warning: (title: string, options?: Options) => show("warning", title, options),
  info: (title: string, options?: Options) => show("info", title, options),
  workflow: (title: string, options?: Options) => show("workflow", title, options),
  dismiss,
};
