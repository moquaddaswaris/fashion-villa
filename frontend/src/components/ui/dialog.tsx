"use client";

import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function ModalDialog({ open, onClose, title, children }: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg || !dlg.isConnected) return;
    try {
      if (open && !dlg.open) {
        dlg.showModal();
      } else if (!open && dlg.open) {
        dlg.close();
      }
    } catch {
      // Ignore DOM state races during fast route transitions / back navigation
    }
    return () => {
      try {
        if (dlg.open) dlg.close();
      } catch {
        // Ignore
      }
    };
  }, [open]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as any)}
      onClose={onClose}
      onPointerDown={(e) => {
        if (ref.current) pressedOutside.current = isOutside(e, ref.current);
      }}
      onPointerUp={(e) => {
        if (ref.current && pressedOutside.current && isOutside(e, ref.current)) {
          onClose();
        }
        pressedOutside.current = false;
      }}
    >
      <div className="flex items-center justify-between border-b border-dashed border-[#CFD6E0] px-5 py-4">
        <h2 id={titleId} className="font-display text-xl font-semibold text-[#111418]">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#5B626E] hover:bg-[#EEF2F6] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}
