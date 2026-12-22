"use client";

// An image that opens full screen inside the app. It used to open as a file in a new tab, but an
// installed app has no way back from there (and on some phones the tab is not signed in), so it looked
// like a crash. A native dialog: the phone's back button and Escape close it. A tap on the image
// switches between the whole image and a 2.5 times larger one that scrolls.
import { useRef, useState } from "react";

export function ZoomImage({ src, alt, className, buttonClassName = "block w-full", label, lazy = false }: { src: string; alt: string; className?: string; buttonClassName?: string; label?: string; lazy?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [big, setBig] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`${buttonClassName} cursor-zoom-in`}
        aria-label={label ?? `הגדלה: ${alt}`}
        onClick={() => {
          setBig(false);
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- served by our own routes, already sized */}
        <img src={src} alt={alt} className={className} loading={lazy ? "lazy" : undefined} decoding="async" />
      </button>
      <dialog ref={dialog} className="zoom-view" aria-label={alt} onClose={() => setOpen(false)}>
        {open && (
          <>
            <div className="zoom-scroll" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={alt} className={big ? "big" : ""} onClick={() => setBig((b) => !b)} />
            </div>
            <button type="button" className="zoom-close" onClick={() => dialog.current?.close()} aria-label="סגירה">
              ✕
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
