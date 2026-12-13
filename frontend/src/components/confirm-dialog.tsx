'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type ConfirmOptions = {
  title?: string;
  message: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

type Pending = ConfirmOptions & { resolve: (value: boolean) => void };

// In-app confirmation popup. Usage:
//   const { confirm, dialog } = useConfirm();
//   if (!(await confirm({ message: '...' }))) return;
//   ...and render {dialog} inside the component's returned markup.
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setPending((previous) => {
          previous?.resolve(false);
          return { ...options, resolve };
        });
      }),
    [],
  );

  const settle = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  const dialog = pending ? (
    <ConfirmDialog
      options={pending}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  ) : null;

  return { confirm, dialog };
}

function ConfirmDialog({
  options,
  onConfirm,
  onCancel,
}: {
  options: ConfirmOptions;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    cancelRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancelRef.current();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const confirmColor = options.danger ? '#b91c1c' : '#2563eb';

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 1000,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onClick={(event) => event.stopPropagation()}
        style={{
          background: '#ffffff',
          color: '#0f172a',
          borderRadius: 12,
          padding: 24,
          width: '100%',
          maxWidth: 440,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
          display: 'grid',
          gap: 12,
        }}
      >
        <h2 id="confirm-dialog-title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
          {options.title ?? (options.danger ? 'Please confirm' : 'Confirm')}
        </h2>
        <p style={{ margin: 0 }}>{options.message}</p>
        {options.details && options.details.length > 0 && (
          <ul style={{ margin: 0, paddingLeft: 20, color: '#334155', display: 'grid', gap: 4 }}>
            {options.details.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#0f172a',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {options.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: confirmColor,
              color: '#ffffff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {options.confirmLabel ?? 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}
