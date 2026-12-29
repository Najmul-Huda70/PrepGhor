"use client";

import { useEffect, useRef } from "react";

export default function Modal({ title, children, confirmLabel, onConfirm, onClose }: {
  title: string;
  children: React.ReactNode;
  confirmLabel?: string;
  onConfirm?: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} onClose={onClose}
      className="m-auto w-[min(90vw,26rem)] rounded-2xl bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/50">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 text-sm text-gray-600">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 text-sm">
          {onConfirm ? "Cancel" : "OK"}
        </button>
        {onConfirm && (
          <button onClick={onConfirm} className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white">
            {confirmLabel}
          </button>
        )}
      </div>
    </dialog>
  );
}
