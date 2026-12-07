import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AUTH_COOKIE, isValidSession } from "./auth";
import HabitTracker from "./HabitTracker";
import PasswordForm from "./PasswordForm";

export const metadata: Metadata = {
  title: "Habit Tracker · Harshul Basava",
  robots: { index: false, follow: false },
};

export default async function HabitTrackerPage() {
  const session = (await cookies()).get(AUTH_COOKIE)?.value;

  return (
    // .ht-theme carries the tracker's icy color scheme (see globals.css).
    <div className="ht-theme">
      <div className="ht-bg" aria-hidden="true" />
      {isValidSession(session) ? <HabitTracker /> : <PasswordForm />}
    </div>
  );
}
