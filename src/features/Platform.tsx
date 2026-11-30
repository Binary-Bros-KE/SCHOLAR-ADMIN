import { Brand } from "../components/Brand";
import { Icon } from "../components/Icon";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { request, ApiError, errorMessage } from "../lib/api";
import { Monitoring } from "./Monitoring";
import { Tenants } from "./Tenants";
import {
  commercialInput,
  CommercialFields,
  CommercialRecords,
  type CommercialRow,
} from "./Commercial";
type Row = CommercialRow & {
  id?: string;
  name?: string;
  school_name?: string;
  owner_email?: string;
  status?: string;
  version?: number;
  expires_at?: string;
  sequence?: string;
  event?: string;
  reason?: string;
  actor_id?: string;
  subject_id?: string;
  created_at: string;
  active?: boolean;
  price_minor?: string;
  currency?: string;
  interval_months?: number;
  plan_id?: string;
  plan_name?: string;
  starts_at?: string;
  ends_at?: string;
  grace_days?: number;
};
type Catalog = { section: string; rows: Row[]; next: string | null };
type Command = {
  operationId: string;
  subjectId: string;
  action: string;
  input: Record<string, unknown>;
};
export const platformTabNames: Record<string, string> = {
  monitoring: "Monitoring",
  institutions: "Tenants",
  onboardings: "Owner activations",
  plans: "Plans",
  subscriptions: "Subscriptions",
  invoices: "Invoices",
  payments: "Payments",
  licences: "Licences",
  audit: "Platform audit",
};
export function Platform({
  csrf,
  section,
  onSectionChange,
  onAccessDenied,
}: {
  csrf: string;
  section: string;
  onSectionChange: (section: string) => void;
  onAccessDenied: () => void;
}) {
  const [data, setData] = useState<Catalog | null>(null),
    [after, setAfter] = useState<string | null>(null),
    [refresh, setRefresh] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [secret, setSecret] = useState(""),
    [licenceSecret, setLicenceSecret] = useState(""),
    [notice, setNotice] = useState(""),
    [editor, setEditor] = useState<{
      action: string;
      id: string;
      version?: number;
      label?: string;
      row?: Row;
    } | null>(null),
    [pending, setPending] = useState<Command | null>(null);
  const [collapsed, setCollapsed] = useState(false),
    [menu, setMenu] = useState(false),
    [mobile, setMobile] = useState(
      () => window.matchMedia("(max-width: 800px)").matches,
    );
  const toggleRef = useRef<HTMLButtonElement>(null),
    navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 800px)");
    const change = () => {
      setMobile(media.matches);
      setMenu(false);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!mobile || !menu) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    navRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      document.body.style.overflow = old;
    };
  }, [mobile, menu]);
  function closeMenu() {
    setMenu(false);
    toggleRef.current?.focus();
  }
  function deny() {
    setData(null);
    setEditor(null);
    setSecret("");
    setLicenceSecret("");
    setPending(null);
    onAccessDenied();
  }
  useEffect(() => {
    if (section === "monitoring" || section === "institutions") {
      setData(null);
      setError("");
      return;
    }
    const controller = new AbortController();
    const stop = () => controller.abort();
    window.addEventListener("offline", stop);
    setData(null);
    setError("");
    const q = new URLSearchParams({ section });
    if (after) q.set("after", after);
    void request<Catalog>("/admin/platform?" + q, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    })
      .then((d) => {
        if (!controller.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(e));
          if (e instanceof ApiError && [401, 403].includes(e.status)) deny();
        }
      });
    return () => {
      controller.abort();
      window.removeEventListener("offline", stop);
    };
  }, [section, after, refresh]);
  useEffect(() => {
    const offline = () => {
      if (section === "monitoring") return;
      setData(null);
      setSecret("");
      setLicenceSecret("");
      setEditor(null);
      setPending(null);
      setError("Connection lost. Reconnect and refresh platform access.");
    };
    window.addEventListener("offline", offline);
    return () => window.removeEventListener("offline", offline);
  }, [section]);
  async function send(body: Command) {
    setBusy(true);
    setError("");
    setPending(body);
    try {
      const r = await request<{
        activationToken?: string;
        licenceKey?: string;
        replayed?: boolean;
      }>("/admin/platform/commands", { method: "POST", body, csrf });
      setPending(null);
      setEditor(null);
      setSecret(r.activationToken ?? "");
      setLicenceSecret(r.licenceKey ?? "");
      setNotice(
        r.replayed
          ? "Request confirmed from its stored receipt. Activation secrets are returned only once; reissue if needed."
          : "Change confirmed by the server.",
      );
      setRefresh((x) => x + 1);
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError && e.status < 500) {
        setPending(null);
        if ([401, 403].includes(e.status)) deny();
      }
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editor) return;
    if (pending) {
      await send(pending);
      return;
    }
    const form = new FormData(e.currentTarget);
    await send({
      operationId: crypto.randomUUID(),
      subjectId: editor.id,
      action: editor.action,
      input:
        commercialInput(editor.action, form, editor.row, editor.version ?? 0) ??
        (editor.action.startsWith("plan.")
          ? {
              name: form.get("name"),
              priceMinor: Number(form.get("priceMinor")),
              currency: form.get("currency"),
              intervalMonths: Number(form.get("intervalMonths")),
              active: form.get("active") === "on",
              version: editor.version ?? 0,
              reason: form.get("reason"),
            }
          : ["subscription.assign", "subscription.renew"].includes(
                editor.action,
              )
            ? {
                planId: form.get("planId"),
                status: form.get("status"),
                startsAt: new Date(String(form.get("startsAt"))).toISOString(),
                endsAt: new Date(String(form.get("endsAt"))).toISOString(),
                graceDays: Number(form.get("graceDays")),
                version: editor.version ?? 0,
                reason: form.get("reason"),
              }
            : editor.action === "onboarding.create"
              ? {
                  schoolName: form.get("schoolName"),
                  ownerEmail: form.get("ownerEmail"),
                  verified: form.get("verified") === "on",
                  reason: form.get("reason"),
                }
              : { version: editor.version, reason: form.get("reason") }),
    });
  }
  function tab(next: string) {
    onSectionChange(next);
    if (mobile) closeMenu();
    setAfter(null);
    setEditor(null);
    setSecret("");
    setLicenceSecret("");
    setNotice("");
  }
  function open(action: string, r?: Row) {
    setSecret("");
    setLicenceSecret("");
    setNotice("");
    setError("");
    setEditor({
      action,
      id: ["invoice.issue", "payment.record", "licence.issue"].includes(action)
        ? crypto.randomUUID()
        : (r?.id ?? crypto.randomUUID()),
      version: r?.version,
      label: r?.name ?? r?.school_name,
      row: r,
    });
  }
  return (
    <>
      <button
        ref={toggleRef}
        className="secondary control-menu-toggle"
        aria-label="Open platform navigation"
        aria-expanded={menu}
        aria-controls="control-sidebar"
        onClick={() => setMenu(true)}
      >
        <Icon name="menu" /> Navigation
      </button>
      {mobile && menu && (
        <button
          className="control-backdrop"
          aria-label="Close platform navigation"
          onClick={closeMenu}
        />
      )}
      <aside
        ref={navRef}
        id="control-sidebar"
        aria-label="Control panel sidebar"
        className={
          "control-sidebar" +
          (collapsed ? " is-collapsed" : "") +
          (menu ? " is-open" : "")
        }
        inert={mobile && !menu}
        onKeyDown={(e) => {
          if (!mobile || !menu) return;
          if (e.key === "Escape") {
            e.preventDefault();
            closeMenu();
          }
          if (e.key === "Tab") {
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>(
                "button:not(:disabled)",
              ),
            );
            const first = buttons[0],
              last = buttons[buttons.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="control-brand">
          <Brand light />
        </div>
        <button
          className="control-collapse"
          aria-label={
            mobile
              ? "Close platform navigation"
              : collapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
          }
          aria-expanded={mobile ? menu : !collapsed}
          aria-controls="control-navigation"
          onClick={() => (mobile ? closeMenu() : setCollapsed((x) => !x))}
        >
          <Icon name={mobile ? "menu" : "arrow"} />
          <span>
            {mobile
              ? "Close navigation"
              : collapsed
                ? "Expand"
                : "Collapse sidebar"}
          </span>
        </button>
        <nav id="control-navigation" aria-label="Platform navigation">
          {[
            {
              title: "OVERVIEW",
              items: [
                ["monitoring", "Monitoring", "grid"],
                ["institutions", "Tenants", "users"],
              ],
            },
            {
              title: "BILLING & LICENSING",
              items: [
                ["plans", "Plans", "book"],
                ["subscriptions", "Subscriptions", "book"],
                ["invoices", "Invoices", "book"],
                ["payments", "Payments", "check"],
                ["licences", "Licences", "shield"],
              ],
            },
            {
              title: "OVERSIGHT",
              items: [["audit", "Platform audit", "shield"]],
            },
          ].map((group) => (
            <div className="control-nav-group" key={group.title}>
              <p>{group.title}</p>
              {group.items.map(([key, label, icon]) => (
                <button
                  key={key}
                  className={
                    "control-nav-item" + (section === key ? " selected" : "")
                  }
                  aria-label={label}
                  title={label}
                  aria-current={section === key ? "page" : undefined}
                  disabled={busy || !!pending}
                  onClick={() => tab(key)}
                >
                  <Icon name={icon} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <p className="control-sidebar-footer">Scholar control panel</p>
      </aside>
      <section className="panel institution-feature control-content">
        {section !== "institutions" && (
          <div className="panel-heading">
            <div>
              <span className="eyebrow">PLATFORM OPERATIONS</span>
              <h1>Platform administration</h1>
              <p className="muted">
                Onboarding, plans, subscriptions and institution lifecycle.
                Institution records require a separate membership.
              </p>
            </div>
            <button
              className="secondary"
              disabled={busy || !!pending}
              onClick={() => {
                setAfter(null);
                setRefresh((x) => x + 1);
              }}
            >
              Refresh platform
            </button>
          </div>
        )}
        {section === "monitoring" && (
          <Monitoring revision={refresh} onAccessDenied={deny} />
        )}
        {section === "institutions" && (
          <Tenants csrf={csrf} revision={refresh} onAccessDenied={deny} />
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        {secret && (
          <section className="notice">
            <h2>Private owner activation token</h2>
            <p>
              Hand this token to the verified owner through a private channel.
              It expires in 24 hours. No email has been sent. It will not be
              shown again after dismissal or reload.
            </p>
            <code className="handoff-secret">{secret}</code>
            <button className="secondary" onClick={() => setSecret("")}>
              Dismiss owner activation token
            </button>
          </section>
        )}
        {licenceSecret && (
          <section className="notice">
            <h2>Private institution licence key</h2>
            <p>
              Deliver privately to the institution owner. It is shown only once
              and expires within seven days. The owner redeems it through the
              institution app. No email has been sent.
            </p>
            <code className="handoff-secret licence-secret">
              {licenceSecret}
            </code>
            <button className="secondary" onClick={() => setLicenceSecret("")}>
              Dismiss licence key
            </button>
          </section>
        )}
        {section === "onboardings" && (
          <button
            className="secondary"
            disabled={busy || !!pending}
            onClick={() => open("onboarding.create")}
          >
            Create owner activation
          </button>
        )}
        {section === "plans" && (
          <button
            className="secondary"
            disabled={busy || !!pending}
            onClick={() => open("plan.create")}
          >
            Create plan
          </button>
        )}
        {editor && (
          <form onSubmit={submit} aria-label="Platform change">
            <h2>
              {editor.action.replaceAll(".", " ").replaceAll("_", " ")}{" "}
              {editor.label ?? ""}
            </h2>
            <fieldset disabled={busy || !!pending}>
              <CommercialFields action={editor.action} row={editor.row} />
              {editor.action.startsWith("plan.") && (
                <>
                  <label>
                    Plan name
                    <input
                      name="name"
                      defaultValue={editor.row?.name}
                      maxLength={200}
                      required
                    />
                  </label>
                  <label>
                    Price in minor units (100 = 1 currency unit)
                    <input
                      name="priceMinor"
                      type="number"
                      min="0"
                      max="999999999999"
                      step="1"
                      defaultValue={editor.row?.price_minor ?? "0"}
                      required
                    />
                  </label>
                  <label>
                    Currency
                    <input
                      name="currency"
                      pattern="[A-Z]{3}"
                      maxLength={3}
                      defaultValue={editor.row?.currency ?? "KES"}
                      required
                    />
                  </label>
                  <label>
                    Billing interval
                    <select
                      name="intervalMonths"
                      defaultValue={editor.row?.interval_months ?? 1}
                    >
                      {[1, 3, 6, 12].map((n) => (
                        <option key={n} value={n}>
                          {n} month(s)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <input
                      name="active"
                      type="checkbox"
                      defaultChecked={editor.row?.active ?? true}
                    />{" "}
                    Available for new assignments and renewals
                  </label>
                  <p>
                    Existing subscriptions keep their agreed price and plan
                    details when a plan changes.
                  </p>
                </>
              )}
              {["subscription.assign", "subscription.renew"].includes(
                editor.action,
              ) && (
                <>
                  <p>
                    Assign an active plan using its ID from Plans. Dates below
                    use your device timezone. This records an agreed
                    subscription; it does not collect a payment. Renewal
                    replaces the current coverage period; include any remaining
                    coverage in the new dates.
                  </p>
                  <label>
                    Plan ID
                    <input
                      name="planId"
                      defaultValue={editor.row?.plan_id}
                      required
                    />
                  </label>
                  <label>
                    Subscription type
                    <select name="status">
                      <option value="trial">Trial</option>
                      <option value="active">Active</option>
                    </select>
                  </label>
                  <label>
                    Coverage starts
                    <input name="startsAt" type="datetime-local" required />
                  </label>
                  <label>
                    Coverage ends
                    <input name="endsAt" type="datetime-local" required />
                  </label>
                  <label>
                    Grace period in days
                    <input
                      name="graceDays"
                      type="number"
                      min="0"
                      max="30"
                      defaultValue={editor.row?.grace_days ?? 0}
                      required
                    />
                  </label>
                </>
              )}
              {editor.action === "subscription.cancel" && (
                <p>
                  Cancellation immediately blocks institution workspace API
                  access. Records remain stored. You can restore access by
                  renewing coverage.
                </p>
              )}
              {editor.action === "onboarding.create" && (
                <>
                  <label>
                    Institution name
                    <input name="schoolName" maxLength={200} required />
                  </label>
                  <label>
                    Owner email
                    <input
                      name="ownerEmail"
                      type="email"
                      maxLength={254}
                      autoComplete="off"
                      required
                    />
                  </label>
                  <label>
                    <input name="verified" type="checkbox" required /> I
                    verified the institution and the owner's authority, and will
                    deliver the token privately.
                  </label>
                </>
              )}
              {editor.action === "institution.suspend" && (
                <p>
                  Suspension blocks all access to this institution and ends its
                  current school sessions. Other institutions remain accessible.
                  Resuming requires a fresh sign-in for old sessions.
                </p>
              )}
              <label>
                Decision reason
                <textarea name="reason" maxLength={1000} required />
              </label>
            </fieldset>
            {pending && (
              <p className="notice">
                The response is uncertain. Retry this exact request before
                leaving the page.
              </p>
            )}
            <button type="submit" disabled={busy}>
              {busy
                ? "Confirming..."
                : pending
                  ? "Retry platform request"
                  : "Confirm platform change"}
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy || !!pending}
              onClick={() => setEditor(null)}
            >
              Cancel
            </button>
          </form>
        )}
        {section !== "monitoring" &&
          section !== "institutions" &&
          !data &&
          !error && <p role="status">Loading platform records...</p>}
        {data && (
          <>
            <h2>
              {["invoices", "payments", "licences"].includes(section)
                ? section[0].toUpperCase() + section.slice(1)
                : section === "plans"
                  ? "Plans"
                  : section === "subscriptions"
                    ? "Subscriptions"
                    : section === "institutions"
                      ? "Institutions"
                      : section === "onboardings"
                        ? "Owner activations"
                        : "Platform audit"}
            </h2>
            <p>Up to 100 records per page.</p>
            {!data.rows.length && <p>No records in this page.</p>}
            <p className="muted">
              On small screens, scroll the table horizontally to reach all
              fields and actions.
            </p>
            {["invoices", "payments", "licences"].includes(section) ? (
              <CommercialRecords
                section={section}
                rows={data.rows}
                disabled={busy || !!pending}
                open={(action, row) => open(action, row as Row)}
              />
            ) : (
              <div
                className="table-scroll"
                role="region"
                aria-label="Platform records"
                tabIndex={0}
              >
                <table>
                  <caption>
                    {section === "audit"
                      ? "Platform decisions"
                      : "Institution lifecycle records"}
                  </caption>
                  <thead>
                    <tr>
                      {(section === "plans"
                        ? [
                            "Plan / ID",
                            "Price / interval",
                            "Availability",
                            "Actions",
                          ]
                        : section === "subscriptions"
                          ? [
                              "Institution",
                              "Subscription",
                              "Coverage / grace",
                              "Actions",
                            ]
                          : section === "audit"
                            ? [
                                "Sequence",
                                "Event",
                                "Actor ID",
                                "Subject ID",
                                "Reason",
                                "Time",
                              ]
                            : [
                                "Institution",
                                "Status",
                                section === "onboardings"
                                  ? "Owner / expiry"
                                  : "Created",
                                "Actions",
                              ]
                      ).map((label) => (
                        <th scope="col" key={label}>
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((r) => (
                      <tr key={r.id ?? r.sequence}>
                        {section === "plans" ? (
                          <>
                            <td>
                              {r.name}
                              <br />
                              <code>{r.id}</code>
                            </td>
                            <td>
                              {r.currency} {r.price_minor} minor units /{" "}
                              {r.interval_months} month(s)
                            </td>
                            <td>{r.active ? "Available" : "Retired"}</td>
                            <td>
                              <button
                                className="text-button"
                                disabled={busy || !!pending}
                                onClick={() => open("plan.update", r)}
                              >
                                Edit plan
                              </button>
                            </td>
                          </>
                        ) : section === "subscriptions" ? (
                          <>
                            <td>{r.name}</td>
                            <td>
                              {r.plan_name ?? "No plan"}
                              <br />
                              {r.status}
                              {r.price_minor !== undefined && (
                                <p>
                                  {r.currency} {r.price_minor} minor units /{" "}
                                  {r.interval_months} month(s)
                                </p>
                              )}
                              {r.status === "unassigned" && (
                                <p>
                                  Existing institution: access preserved until
                                  first assignment.
                                </p>
                              )}
                            </td>
                            <td>
                              {r.starts_at &&
                                new Date(r.starts_at).toLocaleString()}
                              <br />
                              {r.ends_at &&
                                new Date(r.ends_at).toLocaleString()}
                              <br />
                              Grace: {r.grace_days ?? 0} days
                            </td>
                            <td>
                              <button
                                className="text-button"
                                disabled={busy || !!pending}
                                onClick={() =>
                                  open(
                                    r.version
                                      ? "subscription.renew"
                                      : "subscription.assign",
                                    r,
                                  )
                                }
                              >
                                {r.version
                                  ? "Renew / change subscription"
                                  : "Assign subscription"}
                              </button>
                              <button
                                className="text-button"
                                disabled={busy || !!pending}
                                onClick={() => open("invoice.issue", r)}
                              >
                                Issue invoice
                              </button>
                              {!!r.version && r.status !== "cancelled" && (
                                <button
                                  className="text-button"
                                  disabled={busy || !!pending}
                                  onClick={() => open("subscription.cancel", r)}
                                >
                                  Cancel subscription
                                </button>
                              )}
                            </td>
                          </>
                        ) : section === "audit" ? (
                          <>
                            <td>{r.sequence}</td>
                            <td>{r.event}</td>
                            <td>{r.actor_id ?? "Database operator"}</td>
                            <td>{r.subject_id}</td>
                            <td>{r.reason}</td>
                            <td>{new Date(r.created_at).toLocaleString()}</td>
                          </>
                        ) : (
                          <>
                            <td>{r.name ?? r.school_name}</td>
                            <td>{r.status}</td>
                            <td>
                              {section === "onboardings" ? (
                                <>
                                  {r.owner_email}
                                  <br />
                                  {r.expires_at &&
                                    new Date(r.expires_at).toLocaleString()}
                                </>
                              ) : (
                                new Date(r.created_at).toLocaleString()
                              )}
                            </td>
                            <td>
                              {section === "institutions" ? (
                                <button
                                  className="text-button"
                                  disabled={busy || !!pending}
                                  onClick={() =>
                                    open(
                                      r.status === "active"
                                        ? "institution.suspend"
                                        : "institution.resume",
                                      r,
                                    )
                                  }
                                >
                                  {r.status === "active"
                                    ? "Suspend institution"
                                    : "Resume institution"}
                                </button>
                              ) : r.status === "pending" ? (
                                <>
                                  <button
                                    className="text-button"
                                    disabled={busy || !!pending}
                                    onClick={() =>
                                      open("onboarding.reissue", r)
                                    }
                                  >
                                    Reissue activation
                                  </button>
                                  <button
                                    className="text-button"
                                    disabled={busy || !!pending}
                                    onClick={() => open("onboarding.revoke", r)}
                                  >
                                    Revoke activation
                                  </button>
                                </>
                              ) : null}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {data.next && (
              <button
                className="secondary"
                disabled={busy || !!pending}
                onClick={() => setAfter(data.next)}
              >
                Next platform page
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
}
