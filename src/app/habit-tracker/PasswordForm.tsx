"use client";

import { useActionState } from "react";
import { unlock, type UnlockState } from "./actions";

const initialState: UnlockState = { error: null };

export default function PasswordForm() {
  const [state, action, pending] = useActionState(unlock, initialState);

  return (
    <div className="pw-gate">
      <form className="pw-form" action={action}>
        <label htmlFor="habit-password" className="sr-only">
          Password
        </label>
        <input
          id="habit-password"
          name="password"
          type="password"
          placeholder="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "habit-password-error" : undefined}
        />
        <button type="submit" disabled={pending}>
          {pending ? "…" : "enter"}
        </button>
        <p id="habit-password-error" className="pw-error" aria-live="polite">
          {state.error ?? ""}
        </p>
      </form>
    </div>
  );
}
