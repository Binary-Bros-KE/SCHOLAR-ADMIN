import { useEffect, useState, type FormEvent } from "react";
import { ApiError, errorMessage, request } from "../lib/api";
type Money = {
  currency: string;
  invoiced_minor: string;
  recorded_minor: string;
  reversed_minor: string;
  net_recorded_minor: string;
  outstanding_minor: string;
};
type Tenant = {
  id: string;
  name: string;
  status: string;
  version: number;
  subscription_status: string;
  plan_name: string | null;
  ends_at: string | null;
  created_at: string;
};
type RecordRow = {
  id?: string;
  sequence?: string;
  event?: string;
  actor_id?: string;
  subject_id?: string;
  reason?: string;
  created_at: string;
  [key: string]: unknown;
};
type Summary = {
  asOf: string;
  lifecycle: { status: string; count: string }[];
  subscriptions: { status: string; count: string }[];
  onboarding: { status: string; count: string }[];
  attention: { expiring_seven_days: string; pending_keys: string };
  money: Money[];
  recent: RecordRow[];
};
type Directory = {
  asOf: string;
  total: string;
  rows: Tenant[];
  next: string | null;
};
type Detail = {
  asOf: string;
  tenant: Tenant;
  subscription: {
    plan_name: string;
    currency: string;
    price_minor: string;
    starts_at: string;
    ends_at: string;
    grace_days: number;
    version: number;
  } | null;
  owners: { id: string; name: string; email: string }[];
  ownersTruncated: boolean;
  money: Money[];
  section: string;
  rows: RecordRow[];
  next: string | null;
};
const pretty = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
const when = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString() : "—";
const exact = (value: unknown) =>
  typeof value === "string" && /^-?\d+$/.test(value)
    ? BigInt(value).toLocaleString()
    : String(value ?? "—");
