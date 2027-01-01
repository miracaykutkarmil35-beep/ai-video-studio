"use client";
import { useActionState } from "react";
import { signIn } from "@/lib/actions";

export const LoginForm = () => {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="stack">
      <label htmlFor="password" className="note" style={{ margin: 0 }}>
        Parola
      </label>
      <input
        id="password"
        name="password"
        type="password"
        className="input"
        autoComplete="current-password"
        required
        autoFocus
      />
      {state?.error ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className="btn primary" disabled={pending}>
        {pending ? "Kontrol ediliyor…" : "Giriş yap"}
      </button>
    </form>
  );
};
