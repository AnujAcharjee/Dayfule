'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { Mail } from 'lucide-react';

const fieldClass = 'w-full rounded-lg border border-[var(--rule)] bg-[var(--page-bg)] px-3 py-2 text-sm focus:border-[var(--muted)] focus:outline-none';

export function ReviewButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    setError('');
    setStatus('sending');

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      const result = await response.json();
      if (!response.ok || result.sent !== true) {
        setError(result.error ?? 'Could not send your review. Please try again.');
        setStatus('idle');
        return;
      }

      form.reset();
      setStatus('sent');
    } catch {
      setError('Could not send your review. Please try again.');
      setStatus('idle');
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          if (status === 'sent') setStatus('idle');
          dialog.current?.showModal();
        }}
        className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-lg border border-black bg-white px-5 text-sm font-bold text-black hover:bg-black hover:text-white [.dark_&]:border-white [.dark_&]:bg-black [.dark_&]:text-white [.dark_&]:hover:bg-white [.dark_&]:hover:text-black sm:w-auto"
      >
        <Mail size={16} aria-hidden="true" />
        Write a review
      </button>

      <dialog ref={dialog} aria-labelledby={titleId}
        className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-2xl backdrop:bg-black/65 sm:p-6">
        {status === 'sent' ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <h1 id={titleId} role="status" className="text-xl font-bold">Thanks for sharing your review.</h1>
            <button type="button" className="touch-target rounded-lg border border-[var(--rule)] px-4 text-sm font-semibold"
              onClick={() => dialog.current?.close()}>Close</button>
          </div>
        ) : (
          <>
            <h2 id={titleId} className="text-xl font-bold">Help me improve Dayfule</h2>
            <form onSubmit={submit} className="mt-4 space-y-4">
              <p className="text-sm text-[var(--muted)]">
                What works for you, and what would make Dayfule fit your day better? Your feedback helps me decide what to improve next.
              </p>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Your email</span>
                <input className={fieldClass} name="email" type="email" autoComplete="email" maxLength={254} required />
              </label>
              <label className="block space-y-1.5 text-sm font-semibold">
                <span>Your review</span>
                <textarea className={fieldClass} name="message" rows={5} maxLength={2000} required />
              </label>
              <input name="website" type="text" autoComplete="off" tabIndex={-1} hidden />
              {error && <p role="alert" className="text-sm text-[var(--text)]">{error}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className="touch-target rounded-lg border border-[var(--rule)] px-4 text-sm font-semibold"
                  onClick={() => dialog.current?.close()}>Close</button>
                <button type="submit" disabled={status === 'sending'}
                  className="touch-target rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] disabled:opacity-60">
                  {status === 'sending' ? 'Sending…' : 'Send review'}
                </button>
              </div>
            </form>
          </>
        )}
      </dialog>
    </>
  );
}
