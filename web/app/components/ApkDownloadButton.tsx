'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { ArrowDownToLine, Info } from 'lucide-react';
import { CAMPAIGN } from '../campaign';
import { ApkDownloadQr } from './ApkDownloadQr';

export function ApkDownloadButton({ children, className }: { children: ReactNode; className: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [showQr, setShowQr] = useState(false);
  const titleId = useId();
  const noteId = useId();

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal();
        setShowQr(true);
      }} className={className}>
        {children}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={noteId}
        className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl border border-[var(--rule)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-2xl backdrop:bg-black/65 sm:p-6"
      >
        <h2 id={titleId} className="text-xl font-bold">Install Dayfule on Android</h2>
        {showQr && <div className="mt-4"><ApkDownloadQr /></div>}
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[var(--rule)] bg-[var(--page-bg)] px-3 py-2.5">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--muted)]" />
          <p id={noteId} className="text-sm leading-relaxed text-[var(--muted)]">
            Dayfule is available here as a direct APK download. Android may ask you to allow installs
            from your browser. Once installed, Dayfule works completely offline.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="touch-target rounded-lg border border-[var(--rule)] px-4 text-sm font-semibold hover:bg-[var(--page-bg)]"
          >
            Cancel
          </button>
          <a
            href={CAMPAIGN.apkUrl}
            download="dayfule.apk"
            onClick={() => dialog.current?.close()}
            className="touch-target inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-fg)] hover:opacity-90"
          >
            <ArrowDownToLine size={15} aria-hidden="true" />
            Download APK
          </a>
        </div>
      </dialog>
    </>
  );
}
