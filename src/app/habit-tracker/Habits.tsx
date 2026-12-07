"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { HabitIcon, ICON_NAMES } from "./icons";

/* ─────────────────────────────────────────────────────────────
   Custom habit columns.

   • Habits (title, description, icon) are shared across months.
   • Each day's mark is per month: empty → done (✓) → missed (✗) → empty.
   ───────────────────────────────────────────────────────────── */

export type Habit = {
  id: string;
  title: string;
  description: string;
  icon: string;
  // "start": building the habit (✓ good). "stop": quitting it (✗ good).
  // Missing on habits saved before this existed -> treated as "start".
  kind?: HabitKind;
};
export type HabitKind = "start" | "stop";

export const habitKind = (h: Habit): HabitKind => h.kind ?? "start";

// Starting habits first, then stopping; each group keeps the order added.
export const orderHabits = (habits: Habit[]) => [
  ...habits.filter((h) => habitKind(h) === "start"),
  ...habits.filter((h) => habitKind(h) === "stop"),
];
export type Mark = "done" | "missed";
export type Marks = Record<string, Record<string, Mark>>; // habitId -> day -> mark

export const HABIT_ICONS = ICON_NAMES;

export const nextMark = (m: Mark | undefined): Mark | undefined =>
  m === undefined ? "done" : m === "done" ? "missed" : undefined;

/* ── Column header: icon; hover shows the title, click shows the description ── */
export function HabitHeader({
  habit,
  open,
  onToggle,
  onClose,
  onRemove,
}: {
  habit: Habit;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onRemove: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [confirming, setConfirming] = useState(false);

  // Close the description on an outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div className="ht-habit-head" ref={wrapRef}>
      <button
        type="button"
        className="ht-habit-icon"
        onClick={() => {
          setConfirming(false);
          onToggle();
        }}
        aria-expanded={open}
        aria-label={habit.title}
      >
        <HabitIcon name={habit.icon} />
      </button>
      {!open && (
        <span className="ht-habit-tip" aria-hidden="true">
          {habit.title}
        </span>
      )}
      {open && (
        <div className="ht-habit-pop" role="dialog" aria-label={habit.title}>
          <p className="ht-habit-pop-title">
            <HabitIcon name={habit.icon} />
            {habit.title}
            <span className={`ht-kind-tag is-${habitKind(habit)}`}>
              {habitKind(habit) === "start" ? "starting" : "stopping"}
            </span>
          </p>
          {habit.description ? (
            <p className="ht-habit-pop-desc">{habit.description}</p>
          ) : (
            <p className="ht-habit-pop-desc is-empty">No description.</p>
          )}
          <div className="ht-habit-pop-actions">
            {confirming ? (
              <>
                <span>Remove this habit and its checks?</span>
                <button type="button" className="is-danger" onClick={onRemove}>
                  remove
                </button>
                <button type="button" onClick={() => setConfirming(false)}>
                  cancel
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)}>
                remove habit
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── One day's cell: click cycles empty → ✓ → ✗ → empty ── */
export function HabitCell({
  label,
  kind,
  mark,
  disabled,
  onCycle,
}: {
  label: string;
  kind: HabitKind;
  mark: Mark | undefined;
  disabled: boolean;
  onCycle: () => void;
}) {
  const state = mark === "done" ? "check" : mark === "missed" ? "X" : "not set";
  // Green when the mark is the outcome you want: ✓ for starting, ✗ for stopping.
  const tone =
    mark === undefined
      ? ""
      : (mark === "done") === (kind === "start")
        ? " is-good"
        : " is-bad";
  return (
    <button
      type="button"
      className={`ht-habit-cell${tone}`}
      onClick={onCycle}
      disabled={disabled}
      aria-label={`${label}: ${state}`}
    >
      {mark === "done" && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polyline points="5,12.5 10,17.5 19,7" />
        </svg>
      )}
      {mark === "missed" && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <line x1="6.5" y1="6.5" x2="17.5" y2="17.5" />
          <line x1="17.5" y1="6.5" x2="6.5" y2="17.5" />
        </svg>
      )}
    </button>
  );
}

/* ── "+ habit" button and its form (title, description, icon) ── */
export function AddHabit({ onAdd }: { onAdd: (h: Omit<Habit, "id">) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState<string>(HABIT_ICONS[0]);
  const [kind, setKind] = useState<HabitKind>("start");

  const close = () => dialogRef.current?.close();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    onAdd({ title: t, description: description.trim(), icon, kind });
    setTitle("");
    setDescription("");
    setIcon(HABIT_ICONS[0]);
    setKind("start");
    close();
  };

  return (
    <>
      <button
        type="button"
        className="ht-add-habit"
        onClick={() => dialogRef.current?.showModal()}
      >
        + habit
      </button>

      <dialog
        ref={dialogRef}
        className="ht-dialog"
        aria-labelledby="ht-dialog-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // click on backdrop
        }}
      >
        <form onSubmit={submit}>
          <h2 id="ht-dialog-title">New habit</h2>

          <label className="ht-field">
            <span>Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              required
              autoFocus
            />
          </label>

          <label className="ht-field">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </label>

          <fieldset className="ht-field">
            <legend>This habit is something I&rsquo;m…</legend>
            <div className="ht-kind-toggle">
              {(["start", "stop"] as const).map((k) => (
                <label key={k} className={k === kind ? "is-selected" : ""}>
                  <input
                    type="radio"
                    name="habit-kind"
                    value={k}
                    checked={k === kind}
                    onChange={() => setKind(k)}
                    className="sr-only"
                  />
                  {k === "start" ? "starting" : "stopping"}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="ht-field">
            <legend>Icon</legend>
            <div className="ht-icon-grid">
              {HABIT_ICONS.map((ic) => (
                <label
                  key={ic}
                  className={`ht-icon-opt${ic === icon ? " is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="habit-icon"
                    value={ic}
                    checked={ic === icon}
                    onChange={() => setIcon(ic)}
                    className="sr-only"
                  />
                  <HabitIcon name={ic} />
                  <span className="sr-only">{ic}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="ht-dialog-actions">
            <button type="button" onClick={close}>
              cancel
            </button>
            <button
              type="submit"
              className="is-primary"
              disabled={!title.trim()}
            >
              add
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
