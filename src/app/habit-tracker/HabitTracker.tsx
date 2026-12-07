"use client";

import { useState, useSyncExternalStore } from "react";

type MonthInfo = {
  year: number;
  month: number; // 0-11
  days: number;
  today: number | null; // day to highlight, only when this is the current month
  label: string;
};

type Notes = Record<string, string>; // day number -> note

// First month the tracker covers. The back arrow stops here.
const FIRST_MONTH = { year: 2026, month: 11 }; // December 2026

// Months as a single counter so stepping across years is simple arithmetic.
const toIndex = (year: number, month: number) => year * 12 + month;

function monthInfo(index: number): MonthInfo {
  const year = Math.floor(index / 12);
  const month = index % 12;
  const now = new Date();
  const isCurrent = toIndex(now.getFullYear(), now.getMonth()) === index;
  return {
    year,
    month,
    days: new Date(year, month + 1, 0).getDate(),
    today: isCurrent ? now.getDate() : null,
    label: new Date(year, month, 1).toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    }),
  };
}

type Sleep = Record<string, number>; // day number -> hours slept the night before

// Sleep grid columns: 2 through 10 hours.
const SLEEP_HOURS = Array.from({ length: 9 }, (_, i) => i + 2);

// Everything is kept in this browser's localStorage, one entry per kind per month.
const storageKey = (kind: "notes" | "sleep", m: MonthInfo) =>
  `habit-tracker:${kind}:${m.year}-${String(m.month + 1).padStart(2, "0")}`;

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
  const [current] = useState(() => {
    const now = new Date();
    return toIndex(now.getFullYear(), now.getMonth());
  });
  const first = Math.min(toIndex(FIRST_MONTH.year, FIRST_MONTH.month), current);
  const [viewIndex, setViewIndex] = useState(current);
  const month = monthInfo(viewIndex);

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

  // Clicking an hour places the day's dot there; clicking the dot again clears it.
  const toggleSleep = (day: number, hours: number) => {
    setSleep((prev) => {
      const next: Sleep = { ...prev };
      if (next[String(day)] === hours) delete next[String(day)];
      else next[String(day)] = hours;
      save(sleepKey, next);
      return next;
    });
  };

  return (
    <div className="ht-grid" role="table" aria-label={`${month.label} tracker`}>
      <div className="ht-row ht-head" role="row">
        <div className="ht-day" role="columnheader" aria-label="Day" />
        {/* Visually blank; label kept for screen readers. */}
        <div className="ht-notes" role="columnheader" aria-label="Memories" />
        <div className="ht-habits" role="columnheader" aria-label="Hours of sleep">
          <div className="ht-sleep" aria-hidden="true">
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
        return (
          <div
            key={day}
            className={`ht-row${day === month.today ? " ht-today" : ""}`}
            role="row"
          >
            <div className="ht-day" role="rowheader">
              {day}
            </div>
            <div className="ht-notes" role="cell">
              <input
                type="text"
                value={notes[String(day)] ?? ""}
                onChange={(e) => updateNote(day, e.target.value)}
                aria-label={`Memories for ${monthName} ${day}`}
                spellCheck
              />
            </div>
            <div className="ht-habits" role="cell">
              <div
                className="ht-sleep"
                role="group"
                aria-label={`Sleep the night before ${monthName} ${day}`}
              >
                {SLEEP_HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`ht-sleep-cell${slept === h ? " is-set" : ""}`}
                    onClick={() => toggleSleep(day, h)}
                    aria-pressed={slept === h}
                    aria-label={`${h} hours`}
                  >
                    <span className="ht-dot" aria-hidden="true" />
                  </button>
                ))}
              </div>
              {/* Room for more habit columns to the right. */}
            </div>
          </div>
        );
      })}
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
      <polyline points={direction === "left" ? "15,5 8,12 15,19" : "9,5 16,12 9,19"} />
    </svg>
  );
}
