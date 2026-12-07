"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  AddHabit,
  HabitCell,
  HabitHeader,
  habitKind,
  nextMark,
  orderHabits,
  TrackCell,
  type Habit,
  type Mark,
  type Marks,
} from "./Habits";
import NoteViewer from "./NoteViewer";
import { PhotoButton, PhotoViewer } from "./Photos";
import { deletePhoto, photoDays, photoKey, savePhoto } from "./photoStore";

type MonthInfo = {
  year: number;
  month: number; // 0-11
  days: number;
  today: number | null; // day to highlight, only when this is the current month
  editableFrom: number; // first day that can be edited (days before START are greyed out)
  editableThrough: number; // last day that can be edited (no future days)
  label: string;
};

type Notes = Record<string, string>; // day number -> note

// The day tracking started. Earlier days are greyed out (not "empty"), and the
// back arrow stops at this month.
const START = { year: 2026, month: 11, day: 6 }; // December 6, 2026

// Months as a single counter so stepping across years is simple arithmetic.
const toIndex = (year: number, month: number) => year * 12 + month;

function monthInfo(index: number, now: Date): MonthInfo {
  const year = Math.floor(index / 12);
  const month = index % 12;
  const days = new Date(year, month + 1, 0).getDate();
  const current = toIndex(now.getFullYear(), now.getMonth());
  const startIndex = toIndex(START.year, START.month);
  return {
    year,
    month,
    days,
    today: index === current ? now.getDate() : null,
    editableFrom:
      index < startIndex ? days + 1 : index === startIndex ? START.day : 1,
    editableThrough:
      index < current ? days : index === current ? now.getDate() : 0,
    label: new Date(year, month, 1).toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    }),
  };
}

// Current time, refreshed every few seconds so the clock, "today", and the
// future-day lock stay right if the page is left open (e.g. past midnight).
function useNow(intervalMs = 5000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

type Sleep = Record<string, number>; // day number -> hours slept the night before

// Sleep axis: 1 through 10 hours, one column per hour (labels sit at column
// centers). The 1-hour position carries the vertical axis line.
const SLEEP_MIN = 1;
const SLEEP_MAX = 10;
const SLEEP_HOURS = Array.from(
  { length: SLEEP_MAX - SLEEP_MIN + 1 },
  (_, i) => i + SLEEP_MIN,
);
const SLEEP_STEP = 0.05; // click precision (3 minutes); keeps quarter hours exact
const SLEEP_KEY_STEP = 0.25; // arrow-key step (15 minutes)

const clampHours = (h: number) =>
  Math.round(Math.min(SLEEP_MAX, Math.max(SLEEP_MIN, h)) / SLEEP_STEP) *
  SLEEP_STEP;

// Everything is kept in this browser's localStorage, one entry per kind per month.
const storageKey = (kind: "notes" | "sleep" | "marks", m: MonthInfo) =>
  `habit-tracker:${kind}:${m.year}-${String(m.month + 1).padStart(2, "0")}`;

// The habit list itself is shared by every month.
const HABITS_KEY = "habit-tracker:habits";

function loadHabits(): Habit[] {
  try {
    const saved = localStorage.getItem(HABITS_KEY);
    return saved ? (JSON.parse(saved) as Habit[]) : [];
  } catch {
    return [];
  }
}

function load<T>(key: string): Record<string, T> {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as Record<string, T>) : {};
  } catch {
    return {}; // Unreadable storage: start empty.
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: keep the in-memory value.
  }
}

const subscribeNoop = () => () => {};

// Render only in the browser so the month/today come from the viewer's clock
// and time zone (not the server's), and notes can load from localStorage.
export default function HabitTracker() {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  return isClient ? <Tracker /> : null;
}

