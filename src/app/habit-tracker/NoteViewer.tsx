"use client";

import { useEffect, useRef, useState } from "react";

/* Full view of one day's memory. Read-only by default with an "edit" button;
   an empty entry opens straight into editing. Escape, the backdrop, or
   "close" dismisses it. */
export default function NoteViewer({
  title,
  text,
  onSave,
  onClose,
}: {
  title: string;
  text: string;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<string | null>(text ? null : text); // non-null = editing

  // Opened as a modal as soon as it mounts (the parent mounts it on click).
  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }, []);

  const save = () => {
    if (draft !== null) onSave(draft.trim());
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="ht-dialog ht-note-viewer"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialogRef.current?.close(); // backdrop
      }}
    >
      <h2>{title}</h2>

      {draft === null ? (
        <p className="ht-note-full">{text}</p>
      ) : (
        <textarea
          className="ht-note-edit"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
          }}
          rows={8}
          autoFocus
          aria-label={`Edit ${title}`}
        />
      )}

      <div className="ht-dialog-actions">
        {draft === null ? (
          <>
            <button type="button" onClick={() => setDraft(text)}>
              edit
            </button>
            <button
              type="button"
              className="is-primary"
              onClick={() => dialogRef.current?.close()}
            >
              close
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => dialogRef.current?.close()}>
              cancel
            </button>
            <button type="button" className="is-primary" onClick={save}>
              save
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
