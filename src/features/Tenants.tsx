import { useEffect, useRef, useState, type FormEvent } from "react";
import { request, errorMessage, ApiError } from "../lib/api";
type Tenant = {
  id: string;
  name: string;
  slug: string;
  contact_email: string | null;
  contact_phone: string;
  owner_name: string;
  country: string;
  timezone: string;
  currency: string;
  notes: string;
  profile_version: number;
  status: string;
  lifecycle_version: number;
  plan_name: string | null;
  billing_status: string;
  ends_at: string | null;
  created_at: string;
};
type Plan = { id: string; name: string; currency: string; active: boolean };
const suggestion = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .split(/\s+/)[0]
    ?.replace(/[^a-z0-9-]/g, "")
    .slice(0, 40) ?? "";
const tenantUrl = (slug: string) =>
  ["127.0.0.1", "localhost"].includes(location.hostname)
    ? `http://${slug}.localhost:5173`
    : `https://${slug}.scholarmanagement.app`;
export function Tenants({
  csrf,
  onAccessDenied,
  revision,
}: {
  csrf: string;
  onAccessDenied: () => void;
  revision: number;
}) {
  const [rows, setRows] = useState<Tenant[]>([]),
    [detail, setDetail] = useState<Tenant | null>(null),
    [plans, setPlans] = useState<Plan[]>([]),
    [search, setSearch] = useState(""),
    [next, setNext] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [editor, setEditor] = useState<"create" | "update" | null>(null),
    [name, setName] = useState(""),
    [slug, setSlug] = useState(""),
    [slugEdited, setSlugEdited] = useState(false),
    [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (detail) window.scrollTo({ top: 0, left: 0 });
  }, [detail?.id]);
  const failure = (e: unknown) => {
    setError(errorMessage(e));
    if (e instanceof ApiError && [401, 403].includes(e.status))
      onAccessDenied();
  };
  async function load(after?: string, signal?: AbortSignal) {
    const q = new URLSearchParams({ search, ...(after ? { after } : {}) });
    const data = await request<{ rows: Tenant[]; next: string | null }>(
      "/admin/tenants?" + q,
      { signal: signal ?? AbortSignal.timeout(15000) },
    );
    setRows(data.rows);
    setNext(data.next);
  }
  useEffect(() => {
    const c = new AbortController();
    const signal=AbortSignal.any([c.signal,AbortSignal.timeout(15000)]);
    setBusy(true);
    void Promise.all([
      load(undefined, signal),
      request<{ rows: Plan[] }>("/admin/platform?section=plans", {
        signal,
      }).then((d) => setPlans(d.rows.filter((p) => p.active))),
    ])
      .catch((e) => {
        if (!c.signal.aborted) failure(e);
      })
      .finally(() => {
        if (!c.signal.aborted) setBusy(false);
      });
    return () => c.abort();
  }, [revision]);
  useEffect(() => {
    if (editor && !dialog.current?.open) dialog.current?.showModal();
  }, [editor]);
  function open(mode: "create" | "update") {
    setError("");
    setNotice("");
    setName(mode === "update" ? detail!.name : "");
    setSlug(mode === "update" ? detail!.slug : "");
    setSlugEdited(mode === "update");
    setEditor(mode);
  }
  async function view(id: string) {
    setBusy(true);
    setError("");
    try {
      setDetail(await request<Tenant>("/admin/tenants/detail?id=" + id));
    } catch (e) {
      failure(e);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const profile = {
      name,
      contactEmail: d.get("contactEmail"),
      ownerName: d.get("ownerName"),
      contactPhone: d.get("contactPhone"),
      country: d.get("country"),
      timezone: d.get("timezone"),
      currency: d.get("currency"),
      notes: d.get("notes"),
      ...(editor === "create" ? { slug } : {}),
    };
    const body = pending ?? {
      operationId: crypto.randomUUID(),
      action: editor,
      id: editor === "create" ? crypto.randomUUID() : detail!.id,
      version: editor === "create" ? 0 : detail!.profile_version,
      profile,
      access:
        editor === "create"
          ? {
              password: d.get("password"),
              planId: d.get("planId") || null,
              trialDays: Number(d.get("trialDays")),
            }
          : null,
    };
    await send(body);
  }
  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    setPending(body);
    try {
      const r = await request<{ id: string }>("/admin/tenants/commands", {
        method: "POST",
        csrf,
        body,
        signal: AbortSignal.timeout(20000),
      });
      setPending(null);
      dialog.current?.close();
      setEditor(null);
      await load();
      await view(r.id);
      setNotice(
        body.action === "create"
          ? "Tenant created. The owner can sign in immediately."
          : "Tenant profile saved.",
      );
    } catch (e) {
      failure(e);
      if (e instanceof ApiError && e.status < 500) setPending(null);
    } finally {
      setBusy(false);
    }
  }
  async function lifecycle() {
    if (!detail) return;
    const suspend = detail.status === "active";
    if (!window.confirm(`${suspend ? "Block" : "Activate"} ${detail.name}?`))
      return;
    const reason = window.prompt("Reason for this change");
    if (!reason?.trim()) return;
    setBusy(true);
    setError("");
    try {
      await request("/admin/platform/commands", {
        method: "POST",
        csrf,
        body: {
          operationId: crypto.randomUUID(),
          subjectId: detail.id,
          action: suspend ? "institution.suspend" : "institution.resume",
          input: { version: detail.lifecycle_version, reason },
        },
      });
      await view(detail.id);
      await load();
    } catch (e) {
      failure(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="tenant-page institution-feature" aria-label="Tenants">
      {error && !editor && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {!detail ? (
        <>
          <header className="tenant-heading">
            <div>
              <span className="eyebrow">CLIENTS</span>
              <h2>Tenants</h2>
              <p>Every institution, its plan and access status in one place.</p>
            </div>
            <button disabled={busy} onClick={() => open("create")}>
              ＋ New tenant
            </button>
          </header>
          <form
            className="tenant-search"
            onSubmit={(e) => {
              e.preventDefault();
              setBusy(true);
              void load()
                .catch(failure)
                .finally(() => setBusy(false));
            }}
          >
            <label>
              Search tenants
              <input
                placeholder="Search name, slug or email"
                maxLength={200}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <button className="secondary" disabled={busy}>
              Search
            </button>
          </form>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Contact</th>
                  <th>Plan</th>
                  <th>Access</th>
                  <th>Next due</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.name}</strong>
                      <small>{t.slug}</small>
                    </td>
                    <td>
                      {t.contact_email ?? "—"}
                      <small>{t.owner_name}</small>
                    </td>
                    <td>
                      {t.plan_name ?? "No plan"}
                      <small>{t.billing_status}</small>
                    </td>
                    <td>
                      <span
                        className={
                          "tenant-status " +
                          (t.status === "active" ? "active" : "blocked")
                        }
                      >
                        {t.status === "active" ? "Active" : "Blocked"}
                      </span>
                    </td>
                    <td>
                      {t.ends_at
                        ? new Date(t.ends_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => void view(t.id)}
                      >
                        View tenant
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!busy && !rows.length && (
              <div className="tenant-empty">
                <h3>No tenants yet</h3>
                <p>
                  Create your first tenant to start setting up an institution.
                </p>
                <button onClick={() => open("create")}>New tenant</button>
              </div>
            )}
          </div>
          {next && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void load(next)
                  .catch(failure)
                  .finally(() => setBusy(false));
              }}
            >
              Next tenants
            </button>
          )}
        </>
      ) : (
        <>
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              setDetail(null);
              setNotice("");
            }}
          >
            ← Back to tenants
          </button>
          <header className="tenant-heading">
            <div>
              <span className="eyebrow">TENANT</span>
              <h2>{detail.name}</h2>
              <p>
                {detail.slug}.scholarmanagement.app · {detail.contact_email}
              </p>
            </div>
            <a
              className="tenant-open"
              href={tenantUrl(detail.slug)}
              target="_blank"
              rel="noreferrer"
            >
              Open tenant ↗
            </a>
          </header>
          <section className="tenant-card">
            <header className="tenant-heading">
              <h3>Profile</h3>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => open("update")}
              >
                Edit profile
              </button>
            </header>
            <dl className="tenant-profile">
              {[
                ["Tenant ID", detail.id],
                ["Slug", detail.slug],
                ["Owner", detail.owner_name],
                ["Contact email", detail.contact_email],
                ["Contact phone", detail.contact_phone],
                ["Country", detail.country],
                ["Timezone", detail.timezone],
                ["Currency", detail.currency],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v || "—"}</dd>
                </div>
              ))}
            </dl>
            {detail.notes && <p>{detail.notes}</p>}
            <p className="muted">
              Profile contact edits do not change account login credentials.
            </p>
          </section>
          <section className="tenant-card">
            <header className="tenant-heading">
              <h3>Access & subscription</h3>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void lifecycle()}
              >
                {detail.status === "active"
                  ? "Block tenant"
                  : "Activate tenant"}
              </button>
            </header>
            <dl className="tenant-profile">
              {[
                ["Access", detail.status === "active" ? "Active" : "Blocked"],
                ["Plan", detail.plan_name ?? "No plan"],
                ["Subscription", detail.billing_status],
                [
                  "Next due",
                  detail.ends_at
                    ? new Date(detail.ends_at).toLocaleDateString()
                    : "—",
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="muted">
              Manage plan renewals and licence keys in Subscriptions and
              Licences.
            </p>
          </section>
        </>
      )}
      {editor && (
        <dialog
          className="tenant-dialog"
          ref={dialog}
          onCancel={(e) => {
            if (busy || pending) e.preventDefault();
            else setEditor(null);
          }}
        >
          <header className="tenant-heading">
            <div>
              <h2>{editor === "create" ? "New tenant" : "Edit tenant"}</h2>
              <p>
                {editor === "create"
                  ? "Create the institution, its owner access and trial plan."
                  : "Update the institution profile."}
              </p>
            </div>
            <button
              type="button"
              className="secondary"
              aria-label="Close tenant form"
              disabled={busy || !!pending}
              onClick={() => {
                dialog.current?.close();
                setEditor(null);
              }}
            >
              ×
            </button>
          </header>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <form onSubmit={(e) => void submit(e)}>
            <fieldset disabled={busy || !!pending}>
              <div className="form-grid">
                <label>
                  Tenant name
                  <input
                    required
                    autoFocus
                    value={name}
                    maxLength={200}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!slugEdited) setSlug(suggestion(e.target.value));
                    }}
                  />
                </label>
                <label>
                  Slug
                  <input
                    required
                    readOnly={editor === "update"}
                    value={slug}
                    minLength={3}
                    maxLength={63}
                    pattern="[a-z][a-z0-9-]{1,61}[a-z0-9]"
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value.toLowerCase());
                    }}
                  />
                  <small>{slug || "your-tenant"}.scholarmanagement.app</small>
                </label>
                <label>
                  Owner name (optional)
                  <input
                    name="ownerName"
                    maxLength={100}
                    defaultValue={editor === "update" ? detail!.owner_name : ""}
                  />
                </label>
                <label>
                  Contact email
                  <input
                    name="contactEmail"
                    type="email"
                    required
                    maxLength={254}
                    defaultValue={
                      editor === "update" ? (detail!.contact_email ?? "") : ""
                    }
                  />
                </label>
                <label>
                  Contact phone
                  <input
                    name="contactPhone"
                    maxLength={40}
                    defaultValue={
                      editor === "update" ? detail!.contact_phone : ""
                    }
                  />
                </label>
                <label>
                  Country
                  <input
                    name="country"
                    required
                    maxLength={80}
                    defaultValue={
                      editor === "update" ? detail!.country : "Kenya"
                    }
                  />
                </label>
                <label>
                  Timezone
                  <input
                    name="timezone"
                    required
                    maxLength={80}
                    defaultValue={
                      editor === "update" ? detail!.timezone : "Africa/Nairobi"
                    }
                  />
                </label>
                <label>
                  Currency
                  <input
                    name="currency"
                    required
                    pattern="[A-Z]{3}"
                    maxLength={3}
                    defaultValue={
                      editor === "update" ? detail!.currency : "KES"
                    }
                  />
                </label>
                {editor === "create" && (
                  <>
                    <label>
                      Plan
                      <select name="planId">
                        <option value="">
                          Free trial — choose a paid plan later
                        </option>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {p.currency}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Trial days
                      <input
                        name="trialDays"
                        type="number"
                        min="1"
                        max="365"
                        required
                        defaultValue={14}
                      />
                    </label>
                    <label>
                      Initial owner password
                      <input
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        minLength={12}
                      />
                    </label>
                    <p className="muted">
                      The contact email is the owner’s login. Set a password for
                      a new account. Existing account holders keep their current
                      password.
                    </p>
                  </>
                )}
              </div>
              <label>
                Notes
                <textarea
                  name="notes"
                  maxLength={2000}
                  defaultValue={editor === "update" ? detail!.notes : ""}
                />
              </label>
            </fieldset>
            <footer className="tenant-dialog-footer">
              {pending && !busy ? (
                <>
                  <p role="status">
                    The request is unconfirmed. Retry this exact request before
                    closing.
                  </p>
                  <button type="button" onClick={() => void send(pending)}>
                    Retry tenant request
                  </button>
                </>
              ) : (
                <button disabled={busy}>
                  {busy
                    ? "Saving…"
                    : editor === "create"
                      ? "Create tenant"
                      : "Save profile"}
                </button>
              )}
            </footer>
          </form>
        </dialog>
      )}
    </section>
  );
}
