# Security Deposit Interest Payments — Technical Documentation

**System:** CEB MIS Reporting System  
**Module:** General Reports  
**Developed By:** MIS Development Team  
**Date:** 2026-10-29  

---

## 1. Overview

The **Security Deposit Interest Payments** report displays the total interest paid to electricity consumers (Bulk and Ordinary) on their security deposits for a selected billing month, grouped by tariff type. The report supports filtering by Area, Province, Division, or Entire CEB.

---

## 2. System Architecture — How Frontend (JS) Talks to Backend (C#)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        USER'S BROWSER                                   │
│          http://localhost:5174  (Vite Dev Server / React App)           │
│                                                                         │
│   React Component (SecurityDepositInterestPayments.tsx)                 │
│   │                                                                     │
│   │  fetch("/misapi/api/security-deposit-interest/billcycles?type=bulk")│
│   │  fetch("/misapi/api/security-deposit-interest/report")  POST JSON   │
│   ▼                                                                     │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  HTTP Request to localhost:5174
                                │  (same origin — no CORS issue)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    VITE DEV SERVER (vite.config.ts)                     │
│                    Port: 5173 or 5174                                   │
│                                                                         │
│   Proxy Rule:                                                           │
│   "/misapi/api/security-deposit-interest"  →  localhost:44381           │
│   Rewrites path:  /misapi/api/...  →  /api/...                         │
│                                                                         │
│   (Vite acts as a middle-man — browser talks to Vite,                  │
│    Vite forwards the request to IIS Express backend)                    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  Forwarded HTTP Request
                                │  /api/security-deposit-interest/...
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             IIS EXPRESS — C# Web API Backend                            │
│             Port: 44381  (http://localhost:44381)                       │
│                                                                         │
│   GeneralController.cs                                                  │
│   │                                                                     │
│   ├── GET  /api/security-deposit-interest/billcycles?type=bulk          │
│   │        → SecurityDepositInterestDao.GetBulkBillCycles(36)           │
│   │                                                                     │
│   └── POST /api/security-deposit-interest/report                        │
│            → SecurityDepositInterestDao.GetReportData(request)          │
│                                                                         │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │  Informix OLE DB Connection
                                ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                      INFORMIX DATABASE                                   │
│                                                                          │
│   ┌──────────────────────────┐   ┌───────────────────────────────────┐  │
│   │ billhsbhq@bulkinfdb1     │   │ billsmry@hqinfdb10                │  │
│   │ (BULK consumers)         │   │ (ORDINARY consumers)              │  │
│   │                          │   │                                   │  │
│   │  • transac               │   │  • transmry                       │  │
│   │  • customer              │   │  • tariff_code                    │  │
│   │  • tariff_desc           │   │  • areas                          │  │
│   │  • areas                 │   │                                   │  │
│   │  • sec_dep_int_rate      │   │                                   │  │
│   └──────────────────────────┘   └───────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

---

### 2.1 Step-by-Step Request Flow

#### Step 1 — User Opens the Page
React component mounts. `useEffect` automatically fires two fetch calls:
```
GET /misapi/api/security-deposit-interest/billcycles?type=bulk   ← bill cycles load
GET /misapi/api/bulk/areas                                        ← areas load
GET /misapi/api/bulk/province                                     ← provinces load
GET /misapi/api/bulk/region                                       ← divisions load
```

#### Step 2 — Vite Proxy Intercepts
`vite.config.ts` proxy rule matches the path `/misapi/...`:
```typescript
"/misapi/api/security-deposit-interest": {
  target: "http://localhost:44381",
  rewrite: (path) => path.replace(/^\/misapi/, ""),
}
// Result: /misapi/api/.../billcycles  →  /api/.../billcycles
```

#### Step 3 — C# Controller Receives Request
`GeneralController.cs` → `GetSecurityDepositInterestBillCycles()` method runs:
```csharp
[HttpGet]
[Route("security-deposit-interest/billcycles")]
public IHttpActionResult GetSecurityDepositInterestBillCycles([FromUri] string type = "bulk")
{
    var cycles = isBulk 
        ? _securityDepositInterestDao.GetBulkBillCycles(36)
        : _securityDepositInterestDao.GetOrdinaryBillCycles();

    return Ok(new { data = cycles, errorMessage = (string)null });
}
```

#### Step 4 — DAO Queries Informix Database
`SecurityDepositInterestDao.cs` opens OLE DB connection and runs SQL:
```sql
SELECT MAX(added_blcy) FROM transac   -- billhsbhq@bulkinfdb1
```

#### Step 5 — Response Returns to Browser
```
Informix DB → C# DAO → Controller (JSON) → Vite Proxy → React Component → UI Dropdown
```

#### Step 6 — User Clicks "Generate Report"
React sends POST request:
```javascript
const payload = {
  ReportType: "Bulk",
  BillCycle: 457,
  Category: "Entire CEB",
  CategoryValue: ""
};

fetch("/misapi/api/security-deposit-interest/report", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload)
});
```

#### Step 7 — Report Data Renders in UI
C# returns JSON → React sets `reportData` state → Table renders with tariff rows + grand total.

---

### 2.2 Why the Proxy is Needed

| Situation | URL Used | Why |
|-----------|----------|-----|
| **Localhost Dev** | `localhost:5174/misapi/api/...` → Vite rewrites → `localhost:44381/api/...` | Browser and API on different ports = CORS blocked without proxy |
| **Production Server** | `http://10.128.1.126/misapi/api/...` | Both served from same IIS server, no proxy needed |

> **Vite Proxy** solves the **CORS (Cross-Origin Resource Sharing)** problem during development. The browser thinks it's talking to `localhost:5174` (same origin), but Vite secretly forwards the request to `localhost:44381` (the C# API).

---

## 3. Files Created / Modified

### Backend (C#) — `D:\CEB Projects\BackEnd\MISReports_Api_new`

| File | Type | Description |
|------|------|-------------|
| `Models/General/SecurityDepositInterestModel.cs` | ✅ **New** | Request/Response DTOs (Data Transfer Objects) |
| `DAL/General/SecurityDepositInterestDao.cs` | ✅ **New** | Database access layer — all SQL queries |
| `Controllers/GeneralController.cs` | ✏️ **Modified** | Added 2 new API endpoints (lines 953–996) |
| `MISReports_Api.csproj` | ✏️ **Modified** | Added `<Compile Include>` entries for both new files |

### Frontend (React/TypeScript) — `d:\CEB Projects\FrontEnd\CEBReport-Frontend-main`

| File | Type | Description |
|------|------|-------------|
| `src/mainTopics/general/SecurityDepositInterestPayments.tsx` | ✅ **New** | Main report component (form + report view) |
| `src/mainTopics/general/SecurityDepositInterestPaymentsBulk.tsx` | ✅ **New** | Re-export alias file |
| `src/utils/reportComponentRegistry.ts` | ✏️ **Modified** | Imported & mapped with 6 aliases |
| `src/pages/General.tsx` | ✏️ **Modified** | Report card added (2nd card after Meter Reading) |
| `src/pages/BillingFinanceReports.tsx` | ✏️ **Modified** | Report card added as first card |
| `vite.config.ts` | ✏️ **Modified** | Proxy rules added for new API endpoints |

---

## 3. Database Information

### 3.1 Bulk Consumers

- **Database:** `billhsbhq@bulkinfdb1`
- **Connection:** Informix OLE DB (`Provider=Ifxoledbc`)
- **User:** `payquery`

| Table | Purpose | Key Filter |
|-------|---------|-----------|
| `transac` | Transaction data | `txn_type = 'ISDA'` |
| `customer` | Customer master | Join: `acc_nbr` |
| `tariff_desc` | Tariff description | Join: `tariff` |
| `areas` | Area/Province/Division | Join: `area_code` |
| `sec_dep_int_rate` | Interest rate table | `year(from_date) = ?` |

### 3.2 Ordinary Consumers

- **Database:** `billsmry@hqinfdb10`
- **Connection:** Informix OLE DB (`Provider=Ifxoledbc`)
- **User:** `payquery`

| Table | Purpose | Key Filter |
|-------|---------|-----------|
| `transmry` | Transaction summary | `tran_code = 'NB'` |
| `tariff_code` | Tariff name | Join: `tariff_code` |
| `areas` | Area/Province/Division | Join: `area_code` |

---

## 4. SQL Queries

### 4.1 Get Max Bill Cycle (Bulk)
```sql
SELECT MAX(added_blcy) FROM transac
```
> Returns latest bill cycle number. Last 36 cycles are generated from this.

---

### 4.2 Get Distinct Bill Cycles (Ordinary)
```sql
SELECT DISTINCT bill_cycle 
FROM transmry 
WHERE tran_code = 'NB' 
ORDER BY bill_cycle DESC
```
> Returns all bill cycles that have ordinary security deposit interest records.

---

### 4.3 Get Interest Rate
```sql
SELECT rate 
FROM sec_dep_int_rate 
WHERE year(from_date) = ?
-- Parameter: year (e.g. 2026)
```
> Fetched from `billhsbhq@bulkinfdb1`. Used for both Bulk and Ordinary reports.

---

### 4.4 Bulk Report — Entire CEB
```sql
SELECT d.tariff_desc, SUM(t.txn_amt) AS total_amt
FROM transac t, customer c, tariff_desc d
WHERE t.acc_nbr = c.acc_nbr
  AND t.added_blcy = ?          -- Parameter: BillCycle (e.g. 457)
  AND t.txn_type = 'ISDA'
  AND c.tariff = d.tariff
GROUP BY 1
ORDER BY 1
```

### 4.5 Bulk Report — By Area
```sql
SELECT d.tariff_desc, SUM(t.txn_amt) AS total_amt
FROM transac t, customer c, tariff_desc d, areas a
WHERE t.acc_nbr = c.acc_nbr
  AND t.added_blcy = ?          -- Parameter 1: BillCycle
  AND t.txn_type = 'ISDA'
  AND c.tariff = d.tariff
  AND a.area_code = c.area_cd
  AND a.area_code = ?           -- Parameter 2: AreaCode (e.g. "43")
GROUP BY 1
ORDER BY 1
```

### 4.6 Bulk Report — By Province
```sql
SELECT d.tariff_desc, SUM(t.txn_amt) AS total_amt
FROM transac t, customer c, tariff_desc d, areas a
WHERE t.acc_nbr = c.acc_nbr
  AND t.added_blcy = ?          -- Parameter 1: BillCycle
  AND t.txn_type = 'ISDA'
  AND c.tariff = d.tariff
  AND a.area_code = c.area_cd
  AND a.prov_code = ?           -- Parameter 2: ProvinceCode
GROUP BY 1
ORDER BY 1
```

### 4.7 Bulk Report — By Division
```sql
SELECT d.tariff_desc, SUM(t.txn_amt) AS total_amt
FROM transac t, customer c, tariff_desc d, areas a
WHERE t.acc_nbr = c.acc_nbr
  AND t.added_blcy = ?          -- Parameter 1: BillCycle
  AND t.txn_type = 'ISDA'
  AND c.tariff = d.tariff
  AND a.area_code = c.area_cd
  AND a.region = ?              -- Parameter 2: DivisionCode
GROUP BY 1
ORDER BY 1
```

---

### 4.8 Ordinary Report — Entire CEB
```sql
SELECT b.tariff_name, SUM(a.tran_amt) AS total_amt
FROM transmry a, tariff_code b
WHERE a.tran_code = 'NB'
  AND a.bill_cycle = ?          -- Parameter: BillCycle
  AND a.tariff_code = b.tariff_code
GROUP BY b.tariff_name
ORDER BY b.tariff_name
```

### 4.9 Ordinary Report — By Area
```sql
SELECT b.tariff_name, SUM(a.tran_amt) AS total_amt
FROM transmry a, tariff_code b
WHERE a.tran_code = 'NB'
  AND a.bill_cycle = ?          -- Parameter 1: BillCycle
  AND a.area_code = ?           -- Parameter 2: AreaCode
  AND a.tariff_code = b.tariff_code
GROUP BY b.tariff_name
ORDER BY b.tariff_name
```

### 4.10 Ordinary Report — By Province
```sql
SELECT b.tariff_name, SUM(a.tran_amt) AS total_amt
FROM transmry a, tariff_code b, areas c
WHERE a.tran_code = 'NB'
  AND a.bill_cycle = ?          -- Parameter 1: BillCycle
  AND c.prov_code = ?           -- Parameter 2: ProvinceCode
  AND a.tariff_code = b.tariff_code
  AND a.area_code = c.area_code
GROUP BY b.tariff_name
ORDER BY b.tariff_name
```

### 4.11 Ordinary Report — By Division
```sql
SELECT b.tariff_name, SUM(a.tran_amt) AS total_amt
FROM transmry a, tariff_code b, areas c
WHERE a.tran_code = 'NB'
  AND a.bill_cycle = ?          -- Parameter 1: BillCycle
  AND c.region = ?              -- Parameter 2: DivisionCode
  AND a.tariff_code = b.tariff_code
  AND a.area_code = c.area_code
GROUP BY b.tariff_name
ORDER BY b.tariff_name
```

> **Note:** `GROUP BY 1 / ORDER BY 1` is Informix positional syntax (column 1 = first SELECT column). Both Bulk and Ordinary group and sort results alphabetically by tariff name/description.

---

## 5. API Endpoints

**Base URL (Local):** `http://localhost:44381`  
**Base URL (Server):** `http://10.128.1.126/misapi`  
**Controller Route Prefix:** `api/` (via `[RoutePrefix("api")]`)

---

### 5.1 GET — Bill Cycles

```
GET /api/security-deposit-interest/billcycles?type={bulk|ordinary}
```

**Query Parameter:**

| Parameter | Type | Required | Values | Default |
|-----------|------|----------|--------|---------|
| `type` | string | No | `bulk`, `ordinary` | `bulk` |

**Sample Request (Swagger / cURL):**
```
GET http://localhost:44381/api/security-deposit-interest/billcycles?type=bulk
```

**Sample Response — Success:**
```json
{
  "data": [
    { "BillCycle": 457, "Display": "457 - Sep 2026", "Code": "457" },
    { "BillCycle": 456, "Display": "456 - Aug 2026", "Code": "456" },
    { "BillCycle": 455, "Display": "455 - Jul 2026", "Code": "455" }
  ],
  "errorMessage": null
}
```

**Sample Response — Error:**
```json
{
  "data": null,
  "errorMessage": "Connection error: ..."
}
```

> - **Bulk:** Returns last 36 bill cycles calculated from `MAX(added_blcy)` in `transac`.
> - **Ordinary:** Returns distinct bill cycles from `transmry WHERE tran_code='NB'`.

---

### 5.2 POST — Generate Report

```
POST /api/security-deposit-interest/report
Content-Type: application/json
```

**Request Body (JSON):**

```json
{
  "ReportType": "Bulk",
  "BillCycle": 457,
  "Category": "Entire CEB",
  "CategoryValue": ""
}
```

**Request Parameters:**

| Field | Type | Required | Values | Description |
|-------|------|----------|--------|-------------|
| `ReportType` | string | ✅ Yes | `"Bulk"`, `"Ordinary"` | Consumer type |
| `BillCycle` | int | ✅ Yes | e.g. `457` | Bill cycle number (must be > 0) |
| `Category` | string | ✅ Yes | `"Area"`, `"Province"`, `"Division"`, `"Entire CEB"` | Report scope |
| `CategoryValue` | string | Conditional | area_code / prov_code / region | Required unless Category = "Entire CEB" |

**Example Inputs by Category:**

| Category | CategoryValue Example |
|----------|----------------------|
| `Area` | `"43"` (area_code) |
| `Province` | `"3"` (prov_code) |
| `Division` | `"2"` (region code) |
| `Entire CEB` | `""` (empty string) |

---

**Sample Response — Success:**
```json
{
  "data": {
    "ReportType": "Bulk",
    "BillCycle": 457,
    "BillCycleLabel": "457 - Sep 2026",
    "Category": "Entire CEB",
    "CategoryValue": "",
    "InterestRate": 0.687,
    "InterestYear": 2026,
    "GrandTotal": 47979600.98,
    "Rows": [
      { "TariffName": "HV Bulk Supply",     "TotalAmount": 15234567.50 },
      { "TariffName": "Industrial Bulk",    "TotalAmount": 18456789.23 },
      { "TariffName": "LV Bulk Supply",     "TotalAmount": 14288244.25 }
    ]
  },
  "errorMessage": null
}
```

**Sample Response — Validation Error:**
```json
{
  "data": null,
  "errorMessage": "A valid Bill Cycle is required."
}
```

**Sample Response — No Data:**
```json
{
  "data": {
    "ReportType": "Bulk",
    "BillCycle": 457,
    "BillCycleLabel": "457 - Sep 2026",
    "InterestRate": 0.687,
    "InterestYear": 2026,
    "GrandTotal": 0.00,
    "Rows": []
  },
  "errorMessage": null
}
```

---

## 6. Frontend — Form Parameters (UI)

**File:** `src/mainTopics/general/SecurityDepositInterestPayments.tsx`  
**URL:** `http://localhost:5174` → General Reports → Security Deposit Interest Payments

### 6.1 Form Dropdowns

| Field | Label | Options | Auto-loads From |
|-------|-------|---------|----------------|
| Consumer Type | Select Consumer Type | Bulk Consumers, Ordinary Consumers | Static |
| Select Month | Select Month | e.g. "457 - Sep 2026" | API: `GET /billcycles?type=...` (auto-refreshes when Consumer Type changes) |
| Report Category | Select Report Category | Area, Province, Division, Entire CEB | Static |
| Select Area / Province / Division | Select Area / Province / Division | Loaded from API | API: `GET /api/bulk/areas`, `/api/bulk/province`, `/api/bulk/region` |

### 6.2 Form Validation Rules

| Condition | Generate Report Button |
|-----------|----------------------|
| Bill Cycle not selected | ❌ Disabled |
| Category = "Entire CEB" | ✅ Enabled (no sub-select needed) |
| Category ≠ "Entire CEB" AND sub-value not selected | ❌ Disabled |
| All required values selected | ✅ Enabled |

### 6.3 Report Output Columns

| Column | Description |
|--------|-------------|
| `#` | Sequential row number |
| `Tariff Description` | Tariff type name (from DB) |
| `Interest Paid Amount (LKR)` | Total interest amount, formatted with commas (2 decimal places) |
| **Grand Total** | Sum of all rows (shown in footer, maroon color) |

### 6.4 Report Header Information

Displayed above the table after generation:

| Label | Example Value |
|-------|--------------|
| Report Category | `Entire CEB (All Island)` |
| Bill Month | `457 - Sep 2026` |
| Applicable Interest Rate | `0.687%` |

---

## 7. Report Actions (Buttons)

| Button | Color | Action |
|--------|-------|--------|
| **CSV** | Blue | Downloads `.csv` file with report data + headers |
| **PDF** | Green | Opens print dialog with formatted HTML table |
| **Back to Form** | Maroon | Returns to input form (clears report view) |

### 7.1 CSV File Format

**File Name:** `SecurityDepositInterest_Bulk_Cycle457.csv`

```
"CEYLON ELECTRICITY BOARD"
"Security Deposit Interest Payments - Bulk"
"Bill Month : 457 - Sep 2026"
"Report Category : Entire CEB (Entire CEB (All Island))"
"Applicable Interest Rate : 0.687%"
"Generated At : 10/29/2026, 9:35:00 AM"

"#","Tariff Description","Interest Paid Amount (LKR)"
1,"HV Bulk Supply",15234567.50
2,"Industrial Bulk",18456789.23
3,"LV Bulk Supply",14288244.25
,Grand Total,47979600.98
```

---

## 8. Proxy Configuration (vite.config.ts)

```typescript
"/misapi/api/security-deposit-interest": {
  target: env.VITE_LOCAL_API || "http://localhost:44381",
  rewrite: (path) => path.replace(/^\/misapi/, ""),
},
"/api/security-deposit-interest": {
  target: env.VITE_LOCAL_API || "http://localhost:44381",
}
```

> Vite dev server (port `5173`/`5174`) forwards `/misapi/api/security-deposit-interest/*` → `localhost:44381/api/security-deposit-interest/*`

---

## 9. Bill Cycle Number to Month Conversion

Bill cycles are sequential numbers starting from August 1988 (Cycle 1).

**Formula:**
```
baseYear  = 1988
baseMonth = 8
totalMonths = baseMonth + (cycle - 1)
year  = baseYear + (totalMonths / 12)   [integer division]
month = totalMonths % 12                [0 = Jan, 1 = Feb, ..., 11 = Dec]
```

**Examples:**

| Cycle | Year | Month | Label |
|-------|------|-------|-------|
| 457 | 2026 | Sep | "457 - Sep 2026" |
| 456 | 2026 | Aug | "456 - Aug 2026" |
| 437 | 2025 | Jan | "437 - Jan 2025" |

---

## 10. Live Test Results (Verified)

| Test | Input | Result |
|------|-------|--------|
| Bulk — Entire CEB — Cycle 457 | `ReportType: Bulk, BillCycle: 457, Category: Entire CEB` | ✅ GrandTotal: Rs. 47,979,600.98, InterestRate: 0.687% |
| Ordinary — Entire CEB — Cycle 450 | `ReportType: Ordinary, BillCycle: 450, Category: Entire CEB` | ✅ GrandTotal: Rs. 39,866,440.83 |
| Bulk — Area 43 — Cycle 457 | `ReportType: Bulk, BillCycle: 457, Category: Area, CategoryValue: "43"` | ✅ GrandTotal: Rs. 750,844.99 |
| GET Bill Cycles (Bulk) | `type=bulk` | ✅ 36 cycles returned (457 → 422) |
| GET Bill Cycles (Ordinary) | `type=ordinary` | ✅ 8 cycles returned (sparse yearly) |

---

## 11. Notes

- **Interest Rate Source:** Always from `billhsbhq@bulkinfdb1 → sec_dep_int_rate` table, regardless of Bulk/Ordinary selection.
- **Ordinary** consumer data only has records for select years (not all 36 months), so fewer bill cycles appear in the Ordinary dropdown.
- **Server Deployment:** These endpoints are only on localhost. Not yet deployed to `http://10.128.1.126/misapi`.
- **Build Status:** Backend: `0 Errors ✅` | Frontend: `✓ built in 15.71s ✅`
