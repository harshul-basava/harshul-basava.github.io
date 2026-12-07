import { useEffect, useState } from "react";
import type { Habit } from "./Habits";
import { markDirty } from "./sync";

/* Shared date math and localStorage helpers for the month grid and the
   phone "today" view, so both read and write the same data. */

export type MonthInfo = {
  year: number;
  month: number; // 0-11
  days: number;
  today: number | null; // day to highlight, only when this is the current month
  editableFrom: number; // first day that can be edited (days before START are greyed out)
  editableThrough: number; // last day that can be edited (no future days)
  label: string;
};

export type Notes = Record<string, string>; // day number -> note

// The day tracking started. Earlier days are greyed out (not "empty"), and the
// back arrow stops at this month.
export const START = { year: 2026, month: 11, day: 6 }; // December 6, 2026

// Months as a single counter so stepping across years is simple arithmetic.
export const toIndex = (year: number, month: number) => year * 12 + month;

export function monthInfo(index: number, now: Date): MonthInfo {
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
export function useNow(intervalMs = 5000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export type Sleep = Record<string, number>; // day number -> hours slept the night before

// Sleep axis: 1 through 10 hours, one column per hour (labels sit at column
// centers). The 1-hour position carries the vertical axis line.
export const SLEEP_MIN = 1;
export const SLEEP_MAX = 10;
export const SLEEP_HOURS = Array.from(
  { length: SLEEP_MAX - SLEEP_MIN + 1 },
  (_, i) => i + SLEEP_MIN,
);
export const SLEEP_STEP = 0.05; // click precision (3 minutes); keeps quarter hours exact
export const SLEEP_KEY_STEP = 0.25; // arrow-key step (15 minutes)

export const clampHours = (h: number) =>
  Math.round(Math.min(SLEEP_MAX, Math.max(SLEEP_MIN, h)) / SLEEP_STEP) *
  SLEEP_STEP;

// Everything is kept in this browser's localStorage, one entry per kind per month.
export const storageKey = (kind: "notes" | "sleep" | "marks", m: MonthInfo) =>
  `habit-tracker:${kind}:${m.year}-${String(m.month + 1).padStart(2, "0")}`;

// The habit list itself is shared by every month.
export const HABITS_KEY = "habit-tracker:habits";

export function loadHabits(): Habit[] {
  try {
    const saved = JSON.parse(localStorage.getItem(HABITS_KEY) ?? "[]");
    return Array.isArray(saved) ? (saved as Habit[]) : [];
  } catch {
    return [];
  }
}

export function load<T>(key: string): Record<string, T> {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as Record<string, T>) : {};
  } catch {
    return {}; // Unreadable storage: start empty.
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: keep the in-memory value.
  }
  markDirty(key); // queue a push to the server
}
