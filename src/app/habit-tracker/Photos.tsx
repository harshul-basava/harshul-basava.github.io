"use client";

import { useEffect, useRef, useState } from "react";
import { getPhoto } from "./photoStore";

/* Small solid "picture" glyph: frame with a sun and hills. */
function PictureIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v9.6l4.3-4.3 4 4 2.7-2.7L20 17.6V6Zm12 1.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
    </svg>
  );
}

/* The per-day button: upload when empty, view when a photo exists. */
export function PhotoButton({
  label,
  hasPhoto,
  disabled,
  onUpload,
  onView,
}: {
  label: string;
  hasPhoto: boolean;
  disabled: boolean;
  onUpload: () => void;
  onView: () => void;
}) {
  if (disabled) return null; // locked days: nothing to show
  return (
    <button
      type="button"
      className={`ht-photo-btn${hasPhoto ? " has-photo" : ""}`}
      onClick={hasPhoto ? onView : onUpload}
      aria-label={
        hasPhoto ? `View photo for ${label}` : `Add a photo for ${label}`
      }
      title={hasPhoto ? "View photo" : "Add photo"}
    >
      <PictureIcon />
    </button>
  );
}

/* Shows a day's photo in a white, print-style border with the date beneath. */
export function PhotoViewer({
  photoKey,
  caption,
  onReplace,
  onRemove,
  onClose,
}: {
  photoKey: string;
  caption: string;
  onReplace: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  // Load the blob and expose it as an object URL for <img>; revoke on change.
  useEffect(() => {
    let objectUrl: string | null = null;
    let alive = true;
    getPhoto(photoKey).then((blob) => {
      if (!alive || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoKey]);

  return (
    <dialog
      ref={dialogRef}
      className="ht-photo-viewer"
      aria-label={`Photo for ${caption}`}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialogRef.current?.close(); // backdrop
      }}
    >
      <figure className="ht-print">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob URL, not optimizable
          <img src={url} alt={`Photo for ${caption}`} />
        ) : (
          <div className="ht-print-loading" />
        )}
        <figcaption>{caption}</figcaption>
      </figure>

      <div className="ht-photo-actions">
        {confirming ? (
          <>
            <span>Remove this photo?</span>
            <button type="button" className="is-danger" onClick={onRemove}>
              remove
            </button>
            <button type="button" onClick={() => setConfirming(false)}>
              cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onReplace}>
              replace
            </button>
            <button type="button" onClick={() => setConfirming(true)}>
              remove
            </button>
            <button type="button" onClick={() => dialogRef.current?.close()}>
              close
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
