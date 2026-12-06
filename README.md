# BigasTrack

Supply, inventory and distribution monitoring for the rice program of Food Terminal Inc. (FTI), Cebu City.

BigasTrack replaces separate paper and spreadsheet records with one system. Staff record deliveries from the National Food Authority (NFA), keep a running stock ledger, schedule distributions by area, and get forecasts and recommendations from the records they have already entered.

## What it does

| Module | Purpose |
| --- | --- |
| Dashboard | Stock level, days of stock, forecast demand, deliveries on the way, a 30-day stock chart, open schedules and recent activity. |
| Decision support | Reorder warnings, restock quantity advice, a 14-day stock outlook, demand by area and a spoilage monitor. |
| Restock requests | Requests to NFA from draft to approval, scheduling and delivery. |
| Receiving | Delivery checks, counts and discrepancy handling. Stock increases only when a delivery is accepted. |
| Stock ledger | An append-only record of every movement: beginning inventory, deliveries, distributions, spoilage, allocations and adjustments. |
| Distribution | Schedules per area, a stock check against each allocation, and the quantity actually released. |
| Reports | Inventory, distribution and delivery reports for any period, exported to Excel or PDF. |
| Users and Settings | Staff accounts and roles, operating parameters, distribution areas and starting stock. |

Beneficiary verification, queueing and payment are intentionally left out. Distribution is recorded as totals per schedule.

## Devices

The interface adapts to phones, tablets and computers. On computers and landscape tablets the navigation sits in a sidebar. On phones and portrait tablets it opens from the menu button, tables turn into cards, and form fields use a size that stops iPhones from zooming in. To keep BigasTrack on a home screen, open the site in Chrome on Android and choose Install app, or in Safari on iPhone or iPad choose Share, then Add to Home Screen.

## Roles

| Role | Can do |
| --- | --- |
| Administrator | Everything, including users, settings, areas and beginning inventory. |
| Inventory staff | Restock requests, receiving, spoilage, other allocations and adjustments. Read-only for distribution. |
| Distribution staff | Schedule distributions and record releases. Read-only for supply and inventory. |

Everyone can view the dashboard, decision support and reports. Permissions are enforced by the Firestore security rules in `firestore.rules`, not only in the interface.

## Technology

React, Vite, Tailwind CSS, React Router, lucide-react, Recharts, Cloud Firestore, Firebase Authentication, ExcelJS and jsPDF (with jspdf-autotable for PDF tables).

## First-time setup

Run these from the project folder in PowerShell.

1. Install the extra packages used by the charts and exports:

   ```powershell
   npm install recharts exceljs jspdf jspdf-autotable
   ```

2. Make sure `.env.local` contains the six `VITE_FIREBASE_...` values from your Firebase web app (the names are listed in `docs/env.example`).

3. Publish the security rules. In the Firebase console open Firestore Database, then Rules, replace everything with the contents of `firestore.rules`, and click Publish.

4. Check that Authentication has Email/Password enabled, and that "Create (sign-up)" is not disabled under Authentication, Settings, User actions. The Users page creates accounts through it.

5. Start the app:

   ```powershell
   npm run dev
   ```

6. Sign in with the administrator account. The first administrator sign-in creates the settings and stock records automatically.

7. Open Settings and review the operating parameters, add the distribution areas, and record the beginning inventory. To try the system before real records exist, use Load demonstration data in the same page.

8. Open Users and add the inventory and distribution staff.

## Project structure

```
src/
  assets/            logo
  components/
    common/          buttons, cards, tables, forms, dialogs
    layout/          sidebar, top bar, app shell
    charts/          Recharts wrappers
    dss/             recommendation list
  constants/         roles, statuses, default settings
  context/           authentication, shared data, notifications
  hooks/             Firestore, analysis and form helpers
  pages/             one folder per module
  routes/            route guard
  services/
    firestore/       all reads, writes and transactions
    export/          Excel and PDF builders
  utils/             dates, formatting, decision support engine, demo data
firestore.rules      security rules
docs/                system overview
```

## Deployment

Build the app with `npm run build`. The output is in `dist`.

Netlify: set the build command to `npm run build`, the publish directory to `dist`, and add the six `VITE_FIREBASE_...` variables under Site settings, Environment variables. `public/_redirects` already handles page refreshes.

Firebase Hosting: `firebase.json` and `.firebaserc` are included.

```powershell
npm install -g firebase-tools
firebase login
npm run build
firebase deploy --only hosting
```

After deploying, add the site's domain in Firebase Authentication, Settings, Authorized domains, or sign-in will be refused.

## Known limits

- The app runs on the free Spark plan, so there is no server code. Stock changes are made in the browser inside Firestore transactions, and the security rules check that each ledger entry matches the change to the stock total. A production system would add Cloud Functions for the same checks.
- Warehouse capacity is enforced by the app and not by the rules.
- Forecasts use only the records entered in BigasTrack. They improve with more days of history, and the decision support page shows how much history they rest on.
- Accounts cannot be deleted from the app. Set them to inactive instead.
- The demonstration data is invented. Remove it with Remove all data in Settings before real use.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| "Access was denied" banner | The rules in `firestore.rules` are not published, or the account profile is missing or inactive. |
| "The system has not been set up yet" | An administrator has not signed in since the database was created. |
| Excel or PDF export fails | Run the `npm install` command in step 1 again, then restart `npm run dev`. |
| Creating a user fails with a sign-up error | Sign-up is disabled in Authentication, Settings, User actions. |