function Tracker() {
  const now = useNow();
  const current = toIndex(now.getFullYear(), now.getMonth());
  const first = Math.min(toIndex(START.year, START.month), current);
  const [viewIndex, setViewIndex] = useState(current);
  const month = monthInfo(viewIndex, now);

  const canGoBack = viewIndex > first;
  const canGoForward = viewIndex < current; // no months that haven't happened yet

  return (
    <div className="ht-page">
      <div className="ht-header">
        <button
          type="button"
          className="ht-arrow"
          onClick={() => setViewIndex((i) => i - 1)}
          disabled={!canGoBack}
          aria-label="Previous month"
        >
          <Chevron direction="left" />
        </button>
        <h1 className="ht-title" aria-live="polite">
          {month.label}
        </h1>
        <button
          type="button"
          className="ht-arrow"
          onClick={() => setViewIndex((i) => i + 1)}
          disabled={!canGoForward}
          aria-label="Next month"
        >
          <Chevron direction="right" />
        </button>
        <time className="ht-now" dateTime={now.toISOString()}>
          {now.toLocaleString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
          {" · "}
          {now.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" })}
        </time>
      </div>

      {/* Keyed by month so each month loads its own notes fresh. */}
      <MonthGrid key={viewIndex} month={month} />
    </div>
  );
}

function MonthGrid({ month }: { month: MonthInfo }) {
  const notesKey = storageKey("notes", month);
  const sleepKey = storageKey("sleep", month);
  const [notes, setNotes] = useState<Notes>(() => load<string>(notesKey));
  const [sleep, setSleep] = useState<Sleep>(() => load<number>(sleepKey));
  const marksKey = storageKey("marks", month);
  const [habits, setHabits] = useState<Habit[]>(loadHabits);
  const orderedHabits = orderHabits(habits);
  const [marks, setMarks] = useState<Marks>(() =>
    load<Marks[string]>(marksKey),
  );
  const [openHabit, setOpenHabit] = useState<string | null>(null);
  const [viewingDay, setViewingDay] = useState<number | null>(null); // past day's memory in the viewer

  // Photos: which days have one (loaded from IndexedDB), and which is open.
  const [photos, setPhotos] = useState<Set<number>>(() => new Set());
  const [viewingPhoto, setViewingPhoto] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadDay = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    photoDays(month.year, month.month)
      .then((days) => alive && setPhotos(new Set(days)))
      .catch(() => {}); // storage unavailable: no photos shown
    return () => {
      alive = false;
    };
  }, [month.year, month.month]);

  const pickPhoto = (day: number) => {
    uploadDay.current = day;
    fileRef.current?.click();
  };

  const onFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const day = uploadDay.current;
    e.target.value = ""; // allow picking the same file again later
    if (!file || day === null) return;
    try {
      await savePhoto(photoKey(month.year, month.month, day), file);
      setPhotos((prev) => new Set(prev).add(day));
      setViewingPhoto(day); // show what was just added
    } catch (err) {
      console.error("Could not save photo", err);
    }
  };

  const removePhoto = async (day: number) => {
    await deletePhoto(photoKey(month.year, month.month, day)).catch(() => {});
    setPhotos((prev) => {
      const next = new Set(prev);
      next.delete(day);
      return next;
    });
    setViewingPhoto(null);
  };
  const closeHabit = useCallback(() => setOpenHabit(null), []);
  const monthName = month.label.split(" ")[0];

  const updateNote = (day: number, text: string) => {
    setNotes((prev) => {
      const next: Notes = { ...prev };
      if (text) next[String(day)] = text;
      else delete next[String(day)];
      save(notesKey, next);
      return next;
    });
  };

  const setSleepFor = (day: number, hours: number | null) => {
    setSleep((prev) => {
      const next: Sleep = { ...prev };
      if (hours === null) delete next[String(day)];
      else next[String(day)] = Number(hours.toFixed(2));
      save(sleepKey, next);
      return next;
    });
  };

  const addHabit = (h: Omit<Habit, "id">) => {
    // Make the id once, outside the updater: React may run updaters twice (dev
    // Strict Mode), and two different ids would desync state and storage.
    const id = `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setHabits((prev) => {
      const next = [...prev, { ...h, id }];
      save(HABITS_KEY, next);
      return next;
    });
  };

  // Removes the habit everywhere and its checks for this month. Other months'
  // checks for it are left in storage but no longer shown.
  const removeHabit = (id: string) => {
    setOpenHabit(null);
    setHabits((prev) => {
      const next = prev.filter((h) => h.id !== id);
      save(HABITS_KEY, next);
      return next;
    });
    setMarks((prev) => {
      const next = { ...prev };
      delete next[id];
      save(marksKey, next);
      return next;
    });
  };

  const setTracked = (habitId: string, day: number, n: number | null) => {
    setMarks((prev) => {
      const forHabit = { ...(prev[habitId] ?? {}) };
      if (n === null) delete forHabit[String(day)];
      else forHabit[String(day)] = n;
      const next = { ...prev, [habitId]: forHabit };
      save(marksKey, next);
      return next;
    });
  };

  const cycleMark = (habitId: string, day: number) => {
    setMarks((prev) => {
      const forHabit = { ...(prev[habitId] ?? {}) };
      const cur = forHabit[String(day)];
      const m = nextMark(typeof cur === "number" ? undefined : cur);
      if (m) forHabit[String(day)] = m;
      else delete forHabit[String(day)];
      const next = { ...prev, [habitId]: forHabit };
      save(marksKey, next);
      return next;
    });
  };

  // The header axis; today's hover guide line is drawn up to its bottom edge.
  const axisRef = useRef<HTMLDivElement>(null);

  return (
    <div className="ht-grid" role="table" aria-label={`${month.label} tracker`}>
      <div className="ht-row ht-head" role="row">
        <div className="ht-day" role="columnheader" aria-label="Day" />
        {/* Visually blank; label kept for screen readers. */}
        <div className="ht-notes" role="columnheader" aria-label="Memories" />
        <div className="ht-photo" role="columnheader" aria-label="Photo" />
        <div
          className="ht-habits"
          role="columnheader"
          aria-label="Habits and hours of sleep"
        >
          <div className="ht-habit-cols">
            {orderedHabits.map((h) => (
              <HabitHeader
                key={h.id}
                habit={h}
                open={openHabit === h.id}
                onToggle={() => setOpenHabit((o) => (o === h.id ? null : h.id))}
                onClose={closeHabit}
                onRemove={() => removeHabit(h.id)}
              />
            ))}
          </div>
          <div className="ht-habit-free">
            <AddHabit onAdd={addHabit} />
          </div>
          <div className="ht-sleep" aria-hidden="true" ref={axisRef}>
            {SLEEP_HOURS.map((h) => (
              <span key={h} className="ht-sleep-label">
                {h}
              </span>
            ))}
          </div>
        </div>
      </div>

      {Array.from({ length: month.days }, (_, i) => i + 1).map((day) => {
        const slept = sleep[String(day)];
        const future = day > month.editableThrough; // read-only until that day comes
        const beforeStart = day < month.editableFrom; // before tracking began
        const locked = future || beforeStart;
        const past = !locked && day !== month.today; // earlier, editable days open in the viewer
        const note = notes[String(day)] ?? "";
        return (
          <div
            key={day}
            className={`ht-row${day === month.today ? " ht-today" : ""}${future ? " is-future" : ""}${beforeStart ? " is-before-start" : ""}`}
            role="row"
          >
            <div className="ht-day" role="rowheader">
              {day}
            </div>
            <div className="ht-notes" role="cell">
              {past ? (
                // One-line preview; click to see (and edit) the full entry.
                <button
                  type="button"
                  className="ht-note-preview"
                  onClick={() => setViewingDay(day)}
                  aria-label={`Memories for ${monthName} ${day}${note ? "" : " (empty)"}: open`}
                >
                  {note}
                </button>
              ) : (
                <input
                  type="text"
                  value={note}
                  onChange={(e) => updateNote(day, e.target.value)}
                  disabled={locked}
                  aria-label={`Memories for ${monthName} ${day}`}
                  spellCheck
                />
              )}
            </div>
            <div className="ht-photo" role="cell">
              <PhotoButton
                label={`${monthName} ${day}`}
                hasPhoto={photos.has(day)}
                disabled={locked}
                onUpload={() => pickPhoto(day)}
                onView={() => setViewingPhoto(day)}
              />
            </div>
            <div className="ht-habits" role="cell">
              <div className="ht-habit-cols">
                {orderedHabits.map((h) =>
                  habitKind(h) === "track" ? (
                    <TrackCell
                      key={h.id}
                      label={`${h.title}, ${monthName} ${day}`}
                      value={
                        typeof marks[h.id]?.[String(day)] === "number"
                          ? (marks[h.id][String(day)] as number)
                          : undefined
                      }
                      disabled={locked}
                      onCommit={(n) => setTracked(h.id, day, n)}
                    />
                  ) : (
                    <HabitCell
                      key={h.id}
                      label={`${h.title}, ${monthName} ${day}`}
                      kind={habitKind(h)}
                      mark={
                        typeof marks[h.id]?.[String(day)] === "number"
                          ? undefined
                          : (marks[h.id]?.[String(day)] as Mark | undefined)
                      }
                      disabled={locked}
                      onCycle={() => cycleMark(h.id, day)}
                    />
                  ),
                )}
              </div>
              <div className="ht-habit-free" />
              <SleepTrack
                label={`Hours of sleep the night before ${monthName} ${day}`}
                value={slept}
                showGuide={day === month.today}
                disabled={locked}
                axisRef={axisRef}
                onChange={(h) => setSleepFor(day, h)}
              />
            </div>
          </div>
        );
      })}

      {/* One hidden picker shared by every day's photo button. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={onFilePicked}
        hidden
      />

      {viewingPhoto !== null && (
        <PhotoViewer
          key={viewingPhoto}
          photoKey={photoKey(month.year, month.month, viewingPhoto)}
          caption={`${monthName} ${viewingPhoto}, ${month.year}`}
          onReplace={() => {
            const day = viewingPhoto;
            setViewingPhoto(null);
            pickPhoto(day);
          }}
          onRemove={() => removePhoto(viewingPhoto)}
          onClose={() => setViewingPhoto(null)}
        />
      )}

      {viewingDay !== null && (
        <NoteViewer
          key={viewingDay}
          title={`${monthName} ${viewingDay}`}
          text={notes[String(viewingDay)] ?? ""}
          onSave={(t) => updateNote(viewingDay, t)}
          onClose={() => setViewingDay(null)}
        />
      )}
    </div>
  );
}

// Wide (90°) chevron with a thick, sharp (mitered) stroke; colored by the button.
function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      className="ht-chevron"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.2}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      aria-hidden="true"
    >
      <polyline
        points={direction === "left" ? "15,5 8,12 15,19" : "9,5 16,12 9,19"}
      />
    </svg>
  );
}

/* One day's sleep strip: click anywhere from 1 to 10 h to place the dot there
   (click on/near the dot to clear it). When showGuide is set and no dot is
   placed, hovering shows a preview dot plus a line up to the header axis. */
function SleepTrack({
  label,
  value,
  showGuide,
  disabled,
  axisRef,
  onChange,
}: {
  label: string;
  value: number | undefined;
  showGuide: boolean;
  disabled: boolean;
  axisRef: RefObject<HTMLDivElement | null>;
  onChange: (hours: number | null) => void;
}) {
  const [hover, setHover] = useState<{
    hours: number;
    lineHeight: number;
  } | null>(null);

  // Pointer x -> hours. Hour h sits at the center of column h, matching the labels.
  const hoursAt = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const col = r.width / SLEEP_HOURS.length;
    return clampHours(SLEEP_MIN + (e.clientX - r.left - col / 2) / col);
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    let lineHeight = 0;
    const axis = axisRef.current;
    if (showGuide && axis) {
      const r = e.currentTarget.getBoundingClientRect();
      lineHeight = Math.max(
        0,
        r.top + r.height / 2 - axis.getBoundingClientRect().bottom,
      );
    }
    setHover({ hours: hoursAt(e), lineHeight });
  };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const h = hoursAt(e);
    if (value !== undefined && Math.abs(h - value) <= 0.25) onChange(null);
    else onChange(h);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const base = value ?? 7;
    const keys: Record<string, number | null> = {
      ArrowRight: base + SLEEP_KEY_STEP,
      ArrowUp: base + SLEEP_KEY_STEP,
      ArrowLeft: base - SLEEP_KEY_STEP,
      ArrowDown: base - SLEEP_KEY_STEP,
      Home: SLEEP_MIN,
      End: SLEEP_MAX,
      Delete: null,
      Backspace: null,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = keys[e.key];
    onChange(next === null ? null : clampHours(next));
  };

  // Horizontal position of an hour value: center of column h.
  const x = (h: number) =>
    `calc(var(--sleep-col) * ${(h - SLEEP_MIN + 0.5).toFixed(3)})`;
  const showPreview = hover !== null && value === undefined;

  return (
    <div
      className={`ht-sleep ht-sleep-track${disabled ? " is-disabled" : ""}`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-disabled={disabled || undefined}
      aria-valuemin={SLEEP_MIN}
      aria-valuemax={SLEEP_MAX}
      aria-valuenow={value}
      aria-valuetext={value === undefined ? "not set" : `${value} hours`}
      {...(disabled
        ? {}
        : {
            onMouseMove,
            onMouseLeave: () => setHover(null),
            onClick,
            onKeyDown,
          })}
    >
      {showPreview && showGuide && hover.lineHeight > 0 && (
        <span
          className="ht-sleep-guide"
          style={{ left: x(hover.hours), height: hover.lineHeight }}
          aria-hidden="true"
        />
      )}
      {showPreview && (
        <span
          className="ht-sleep-dot is-preview"
          style={{ left: x(hover.hours) }}
          aria-hidden="true"
        />
      )}
      {value !== undefined && (
        <span
          className="ht-sleep-dot"
          style={{ left: x(value) }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
