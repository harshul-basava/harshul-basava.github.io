"use client";

import { useState, useSyncExternalStore } from "react";

type MonthInfo = { year: number; month: number; days: number; today: number; label: string };

type Notes = Record<string, string>; // day number -> note

function currentMonth(): MonthInfo {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  return {
    year,
    month,
    days: new Date(year, month + 1, 0).getDate(),
    today: now.getDate(),
    label: now.toLocaleString("en-US", { month: "long", year: "numeric" }),
  };
}

// Notes are kept in this browser's localStorage, one entry per month.
const storageKey = (m: MonthInfo) =>
  `habit-tracker:notes:${m.year}-${String(m.month + 1).padStart(2, "0")}`;

function loadNotes(m: MonthInfo): Notes {
  try {
    const saved = localStorage.getItem(storageKey(m));
    return saved ? (JSON.parse(saved) as Notes) : {};
  } catch {
    return {}; // Unreadable storage: start empty.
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
  const [month] = useState<MonthInfo>(currentMonth);
  const [notes, setNotes] = useState<Notes>(() => loadNotes(month));

  const updateNote = (day: number, text: string) => {
    setNotes((prev) => {
      const next: Notes = { ...prev };
      if (text) next[String(day)] = text;
      else delete next[String(day)];
      try {
        localStorage.setItem(storageKey(month), JSON.stringify(next));
      } catch {
        // Storage full or blocked: keep the in-memory value.
      }
      return next;
    });
  };


  return (
    <div className="ht-page">
      <h1 className="ht-title">{month.label}</h1>

      <div className="ht-grid" role="table" aria-label={`${month.label} tracker`}>
        <div className="ht-row ht-head" role="row">
          <div className="ht-day" role="columnheader" aria-label="Day" />
          {/* Visually blank; label kept for screen readers. */}
          <div className="ht-notes" role="columnheader" aria-label="Memories" />
          <div className="ht-habits" role="columnheader" />
        </div>

        {Array.from({ length: month.days }, (_, i) => i + 1).map((day) => (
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
                aria-label={`Memories for ${month.label.split(" ")[0]} ${day}`}
                spellCheck
              />
            </div>
            {/* Habit columns go here (to be designed). */}
            <div className="ht-habits" role="cell" />
          </div>
        ))}
      </div>
    </div>
  );
}
