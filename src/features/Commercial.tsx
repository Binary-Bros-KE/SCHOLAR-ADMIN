import type { ReactNode } from "react";
export type CommercialRow = {
  id?: string;
  school_id?: string;
  school_name?: string;
  plan_id?: string;
  plan_name?: string;
  amount_minor?: string;
  paid_minor?: string;
  currency?: string;
  invoice_id?: string;
  method?: string;
  reference?: string;
  received_at?: string;
  reversed_at?: string;
  voided?: boolean;
  licence_redeemed?: boolean;
  reversal_reason?: string;
  status?: string;
  expires_at?: string;
  starts_at?: string;
  ends_at?: string;
};
export function commercialInput(
  action: string,
  form: FormData,
  row?: CommercialRow,
  version = 0,
): Record<string, unknown> | null {
  const reason = form.get("reason");
  const iso = (name: string) => new Date(String(form.get(name))).toISOString();
  if (action === "invoice.issue")
    return {
      schoolId: row?.id,
      planId: form.get("planId"),
      startsAt: iso("startsAt"),
      endsAt: iso("endsAt"),
      graceDays: Number(form.get("graceDays")),
      subscriptionVersion: version,
      reason,
    };
  if (action === "payment.record")
    return {
      invoiceId: row?.id,
      amountMinor: Number(form.get("amountMinor")),
      method: form.get("method"),
      reference: form.get("reference"),
      receivedAt: iso("receivedAt"),
      reason,
    };
  if (action === "licence.issue") return { invoiceId: row?.id, reason };
  if (["invoice.void", "payment.reverse", "licence.revoke"].includes(action))
    return { reason };
  return null;
}
export function CommercialFields({
  action,
  row,
}: {
  action: string;
  row?: CommercialRow;
}) {
  if (action === "invoice.issue")
    return (
      <>
        <p>
          Create an invoice for one agreed plan interval. Coverage dates are
          explicit and replace existing coverage when its licence is redeemed.
          Include any remaining coverage. Price and currency are copied from the
          selected plan.
        </p>
        <label>
          Invoice plan ID
          <input name="planId" defaultValue={row?.plan_id} required />
        </label>
        <label>
          Invoice coverage starts
          <input name="startsAt" type="datetime-local" required />
        </label>
        <label>
          Invoice coverage ends
          <input name="endsAt" type="datetime-local" required />
        </label>
        <label>
          Invoice grace days
          <input
            name="graceDays"
            type="number"
            min="0"
            max="30"
            defaultValue="0"
            required
          />
        </label>
      </>
    );
  if (action === "payment.record")
    return (
      <>
        <p>
          Record money you have already verified receiving. This does not
          transfer money or activate coverage. Currency: {row?.currency}.
          Remaining balance:{" "}
          {row &&
            String(
              BigInt(row.amount_minor ?? 0) - BigInt(row.paid_minor ?? 0),
            )}{" "}
          minor units.
        </p>
        <label>
          Payment amount in minor units
          <input
            name="amountMinor"
            type="number"
            min="1"
            max="999999999999"
            step="1"
            required
          />
        </label>
        <label>
          Payment method
          <select name="method">
            <option value="bank">Bank transfer</option>
            <option value="mobile_money">Mobile money</option>
            <option value="cash">Cash</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Payment reference
          <input name="reference" maxLength={200} required />
        </label>
        <label>
          Received at
          <input name="receivedAt" type="datetime-local" required />
        </label>
      </>
    );
  if (action === "licence.issue")
    return (
      <p>
        Generate a private single-use key for this settled invoice. It expires
        within seven days. Reissuing invalidates its previous pending key. The
        key is tied to this institution and the subscription version recorded on
        its invoice.
      </p>
    );
  if (action === "payment.reverse")
    return (
      <p>
        Reverse this entire payment record. The original remains in history and
        pending licence keys are revoked. Redeemed coverage stays in effect;
        review it separately in Subscriptions if access needs cancellation. This
        does not refund money.
      </p>
    );
  if (action === "invoice.void")
    return (
      <p>
        Void this unpaid invoice and revoke its pending keys. Reverse payments
        first. An invoice with redeemed coverage cannot be voided.
      </p>
    );
  if (action === "licence.revoke")
    return (
      <p>
        Revoke this unused key. To end already redeemed coverage, use
        Subscriptions.
      </p>
    );
  return null;
}
export function CommercialRecords({
  section,
  rows,
  open,
  disabled,
}: {
  section: string;
  rows: CommercialRow[];
  open: (action: string, row: CommercialRow) => void;
  disabled: boolean;
}) {
  const button = (
    label: string,
    action: string,
    row: CommercialRow,
  ): ReactNode => (
    <button
      className="text-button"
      disabled={disabled}
      onClick={() => open(action, row)}
    >
      {label}
    </button>
  );
  return (
    <div
      className="table-scroll"
      role="region"
      aria-label="Billing records"
      tabIndex={0}
    >
      <table>
        <caption>
          {section === "invoices"
            ? "Subscription invoices"
            : section === "payments"
              ? "Manual subscription payments"
              : "Institution licence keys"}
        </caption>
        <thead>
          <tr>
            {["Institution / ID", "Details", "Status", "Actions"].map(
              (label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                {r.school_name}
                <br />
                <code>{r.id}</code>
              </td>
              {section === "invoices" ? (
                <>
                  <td>
                    {r.plan_name}
                    <br />
                    {r.currency} {r.amount_minor} minor units
                    <br />
                    {r.starts_at &&
                      new Date(r.starts_at).toLocaleString()} —{" "}
                    {r.ends_at && new Date(r.ends_at).toLocaleString()}
                  </td>
                  <td>
                    {r.voided
                      ? "Voided"
                      : r.paid_minor === r.amount_minor
                        ? "Settled"
                        : "Awaiting payment"}
                    <br />
                    Paid: {r.paid_minor} minor units
                    {r.licence_redeemed && <p>Coverage redeemed</p>}
                  </td>
                  <td>
                    {!r.voided && (
                      <>
                        {r.paid_minor !== r.amount_minor &&
                          button("Record payment", "payment.record", r)}
                        {r.paid_minor === r.amount_minor &&
                          !r.licence_redeemed &&
                          button("Issue / reissue licence", "licence.issue", r)}
                        {r.paid_minor === "0" &&
                          !r.licence_redeemed &&
                          button("Void invoice", "invoice.void", r)}
                      </>
                    )}
                  </td>
                </>
              ) : section === "payments" ? (
                <>
                  <td>
                    {r.currency} {r.amount_minor} minor units
                    <br />
                    {r.method}: {r.reference}
                    <br />
                    Invoice: <code>{r.invoice_id}</code>
                    <br />
                    {r.received_at && new Date(r.received_at).toLocaleString()}
                  </td>
                  <td>
                    {r.reversed_at ? "Reversed" : "Recorded"}
                    {r.reversal_reason && <p>{r.reversal_reason}</p>}
                  </td>
                  <td>
                    {!r.reversed_at &&
                      button("Reverse payment", "payment.reverse", r)}
                  </td>
                </>
              ) : (
                <>
                  <td>
                    {r.plan_name}
                    <br />
                    Invoice: <code>{r.invoice_id}</code>
                    <br />
                    Redeem before:{" "}
                    {r.expires_at && new Date(r.expires_at).toLocaleString()}
                  </td>
                  <td>{r.status}</td>
                  <td>
                    {["pending", "expired"].includes(r.status ?? "") &&
                      button("Revoke licence", "licence.revoke", r)}
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
