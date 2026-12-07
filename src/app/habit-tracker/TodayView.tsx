"use client";

import { useEffect, useRef, useState } from "react";
import {
  habitKind,
  orderHabits,
  type Habit,
  type Mark,
  type Marks,
} from "./Habits";
import { HabitIcon } from "./icons";
import { PhotoViewer } from "./Photos";
import ThemeToggle from "./ThemeToggle";
import { deletePhoto, photoDays, photoKey, savePhoto } from "./photoStore";
import {
  SLEEP_MAX,
  SLEEP_MIN,
  clampHours,
  load,
  loadHabits,
  monthInfo,
  save,
  storageKey,
  toIndex,
  type Notes,
  type Sleep,
} from "./store";

/* ─────────────────────────────────────────────────────────────
   Phone view: today only. Nothing from other days is shown or editable.
   Reads/writes the same storage as the month grid.
   ───────────────────────────────────────────────────────────── */

export default function TodayView({ now }: { now: Date }) {
  const month = monthInfo(toIndex(now.getFullYear(), now.getMonth()), now);
  const day = now.getDate();
  const d = String(day);

  const notesKey = storageKey("notes", month);
  const sleepKey = storageKey("sleep", month);
  const marksKey = storageKey("marks", month);
  const [notes, setNotes] = useState<Notes>(() => load<string>(notesKey));
  const [sleep, setSleep] = useState<Sleep>(() => load<number>(sleepKey));
  const [marks, setMarks] = useState<Marks>(() =>
    load<Marks[string]>(marksKey),
  );
  const [habits] = useState<Habit[]>(() => orderHabits(loadHabits()));

  // Generic "update today's value in a per-month record and persist it".
  function update<T>(
    setter: React.Dispatch<React.SetStateAction<Record<string, T>>>,
    key: string,
    value: T | null,
  ) {
    setter((prev) => {
      const next = { ...prev };
      if (value === null) delete next[d];
      else next[d] = value;
      save(key, next);
      return next;
    });
  }

  const setHabit = (id: string, value: Mark | number | null) =>
    setMarks((prev) => {
      const forHabit = { ...(prev[id] ?? {}) };
      if (value === null) delete forHabit[d];
      else forHabit[d] = value;
      const next = { ...prev, [id]: forHabit };
      save(marksKey, next);
      return next;
    });

  if (day < month.editableFrom) {
    return (
      <div className="tv-page">
        <p className="tv-empty">Tracking hasn&rsquo;t started yet.</p>
      </div>
    );
  }

  return (
    <div className="tv-page">
      <header className="tv-header">
        <h1>
          {now.toLocaleString("en-US", { weekday: "long" })}
          <span>
            {now.toLocaleString("en-US", { month: "long", day: "numeric" })}
          </span>
        </h1>
        <div className="tv-header-side">
          <time dateTime={now.toISOString()}>
            {now.toLocaleString("en-US", {
              hour: "numeric",
              minute: "2-digit",
            })}
          </time>
          <ThemeToggle />
        </div>
      </header>

      <section className="tv-section">
        <label htmlFor="tv-memory" className="tv-label">
          today
        </label>
        <textarea
          id="tv-memory"
          className="tv-memory"
          value={notes[d] ?? ""}
          onChange={(e) => update(setNotes, notesKey, e.target.value || null)}
          rows={4}
          placeholder="what happened today?"
        />
        <TodayPhoto
          year={month.year}
          month={month.month}
          day={day}
          label={month.label}
        />
      </section>

      <section className="tv-section">
        <span className="tv-label" id="tv-sleep-label">
          sleep last night
        </span>
        <SleepInput
          value={sleep[d]}
          onChange={(h) => update(setSleep, sleepKey, h)}
        />
      </section>

      {habits.length > 0 && (
        <section className="tv-section">
          <span className="tv-label">habits</span>
          <ul className="tv-habits">
            {habits.map((h) => {
              const v = marks[h.id]?.[d];
              return (
                <li key={h.id} className="tv-habit">
                  <span className="tv-habit-name">
                    {habitKind(h) !== "track" && <HabitIcon name={h.icon} />}
                    {h.title}
                  </span>
                  {habitKind(h) === "track" ? (
                    <NumberInput
                      label={h.title}
                      value={typeof v === "number" ? v : undefined}
                      onCommit={(n) => setHabit(h.id, n)}
                    />
                  ) : (
                    <MarkButtons
                      title={h.title}
                      start={habitKind(h) === "start"}
                      mark={typeof v === "number" ? undefined : v}
                      onChange={(m) => setHabit(h.id, m ?? null)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ✓ / ✗ pair. Tap one to set it; tap the selected one again to clear. */
function MarkButtons({
  title,
  start,
  mark,
  onChange,
}: {
  title: string;
  start: boolean;
  mark: Mark | undefined;
  onChange: (m: Mark | undefined) => void;
}) {
  const btn = (m: Mark) => {
    const good = (m === "done") === start; // green when it's the outcome you want
    const on = mark === m;
    return (
      <button
        type="button"
        className={`tv-mark${on ? (good ? " is-good" : " is-bad") : ""}`}
        aria-pressed={on}
        aria-label={`${title}: ${m === "done" ? "check" : "X"}`}
        onClick={() => onChange(on ? undefined : m)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {m === "done" ? (
            <polyline points="5,12.5 10,17.5 19,7" />
          ) : (
            <>
              <line x1="6.5" y1="6.5" x2="17.5" y2="17.5" />
              <line x1="17.5" y1="6.5" x2="6.5" y2="17.5" />
            </>
          )}
        </svg>
      </button>
    );
  };
  return (
    <div className="tv-marks" role="group" aria-label={title}>
      {btn("done")}
      {btn("missed")}
    </div>
  );
}

/* Number entry for tracking habits; saves on blur / Enter. */
function NumberInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number | undefined;
  onCommit: (n: number | null) => void;
}) {
  const shown = value === undefined ? "" : String(value);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const t = draft.trim();
    const n = Number(t);
    if (t === "" || t === "-" || t === ".") onCommit(null);
    else if (Number.isFinite(n)) onCommit(n);
    setDraft(null);
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      className="tv-number"
      value={draft ?? shown}
      onFocus={() => setDraft(shown)}
      onChange={(e) => {
        if (/^-?\d*\.?\d*$/.test(e.target.value)) setDraft(e.target.value);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      placeholder="—"
      aria-label={label}
    />
  );
}

/* Sleep: a "log" button until set, then a 15-minute-step slider + clear. */
function SleepInput({
  value,
  onChange,
}: {
  value: number | undefined;
  onChange: (h: number | null) => void;
}) {
  if (value === undefined) {
    return (
      <button type="button" className="tv-pill" onClick={() => onChange(7)}>
        + log sleep
      </button>
    );
  }
  const h = Math.floor(value);
  const m = Math.round((value - h) * 60);
  return (
    <div className="tv-sleep">
      <output className="tv-sleep-value" aria-live="polite">
        {h}h{m ? ` ${m}m` : ""}
      </output>
      <input
        type="range"
        min={SLEEP_MIN}
        max={SLEEP_MAX}
        step={0.25}
        value={value}
        onChange={(e) => onChange(clampHours(Number(e.target.value)))}
        aria-labelledby="tv-sleep-label"
      />
      <div className="tv-sleep-scale" aria-hidden="true">
        <span>{SLEEP_MIN}</span>
        <span>{SLEEP_MAX}</span>
      </div>
      <button type="button" className="tv-link" onClick={() => onChange(null)}>
        clear
      </button>
    </div>
  );
}

/* Today's photo: add (camera or library on phones) or view it. */
function TodayPhoto({
  year,
  month,
  day,
  label,
}: {
  year: number;
  month: number;
  day: number;
  label: string;
}) {
  const key = photoKey(year, month, day);
  const [has, setHas] = useState(false);
  const [viewing, setViewing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    photoDays(year, month)
      .then((days) => alive && setHas(days.includes(day)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [year, month, day]);

  const onPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      await savePhoto(key, file);
      setHas(true);
      setViewing(true);
    } catch (err) {
      console.error("Could not save photo", err);
    }
  };

  const monthName = label.split(" ")[0];
  return (
    <>
      <button
        type="button"
        className="tv-pill"
        onClick={() => (has ? setViewing(true) : fileRef.current?.click())}
      >
        {has ? "view photo" : "+ add photo"}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={onPicked}
        hidden
      />
      {viewing && (
        <PhotoViewer
          photoKey={key}
          caption={`${monthName} ${day}, ${year}`}
          onReplace={() => {
            setViewing(false);
            fileRef.current?.click();
          }}
          onRemove={async () => {
            await deletePhoto(key).catch(() => {});
            setHas(false);
            setViewing(false);
          }}
          onClose={() => setViewing(false)}
        />
      )}
    </>
  );
}
