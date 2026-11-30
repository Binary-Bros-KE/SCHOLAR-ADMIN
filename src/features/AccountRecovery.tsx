import { useState, type FormEvent } from "react";
import { request, errorMessage } from "../lib/api";
export function AccountRecovery() {
  const [mode, setMode] = useState<"request" | "reset" | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(
        "/admin/auth/" + (mode === "request" ? "request-recovery" : "recover"),
        {
          method: "POST",
          body:
            mode === "request"
              ? { email: d.get("email") }
              : { recoveryToken: d.get("token"), password: d.get("password") },
        },
      );
      f.reset();
      setNotice(
        mode === "request"
          ? "If this account exists, recovery instructions have been queued for delivery."
          : "Password reset. Sign in with your new password and authenticator.",
      );
      setMode(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="entry-access">
      <div className="feature-actions">
        {[
          ["request", "Forgot password"],
          ["reset", "Use recovery token"],
        ].map(([key, label]) => (
          <button
            className="text-button"
            key={key}
            disabled={busy}
            onClick={() => {
              setMode(key as "request" | "reset");
              setError("");
              setNotice("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {mode && (
        <form onSubmit={submit} aria-label="Platform password recovery">
          <p>
            Local development captures messages in the server's private inbox.
            Use your recovery token to set a new password and sign in.
          </p>
          {mode === "request" ? (
            <label>
              Recovery email
              <input name="email" type="email" autoComplete="email" required />
            </label>
          ) : (
            <>
              <label>
                Recovery token
                <input
                  name="token"
                  type="password"
                  autoComplete="off"
                  required
                />
              </label>
              <label>
                New password
                <input
                  name="password"
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  required
                />
              </label>
            </>
          )}
          <button disabled={busy}>
            {busy
              ? "Confirming..."
              : mode === "request"
                ? "Request recovery"
                : "Reset password"}
          </button>
        </form>
      )}
    </section>
  );
}
