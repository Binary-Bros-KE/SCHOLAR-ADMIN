import { useEffect, useState, type FormEvent } from "react";
import { Brand } from "./components/Brand";
import { Platform, platformTabNames } from "./features/Platform";
import { AccountRecovery } from "./features/AccountRecovery";
import { request, errorMessage, type Session } from "./lib/api";
export default function App() {
  const [section, setSection] = useState("monitoring");
  const [session, setSession] = useState<Session | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [booting, setBooting] = useState(true);
  async function load() {
    setSession(await request<Session>("/admin/session"));
  }
  useEffect(() => {
    void load()
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setBooting(false));
  }, []);
  useEffect(() => {
    const channel = new BroadcastChannel("scholar-platform-auth");
    channel.onmessage = () => {
      setSession(null);
      setBooting(true);
      void load()
        .catch((e) => setError(errorMessage(e)))
        .finally(() => setBooting(false));
    };
    return () => channel.close();
  }, []);
  function announce() {
    const c = new BroadcastChannel("scholar-platform-auth");
    c.postMessage("changed");
    c.close();
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = e.currentTarget,
      d = new FormData(form);
    try {
      await request("/admin/auth/login", {
        method: "POST",
        body: { email: d.get("email"), password: d.get("password") },
      });
      form.reset();
      await load();
      announce();
    } catch (e) {
      setError(errorMessage(e));
      (form.elements.namedItem("password") as HTMLInputElement).value = "";
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError("");
    setSession(null);
    try {
      await request("/admin/auth/logout", {
        method: "POST",
        csrf: session?.csrfToken,
      });
      setSession({ authenticated: false });
      announce();
    } catch (e) {
      setError(errorMessage(e));
      await load().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  if (booting)
    return (
      <main className="choice-page">
        <Brand />
        <p role="status">Checking platform access...</p>
      </main>
    );
  if (!session?.authenticated)
    return (
      <main className="choice-page">
        <Brand />
        <section className="panel institution-feature platform-signin">
          <nav className="control-breadcrumb" aria-label="Current section">
            <span>Scholar control panel</span>
            <span aria-hidden="true">/</span>
            <strong aria-current="page">{platformTabNames[section]}</strong>
          </nav>
          <h1>Platform sign in</h1>
          <p>
            For authorized platform operators. Institution accounts sign in
            through the institution application.
          </p>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <form onSubmit={login} aria-label="Platform sign in">
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                disabled={busy}
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                disabled={busy}
              />
            </label>
            <button disabled={busy}>
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>
          <AccountRecovery />
        </section>
      </main>
    );
  return (
    <main className="platform-shell platform-app">
      <header className="platform-header">
        <span className="eyebrow">SCHOLAR CONTROL PANEL</span>
        <div>
          <span>{session.user?.name}</span>
          <button className="secondary" disabled={busy} onClick={logout}>
            Sign out of control panel
          </button>
        </div>
      </header>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <Platform
        section={section}
        onSectionChange={setSection}
        csrf={session.csrfToken!}
        onAccessDenied={() => {
          setSession(null);
          void load().catch((e) => {
            setSession({ authenticated: false });
            setError(errorMessage(e));
          });
        }}
      />
    </main>
  );
}
