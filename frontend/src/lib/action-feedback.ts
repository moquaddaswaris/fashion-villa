"use client";

const activeCounts = new WeakMap<HTMLElement, number>();
const activeTimers = new WeakMap<HTMLElement, number>();
const pressTimers = new WeakMap<HTMLElement, number>();

let syncTriggerEl: HTMLElement | null = null;
let lastClickTrigger: { el: HTMLElement; ts: number } | null = null;
let lastSubmitTrigger: { el: HTMLElement; ts: number } | null = null;
let globalBusyCount = 0;

const listeners = new Set<(busy: boolean) => void>();

function notifyListeners() {
  const busy = globalBusyCount > 0;
  listeners.forEach((cb) => cb(busy));
}

export function subscribeGlobalActionBusy(cb: (busy: boolean) => void): () => void {
  listeners.add(cb);
  cb(globalBusyCount > 0);
  return () => {
    listeners.delete(cb);
  };
}

export function flashPressedState(el: HTMLElement | null) {
  if (!el || typeof window === "undefined") return;
  const prev = pressTimers.get(el);
  if (prev) window.clearTimeout(prev);
  el.setAttribute("data-fv-pressed", "true");
  const timer = window.setTimeout(() => {
    el.removeAttribute("data-fv-pressed");
    pressTimers.delete(el);
  }, 200);
  pressTimers.set(el, timer);
}

export function captureActionTrigger(el: HTMLElement | null) {
  if (!el) return;
  if (el.closest("aside, nav, [data-no-btn-loading='true']")) return;
  syncTriggerEl = el;
  lastClickTrigger = { el, ts: performance.now() };
  flashPressedState(el);
  queueMicrotask(() => {
    if (syncTriggerEl === el) {
      syncTriggerEl = null;
    }
  });
}

export function captureFormTrigger(formEl: HTMLFormElement, submitter?: HTMLElement | null) {
  const fallback = formEl.querySelector<HTMLElement>('button[type="submit"], button:not([type])');
  const el = submitter || fallback;
  if (!el) return;
  lastSubmitTrigger = { el, ts: performance.now() };
  captureActionTrigger(el);
}

export function consumeApiTrigger(method?: string): HTMLElement | null {
  if (syncTriggerEl && syncTriggerEl.isConnected) {
    return syncTriggerEl;
  }
  const upper = (method || "GET").toUpperCase();
  if (upper !== "GET") {
    const now = performance.now();
    if (lastSubmitTrigger && lastSubmitTrigger.el.isConnected && now - lastSubmitTrigger.ts < 350) {
      const el = lastSubmitTrigger.el;
      lastSubmitTrigger = null;
      return el;
    }
    if (lastClickTrigger && lastClickTrigger.el.isConnected && now - lastClickTrigger.ts < 350) {
      const el = lastClickTrigger.el;
      lastClickTrigger = null;
      return el;
    }
  }
  return null;
}

export function beginTriggerLoading(el: HTMLElement | null) {
  if (!el || typeof window === "undefined") return;
  const next = (activeCounts.get(el) || 0) + 1;
  activeCounts.set(el, next);
  if (next === 1) {
    globalBusyCount += 1;
    el.setAttribute("data-fv-loading", "true");
    el.setAttribute("aria-busy", "true");
    notifyListeners();
  }
  const existingTimer = activeTimers.get(el);
  if (existingTimer) window.clearTimeout(existingTimer);
  const safetyTimer = window.setTimeout(() => {
    forceClearTriggerLoading(el);
  }, 20_000);
  activeTimers.set(el, safetyTimer);
}

export function endTriggerLoading(el: HTMLElement | null) {
  if (!el || typeof window === "undefined") return;
  const current = activeCounts.get(el) || 0;
  if (current <= 1) {
    forceClearTriggerLoading(el);
  } else {
    activeCounts.set(el, current - 1);
  }
}

export function forceClearTriggerLoading(el: HTMLElement | null) {
  if (!el || typeof window === "undefined") return;
  const timer = activeTimers.get(el);
  if (timer) {
    window.clearTimeout(timer);
    activeTimers.delete(el);
  }
  const hadLoading = (activeCounts.get(el) || 0) > 0;
  activeCounts.delete(el);
  el.removeAttribute("data-fv-loading");
  el.removeAttribute("aria-busy");
  if (hadLoading && globalBusyCount > 0) {
    globalBusyCount -= 1;
    notifyListeners();
  }
}
