# ADMIN - Scholar control panel

Independent React application for authorized platform operators. Node.js 24. Run from this directory:

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run build
```

Local URL: http://127.0.0.1:5174. Build output: dist. The /admin development proxy targets http://127.0.0.1:3000; SCHOLAR_API_TARGET can point it at an API fixture. Configure matching ADMIN_ORIGIN in SERVER. This app has its own dependencies, lockfile, TypeScript compiler, assets and import-boundary check.

Bootstrap a platform operator privately using npm.cmd run setup:platform from SERVER. Institution Super Admin membership does not grant control-panel access. Control-panel authentication uses a separate HttpOnly cookie, CSRF token and database session audience; signing out here does not sign out the institution app's distinct session.

Authorized platform operators open the dashboard immediately after email/password sign-in. Authenticator enrollment and verification are not required for control-panel access. Local messages are captured only in SERVER's private CLI inbox; no external email is sent. See [Web 12 security and recovery](../docs/WEB-12-SECURITY.md).

Implemented: owner activation issuance/reissue/revocation, tenant suspension/resumption, platform audit, versioned plans, subscription coverage, immutable subscription invoices, manual payments/reversals and single-use licence keys. Platform authority does not grant access to institution records without a separate membership.

Monitoring is the default signed-in view: summary counts, exact per-currency billing totals, a searchable/filterable tenant directory and institution details with linked onboarding, billing, licence and platform activity histories. Reads recheck current operator authority and clear on connection loss. See [Web 11](../docs/WEB-11-MONITORING.md).

Production hosting must route /admin API requests to the central SERVER. Domain routing will be configured at deployment. Never embed operator passwords or database credentials in this build.
## Plans and subscriptions

Platform operators can create/version plans and assign, renew or cancel institution subscriptions. See [Web 09 usage and access policy](../docs/WEB-09-SUBSCRIPTIONS.md). Prices use integer minor currency units. Subscription assignment does not collect a payment.

## Billing and licences

In Subscriptions, choose Issue invoice for an institution; then use Invoices to record verified manual payments and issue a settled invoice's private key. Institution owners redeem through REACT. Payments supports reversals, and Licences supports unused-key revocation. See [Web 10 workflow and correction rules](../docs/WEB-10-BILLING-LICENCES.md). No payment provider or money transfer is implemented.


Control-panel navigation uses a grouped sidebar. Collapse it to icons on desktop; use Navigation to open the mobile drawer. Escape or the backdrop closes the drawer, and selecting a destination closes it automatically. Navigation state stays in memory.

Tenant management now uses Tenants ? New tenant, with immediate owner access, an editable suggested slug, a free-trial option and tenant-scoped local subdomains. Owner activation is no longer part of the UI. See ../docs/TENANT-MANAGEMENT.md.