function MoneyTable({ rows }: { rows: Money[] }) {
  return (
    <section>
      <h3>Subscription billing totals</h3>
      <p>
        All amounts are in minor currency units. Net recorded payments exclude
        reversals. Outstanding excludes voided invoices. Currencies are kept
        separate; these are billing records, not recognized revenue.
      </p>
      {!rows.length ? (
        <p>No subscription billing records.</p>
      ) : (
        <div
          className="table-scroll"
          role="region"
          aria-label="Subscription billing totals"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {[
                  "Currency",
                  "Invoiced",
                  "Recorded payments",
                  "Reversals",
                  "Net recorded",
                  "Outstanding",
                ].map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.currency}>
                  <th scope="row">{r.currency}</th>
                  {[
                    r.invoiced_minor,
                    r.recorded_minor,
                    r.reversed_minor,
                    r.net_recorded_minor,
                    r.outstanding_minor,
                  ].map((v, i) => (
                    <td key={i}>{exact(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
function Records({ section, rows }: { section: string; rows: RecordRow[] }) {
  const fields: { [key: string]: [string, string][] } = {
    audit: [
      ["sequence", "Sequence"],
      ["event", "Event"],
      ["actor_id", "Actor ID"],
      ["subject_id", "Subject ID"],
      ["reason", "Reason"],
      ["created_at", "Time"],
    ],
    onboardings: [
      ["id", "Activation ID"],
      ["owner_email", "Owner email"],
      ["status", "Status"],
      ["expires_at", "Expires"],
      ["created_at", "Created"],
    ],
    invoices: [
      ["id", "Invoice ID"],
      ["plan_name", "Plan"],
      ["currency", "Currency"],
      ["amount_minor", "Amount (minor units)"],
      ["paid_minor", "Paid (minor units)"],
      ["voided", "Voided"],
      ["licence_redeemed", "Coverage redeemed"],
      ["starts_at", "Starts"],
      ["ends_at", "Ends"],
    ],
    payments: [
      ["id", "Payment ID"],
      ["invoice_id", "Invoice ID"],
      ["currency", "Currency"],
      ["amount_minor", "Amount (minor units)"],
      ["method", "Method"],
      ["reference", "Reference"],
      ["received_at", "Received"],
      ["reversed_at", "Reversed"],
      ["reversal_reason", "Reversal reason"],
    ],
    licences: [
      ["id", "Licence ID"],
      ["invoice_id", "Invoice ID"],
      ["plan_name", "Plan"],
      ["status", "Status"],
      ["expires_at", "Redeem before"],
      ["redeemed_at", "Redeemed"],
    ],
  };
  const columns = fields[section];
  return !rows.length ? (
    <p>No records in this page.</p>
  ) : (
    <div
      className="table-scroll"
      role="region"
      aria-label={pretty(section) + " records"}
      tabIndex={0}
    >
      <table>
        <caption>{pretty(section)}</caption>
        <thead>
          <tr>
            {columns.map(([key, label]) => (
              <th scope="col" key={key}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id ?? r.sequence}>
              {columns.map(([key]) => (
                <td key={key}>
                  {key.endsWith("_at")
                    ? when(r[key])
                    : key.endsWith("_minor")
                      ? exact(r[key])
                      : typeof r[key] === "boolean"
                        ? r[key]
                          ? "Yes"
                          : "No"
                        : String(r[key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function schoolFromHash() {
  const match = location.hash.match(/^#tenant\/([0-9a-f-]{36})$/i);
  return match?.[1] ?? null;
}
export function Monitoring({
  onAccessDenied,
  revision,
}: {
  onAccessDenied: () => void;
  revision: number;
}) {
  const [school, setSchool] = useState<string | null>(schoolFromHash),
    [section, setSection] = useState("audit"),
    [after, setAfter] = useState<string | null>(null),
    [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [subscription, setSubscription] = useState("all");
  const [summary, setSummary] = useState<Summary | null>(null),
    [directory, setDirectory] = useState<Directory | null>(null),
    [detail, setDetail] = useState<Detail | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const change = () => {
      setSchool(schoolFromHash());
      setAfter(null);
      setSection("audit");
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const clear = () => {
      setSummary(null);
      setDirectory(null);
      setDetail(null);
    };
    clear();
    setError("");
    const offline = () => {
      controller.abort();
      clear();
      setError("Connection lost. Reconnect and refresh monitoring.");
    };
    window.addEventListener("offline", offline);
    const options = {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    };
    const load = async () => {
      if (school) {
        const q = new URLSearchParams({ schoolId: school, section });
        if (after) q.set("after", after);
        const d = await request<Detail>(
          "/admin/monitoring/tenant?" + q,
          options,
        );
        if (active && !controller.signal.aborted) setDetail(d);
      } else {
        const q = new URLSearchParams({ search, status, subscription });
        if (after) q.set("after", after);
        const [s, d] = await Promise.all([
          request<Summary>("/admin/monitoring/summary", options),
          request<Directory>("/admin/monitoring/tenants?" + q, options),
        ]);
        if (active && !controller.signal.aborted) {
          setSummary(s);
          setDirectory(d);
        }
      }
    };
    void load().catch((e) => {
      if (!active || controller.signal.aborted) return;
      clear();
      setError(errorMessage(e));
      if (e instanceof ApiError && [401, 403].includes(e.status))
        onAccessDenied();
    });
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("offline", offline);
    };
  }, [school, section, after, refresh, search, status, subscription, revision]);
  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setSearch(String(f.get("search")).trim());
    setStatus(String(f.get("status")));
    setSubscription(String(f.get("subscription")));
    setAfter(null);
    setRefresh((x) => x + 1);
  }
  function select(id: string | null) {
    setSchool(id);
    setSection("audit");
    setAfter(null);
    history.pushState(
      null,
      "",
      location.pathname + location.search + (id ? "#tenant/" + id : ""),
    );
  }
  const pending = !error && !summary && !detail;
  return (
    <section className="monitoring-view" aria-label="Platform monitoring">
      <div className="panel-heading">
        <div>
          <h2>{school ? "Institution details" : "Platform monitoring"}</h2>
          <p className="muted">
            Live platform metadata. Institution operational records require a
            separate membership.
          </p>
        </div>
        <button
          className="secondary"
          onClick={() => {
            setAfter(null);
            setRefresh((x) => x + 1);
          }}
        >
          Refresh monitoring
        </button>
      </div>
      {school && (
        <button className="text-button" onClick={() => select(null)}>
          Back to tenant directory
        </button>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {pending && <p role="status">Loading monitoring records...</p>}
      {!school && (
        <>
          {summary && (
            <>
              <div className="monitoring-metrics">
                {[
                  [
                    "Institutions",
                    summary.lifecycle
                      .reduce((n, r) => n + BigInt(r.count), 0n)
                      .toLocaleString(),
                  ],
                  [
                    "Suspended",
                    summary.lifecycle.find((r) => r.status === "suspended")
                      ?.count ?? "0",
                  ],
                  [
                    "Coverage ending within 7 days",
                    summary.attention.expiring_seven_days,
                  ],
                  ["Pending licence keys", summary.attention.pending_keys],
                ].map(([label, value]) => (
                  <div className="panel" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className="monitoring-statuses">
                <section>
                  <h3>Subscription coverage</h3>
                  {summary.subscriptions.length ? (
                    <dl>
                      {summary.subscriptions.map((r) => (
                        <div key={r.status}>
                          <dt>{pretty(r.status)}</dt>
                          <dd>{exact(r.count)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p>No institutions yet.</p>
                  )}
                </section>
                <section>
                  <h3>Owner onboarding</h3>
                  {summary.onboarding.length ? (
                    <dl>
                      {summary.onboarding.map((r) => (
                        <div key={r.status}>
                          <dt>{pretty(r.status)}</dt>
                          <dd>{exact(r.count)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p>No owner activations yet.</p>
                  )}
                </section>
              </div>
              <MoneyTable rows={summary.money} />
              <p className="muted">
                Summary as of {when(summary.asOf)}. Subscription status counts
                include suspended institutions; pending keys may need payment or
                coverage review.
              </p>
            </>
          )}
          <h3>Tenant directory</h3>
          <form
            className="monitoring-filters"
            onSubmit={filter}
            aria-label="Filter tenant directory"
          >
            <label>
              Search institution
              <input
                name="search"
                defaultValue={search}
                maxLength={200}
                placeholder="Name or complete institution ID"
              />
            </label>
            <label>
              Institution status
              <select name="status" defaultValue={status}>
                {["all", "active", "suspended"].map((s) => (
                  <option key={s} value={s}>
                    {pretty(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subscription status
              <select name="subscription" defaultValue={subscription}>
                {[
                  "all",
                  "required",
                  "unassigned",
                  "scheduled",
                  "trial",
                  "active",
                  "grace",
                  "expired",
                  "cancelled",
                ].map((s) => (
                  <option key={s} value={s}>
                    {pretty(s)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit">Apply filters</button>
          </form>
          {directory && (
            <>
              <p>
                {exact(directory.total)} matching institution(s). Up to 100 per
                page.
              </p>
              {!directory.rows.length ? (
                <p>No institutions match these filters.</p>
              ) : (
                <div
                  className="table-scroll"
                  role="region"
                  aria-label="Tenant directory"
                  tabIndex={0}
                >
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Institution",
                          "Lifecycle",
                          "Subscription",
                          "Coverage ends",
                          "Details",
                        ].map((h) => (
                          <th scope="col" key={h}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {directory.rows.map((r) => (
                        <tr key={r.id}>
                          <td>
                            {r.name}
                            <br />
                            <code>{r.id}</code>
                          </td>
                          <td>{pretty(r.status)}</td>
                          <td>
                            {pretty(r.subscription_status)}
                            <br />
                            {r.plan_name}
                          </td>
                          <td>{when(r.ends_at)}</td>
                          <td>
                            <button
                              className="text-button"
                              onClick={() => select(r.id)}
                            >
                              View institution
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {directory.next && (
                <button
                  className="secondary"
                  onClick={() => setAfter(directory.next)}
                >
                  Next tenants page
                </button>
              )}
            </>
          )}
          {summary && (
            <section>
              <h3>Recent platform activity</h3>
              <p>Latest 20 recorded platform decisions.</p>
              <Records section="audit" rows={summary.recent} />
            </section>
          )}
        </>
      )}
      {school &&
        detail &&
        detail.tenant.id === school &&
        detail.section === section && (
          <>
            <h3>{detail.tenant.name}</h3>
            <p>
              <code>{detail.tenant.id}</code>
            </p>
            <div className="monitoring-statuses">
              <section>
                <h3>Institution access</h3>
                <dl>
                  <div>
                    <dt>Lifecycle</dt>
                    <dd>{pretty(detail.tenant.status)}</dd>
                  </div>
                  <div>
                    <dt>Subscription</dt>
                    <dd>{pretty(detail.tenant.subscription_status)}</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{when(detail.tenant.created_at)}</dd>
                  </div>
                </dl>
              </section>
              <section>
                <h3>Current owner</h3>
                {detail.owners.map((o) => (
                  <p key={o.id}>
                    {o.name}
                    <br />
                    {o.email}
                  </p>
                ))}
                {!detail.owners.length && <p>No active owner membership.</p>}
                {detail.ownersTruncated && <p>Showing the first 10 owners.</p>}
              </section>
            </div>
            <section>
              <h3>Agreed subscription</h3>
              {detail.subscription ? (
                <p>
                  {detail.subscription.plan_name} ·{" "}
                  {detail.subscription.currency}{" "}
                  {exact(detail.subscription.price_minor)} minor units · version{" "}
                  {detail.subscription.version}
                  <br />
                  {when(detail.subscription.starts_at)} —{" "}
                  {when(detail.subscription.ends_at)}
                  <br />
                  Grace: {detail.subscription.grace_days} days
                </p>
              ) : (
                <p>
                  No assigned subscription.{" "}
                  {detail.tenant.subscription_status === "unassigned"
                    ? "Existing access remains preserved until first assignment."
                    : "An assigned subscription is required for workspace access."}
                </p>
              )}
            </section>
            <MoneyTable rows={detail.money} />
            <div
              className="feature-actions"
              aria-label="Institution detail sections"
            >
              {[
                ["audit", "Activity"],
                ["onboardings", "Onboarding"],
                ["invoices", "Invoices"],
                ["payments", "Payments"],
                ["licences", "Licences"],
              ].map(([key, label]) => (
                <button
                  className="secondary"
                  key={key}
                  aria-pressed={section === key}
                  onClick={() => {
                    setSection(key);
                    setAfter(null);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <p>
              Up to 100 records per page. Activity includes decisions linked to
              this institution's onboarding, invoices, payments and licences.
            </p>
            <Records section={detail.section} rows={detail.rows} />
            {detail.next && (
              <button
                className="secondary"
                onClick={() => setAfter(detail.next)}
              >
                Next detail page
              </button>
            )}
            <p className="muted">
              As of {when(detail.asOf)}. Management actions remain in the
              platform's corresponding sections.
            </p>
          </>
        )}
    </section>
  );
}
