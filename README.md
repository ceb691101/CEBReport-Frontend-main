# CEB MIS Reports - Frontend

React 19 + TypeScript single-page app for the CEB MIS reporting portal, built with Vite and Tailwind CSS.
It talks to the MIS Reports API (`MISReports_API_Core`, .NET 9, or the older `MISReports_Api_new`,
.NET Framework 4.7.2) under `/misapi`, and to other CEB services (SMART, CBRS, MRMS) through the same proxy.

## Getting started

```bash
npm install
copy .env.example .env   # then fill in the values (ask the team lead)
npm run dev              # http://localhost:5173
```

You need Node.js 20 and access to the CEB network or VPN.

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with the API proxy (`vite.config.ts`) |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the built `dist/` |
| `npm run lint` | ESLint |
| `npm run api` | Start the old API (`MISReports_Api_new`) in 32-bit IIS Express at `http://localhost:44381` |

## Environment variables (`.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_SERVER_API` | Dev proxy target for `/misapi`, `/api`, `/CBRSAPI`, `/CEBINFO_API_2025`, `/smsapi` |
| `VITE_SMART_API` | Dev proxy target for `/SMART_API` (AD login) |
| `VITE_MRMS_API` | Dev proxy target for `/MRMSAPI` |
| `VITE_MISAPI_TARGET` | Optional: send `/misapi` to a local API (`/misapi` prefix removed): Core API `http://localhost:5090` or old API `http://localhost:44381`. Unset = `VITE_SERVER_API`. `VITE_LOCAL_CORE_API` is accepted as an older name. |
| `VITE_API_AUTH` | `true` = log in through the Core API (`/misapi/api/auth/login`, session cookie). Missing or anything else = the browser checks HR/AD itself (works with the old API). |

Restart `npm run dev` after changing `.env`. The Vite proxy only applies in development;
in production the web server (`nginx.conf` in the Docker image) proxies these paths.

## Running an API locally

- **Core API (.NET 9):** in `MISReports_API_Core`, run `dotnet run` (serves `http://localhost:5090/misapi`).
  Set `VITE_MISAPI_TARGET=http://localhost:5090` here.
- **Old API (.NET Framework):** build `MISReports_Api_new/MISReports_Api.sln`, then `npm run api`.
  It expects that repo next to this one; otherwise pass `-ApiRoot <path>` or set `MIS_API_ROOT`.
  The Informix OLE DB provider needs the 32-bit runtime, so the script uses 32-bit IIS Express.
  Set `VITE_MISAPI_TARGET=http://localhost:44381` here.

## Deploying

Build the Docker image (`docker compose up --build`, port 8080), or copy `dist/` to a web server
that proxies the same paths as `nginx.conf` and falls back to `index.html`. When a report needs a
new endpoint, deploy the API under `/misapi` together with the frontend.

# Report notes

### Total customer base

Under General, open Total customer base to automatically load all areas.
The screen shows the detected bill cycle and previous cycle, with a Refresh button.
The results group ordinary `agesmry` counts by province and area, summing
`c00` through `c61` separately for customer types A/G and F.

The screen uses `GET /misapi/api/general/total-customer-base` without parameters.
The API detects the cycle using `SELECT MIN(bill_cycle) FROM areas` and returns
`CurrentCycle`, `CurrentCycleLabel`, `PreviousCycle`, `PreviousCycleLabel`, and `Rows`
inside `data`. Optional `billCycle`, `areaType`, and `locationCode` parameters
still support explicit cycles and Province/Division queries. The `/bill-cycles`
endpoint remains available for callers that need the cycle separately.

In development, this route goes through the `/misapi` proxy (see Running an API locally).
For production, deploy the rebuilt API under `/misapi` alongside the frontend.

Run `Tests/TotalCustomerBase.Query.Smoke.ps1` from the backend directory
to verify the three queries and their parameter binding.
Run `node Tests/TotalCustomerBase.Api.Smoke.mjs http://localhost:5173` to verify
automatic cycle detection, optional filters, and report data through Vite.
Run `node Tests/TotalCustomerBase.UI.Smoke.mjs http://localhost:5173` with Vite
and the API running to verify the report screen in headless Chrome.

### Solar Journals - Retail

The report includes both credit and debit solar journal transactions, with row
numbers, net type, separate Credit (Rs.) and Debit (Rs.) columns, and separate
totals. CSV and PDF exports use the same columns. Rebuild and deploy both the
frontend and API together for these fields.

In local development, `/misapi/api/pucsl/solarJournalsRetail` goes through the
`/misapi` proxy to the API you are running (see Running an API locally).

For production, deploy the rebuilt MISReports API under `/misapi` alongside the
frontend; the Vite development proxy does not apply to a production build.

To verify this report through the frontend proxy, run
`Tests/SolarJournalsRetail.Api.Smoke.ps1 -BaseUri http://localhost:5173 -ApiPrefix /misapi/api`
from the backend directory, using the port of your running Vite server.

Swagger's Solar Journals POST form provides Area Type, Location, and Bill Cycle
dropdowns and submits their values as JSON. Location is disabled for Entire CEB.
Refresh Swagger with Ctrl+F5 after rebuilding the API. Run
`node Tests/SolarJournalsRetail.Swagger.Smoke.mjs` from the backend directory
to verify the fields and POST requests in headless Chrome.

### Government bulk customer age analysis

The report needs `GET api/debtors/bulk/sectors` and
`GET api/debtors/bulk/government-age-analysis` from the updated MISReports API.
The sectors endpoint supplies sectors and the latest 24 available bulk bill cycles.

For local development, run an API as described in Running an API locally;
requests reach it through the `/misapi` proxy.

For production, deploy the rebuilt MISReports API under `/misapi` on the
report server alongside the frontend. A frontend-only deployment leaves the
new report endpoints unavailable.

To check a running API, run `Tests/GovernmentAgeAnalysis.Smoke.ps1` from the
backend directory. Use `-BaseUri http://localhost:5173` to check through Vite.

The Area Type selector offers Province, Division, and Entire CEB. Province and
Division load their location choices from
`GET api/debtors/bulk/government-age-analysis/locations?areaType=Province` (or `Division`).
Reports accept `areaType` and `locationCode`; Entire CEB is the default and
needs no location code. Run `Tests/GovernmentAgeAnalysis.Scope.Smoke.ps1`
against the backend origin to verify geographic filtering and report totals.

Swagger uses the same Area Type choices and automatically loads the matching
province/division options into `locationCode`. Entire CEB disables that dropdown.
After rebuilding the backend, refresh Swagger with Ctrl+F5. To verify the
Swagger dropdowns and generated requests in headless Chrome, run
`node Tests/GovernmentAgeAnalysis.Swagger.Smoke.mjs` from the backend directory.
The check requires a running backend and Chrome; `SWAGGER_TEST_BROWSER` can
override the browser executable path.

The previous routes without `/bulk` remain available as compatibility aliases;
Swagger and the frontend use the bulk routes.
