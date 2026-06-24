# Camp — Medical Camp Management System

## Complete Project Documentation & Handover Guide

---

## 1. Project Overview

| Field | Detail |
|---|---|
| **Project Name** | **Camp** (Medical Camp Management System) |
| **Problem Solved** | Digitizes the workflow of medical health camps — replacing paper-based tracking of employee medical screenings with a real-time, multi-user web application backed by a Google Sheets database |
| **Primary Purpose** | Enable medical staff and administrators to register employees, record results of 15+ medical tests (blood, urine, vision, audiometry, ECG, X-ray, etc.), and monitor camp-wide test completion status in real time |
| **Target Users** | Medical camp staff (nurses, technicians, doctors) and camp administrators at **Genetik Health** |
| **Business Model** | Internal tool — no monetization; deployed for use at corporate/industrial medical camps |
| **Core User Journeys** | 1. **Admin registers** → logs in → adds new employees → records/edits medical data → views test-completion dashboard<br>2. **Staff member registers** → logs in → searches for employee → records test results → saves |

---

## 2. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| **Frontend Framework** | React (with TypeScript) | 19.2.5 |
| **Build Tool** | Vite | 8.0.10 |
| **Language** | TypeScript | 6.0.2 |
| **CSS/UI Framework** | TailwindCSS 3 | 3.4.19 |
| **Routing** | React Router DOM | 7.15.0 |
| **Animations** | Framer Motion | 12.38.0 |
| **Icons** | Lucide React | 1.14.0 |
| **Class Utilities** | clsx + tailwind-merge | 2.1.1 / 3.5.0 |
| **Backend** | Google Apps Script (GAS) | N/A (serverless) |
| **Database** | Google Sheets (2 sheets) | N/A |
| **Authentication** | Custom email-based lookup against Google Sheets | N/A |
| **Hosting** | Vercel (static SPA) | N/A |
| **Deployment** | Vercel (auto-deploy from Git) | N/A |
| **State Management** | React Context API (`AuthContext`) | Built-in |
| **Linting** | ESLint with typescript-eslint | 10.2.1 |
| **PostCSS** | autoprefixer + tailwindcss | 8.5.14 |

---

## 3. Project Structure

```
d:\Camp\
├── .env                          # Environment variables (GAS URL)
├── .gitignore                    # Git ignore rules
├── Code.gs                       # Google Apps Script backend (deployed separately)
├── README.md                     # Default Vite template readme
├── index.html                    # SPA entry point
├── package.json                  # Dependencies & scripts
├── package-lock.json             # Dependency lock file
├── vite.config.ts                # Vite build configuration
├── tailwind.config.js            # Tailwind CSS theme + teal palette
├── postcss.config.js             # PostCSS plugin chain
├── eslint.config.js              # ESLint flat config
├── tsconfig.json                 # Root TS config (references only)
├── tsconfig.app.json             # App-specific TS config
├── tsconfig.node.json            # Node-specific TS config
├── vercel.json                   # SPA rewrite rules for Vercel
├── public/                       # Static assets served at root
│   ├── favicon.svg               # Browser tab icon
│   ├── icons.svg                 # SVG sprite sheet
│   └── logo.jpeg                 # Genetik Health company logo (~933KB)
├── dist/                         # Production build output (gitignored)
└── src/                          # Application source code
    ├── main.tsx                  # React root mount
    ├── App.tsx                   # Router, auth provider, route guards
    ├── App.css                   # Legacy CSS (unused Vite template styles)
    ├── index.css                 # Global styles, Tailwind directives, glass-panel
    ├── assets/                   # Bundled static assets
    │   ├── hero.png              # Unused template asset
    │   ├── react.svg             # Unused template asset
    │   └── vite.svg              # Unused template asset
    ├── components/               # Reusable UI components
    │   └── MedicalRecordModal.tsx # 528-line modal form for all medical data entry
    ├── contexts/                 # React Context providers
    │   └── AuthContext.tsx       # Auth state, CRUD operations, data fetching
    ├── lib/                      # Utility functions
    │   └── utils.ts              # cn() — Tailwind class merge helper
    ├── pages/                    # Route-level page components
    │   ├── Login.tsx             # Login / Registration page
    │   ├── Dashboard.tsx         # Employee list + search + record management
    │   └── TestStatus.tsx        # Admin-only test completion stats grid
    ├── services/                 # API layer
    │   └── api.ts                # Fetch wrapper for GAS backend
    └── types/                    # TypeScript type definitions
        └── index.ts              # Employee, SystemUser, ApiResponse interfaces
```

### Folder Purpose Summary

| Folder | Purpose |
|---|---|
| [src/components](file:///d:/Camp/src/components) | Reusable UI components (currently only the medical record modal) |
| [src/contexts](file:///d:/Camp/src/contexts) | React Context providers — the single `AuthContext` handles auth + all data operations |
| [src/lib](file:///d:/Camp/src/lib) | Shared utility functions |
| [src/pages](file:///d:/Camp/src/pages) | Top-level page components mapped to routes |
| [src/services](file:///d:/Camp/src/services) | API abstraction layer over the Google Apps Script backend |
| [src/types](file:///d:/Camp/src/types) | TypeScript interfaces and type definitions |
| [public](file:///d:/Camp/public) | Static assets served as-is (logo, favicon) |

---

## 4. Features

### 4.1 User Authentication (Email-Based)

| Field | Detail |
|---|---|
| **Purpose** | Allow medical staff to identify themselves; first user becomes Admin |
| **Status** | ✅ Implemented |
| **Frontend** | [Login.tsx](file:///d:/Camp/src/pages/Login.tsx) |
| **Backend** | `doGet` (fetchData) + `doPost` (addRow) in [Code.gs](file:///d:/Camp/Code.gs) |
| **Database** | `SystemUsers` sheet |
| **Limitations** | No password — email-only lookup. Session stored in `localStorage` (no expiry/token rotation). No email verification. |

### 4.2 Employee Registration (Admin Only)

| Field | Detail |
|---|---|
| **Purpose** | Allow admins to register new employees for the medical camp |
| **Status** | ✅ Implemented |
| **Frontend** | [Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx) (Add Registration button) → [MedicalRecordModal.tsx](file:///d:/Camp/src/components/MedicalRecordModal.tsx) (new mode) |
| **Backend** | `doPost` → `handleSaveRow` (addRow action) |
| **Database** | `MedicalRecords` sheet |
| **Limitations** | Duplicate detection is client-side only (by EmployeeID). Admin-only access enforced only in UI (no backend role check). |

### 4.3 Medical Record Editing

| Field | Detail |
|---|---|
| **Purpose** | Record and update medical test results for each employee |
| **Status** | ✅ Implemented |
| **Frontend** | [MedicalRecordModal.tsx](file:///d:/Camp/src/components/MedicalRecordModal.tsx) — 528-line comprehensive form |
| **Backend** | `doPost` → `handleSaveRow` (updateRow action) with smart merge |
| **Database** | `MedicalRecords` sheet |
| **Limitations** | No audit trail beyond `UpdatedBy` + `Timestamp`. No concurrent edit conflict resolution UI (backend uses script lock). |

**Tests covered in the modal form:**

| Section | Fields |
|---|---|
| Employee Profile | SlNo, EmployeeID, FullName, Department, Age, Gender |
| Anthropometric | Height (cm), Weight (kg) |
| Vital Signs | Blood Pressure, Pulse |
| Lab Investigations | Blood Test, Vaccine, Urine Test, Stool Test, Sputum Test |
| Audiometry | Right Ear, Left Ear, Deaf (Yes/No) |
| Pulmonary (PFT) | Spirometry (Done/N/A) |
| Vision Screening | Right Eye, Left Eye, Colour Blindness (Normal/Abnormal) |
| ECG | ECG Status (Done/N/A) |
| X-Ray | X-Ray Status (Done/N/A) |
| Doctor Consultation | Free-text notes |

### 4.4 Employee Search

| Field | Detail |
|---|---|
| **Purpose** | Quickly find employees by name, ID, or serial number |
| **Status** | ✅ Implemented |
| **Frontend** | [Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx) — search bar with `useMemo` filtering |
| **Backend** | N/A (client-side filtering) |
| **Limitations** | All data loaded at once — no server-side pagination or search |

### 4.5 Test Completion Dashboard (Admin Only)

| Field | Detail |
|---|---|
| **Purpose** | Show camp-wide completion percentages for each medical test category |
| **Status** | ✅ Implemented |
| **Frontend** | [TestStatus.tsx](file:///d:/Camp/src/pages/TestStatus.tsx) — 12 stat cards with progress bars |
| **Backend** | N/A (computed client-side from employee data) |
| **Limitations** | Admin-only access enforced via React `Navigate` (no backend enforcement) |

### 4.6 Data Refresh

| Field | Detail |
|---|---|
| **Purpose** | Re-fetch latest data from the Google Sheet |
| **Status** | ✅ Implemented |
| **Frontend** | Refresh button in [Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx) |
| **Limitations** | No auto-refresh / real-time sync; manual button press only |

---

## 5. Pages and Routes

| Route | Page Component | Purpose | Access | Data Fetched |
|---|---|---|---|---|
| `/login` | [Login.tsx](file:///d:/Camp/src/pages/Login.tsx) | User authentication (login / register) | Public (redirects to `/dashboard` if authenticated) | `SystemUsers` sheet (on login/register) |
| `/dashboard` | [Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx) | Employee list, search, record management | 🔒 Protected (any authenticated user) | `MedicalRecords` sheet (via `AuthContext`) |
| `/test-status` | [TestStatus.tsx](file:///d:/Camp/src/pages/TestStatus.tsx) | Test completion statistics grid | 🔒 Protected + Admin only | Uses employees already in `AuthContext` |
| `*` (catch-all) | — | Redirects to `/dashboard` or `/login` | — | — |

### Route Protection

- **`ProtectedRoute`** wrapper in [App.tsx](file:///d:/Camp/src/App.tsx#L8-L27): Checks `useAuth().user`; redirects to `/login` if `null`; shows spinner while `loading`.
- **Admin guard** on `/test-status`: Inline `Navigate` redirect in [TestStatus.tsx](file:///d:/Camp/src/pages/TestStatus.tsx#L54-L56) if `user.Role !== 'Admin'`.

---

## 6. Database Design

The "database" is a **Google Spreadsheet** with two sheets, managed via [Code.gs](file:///d:/Camp/Code.gs).

### 6.1 `MedicalRecords` Sheet

| Column | Type | Purpose | Constraints |
|---|---|---|---|
| `EmployeeID` | String | Unique employee identifier | Used for record lookup (case-insensitive) |
| `FullName` | String | Employee's full name | — |
| `Email` | String | Employee email | — |
| `UpdatedBy` | String | Name of last person who modified | Auto-set by frontend |
| `BloodTest` | String | Status: "Done", "Collected", "N/A", or blank | — |
| `UrineTest` | String | Status: "Done", "Collected", "N/A", or blank | — |
| `SputumTest` | String | Status: "Done", "Collected", "N/A", or blank | — |
| `StoolTest` | String | Status: "Done", "Collected", "N/A", or blank | — |
| `AudiometryRightEar` | String | Right ear test reading | — |
| `AudiometryLeftEar` | String | Left ear test reading | — |
| `Deaf` | String | "Yes" or "No" | — |
| `Spirometry` | String | "Done" or "N/A" | — |
| `ECG` | String | "Done" or "N/A" | — |
| `Xray` | String | "Done" or "N/A" | — |
| `VisionLeftEye` | String | Vision reading (e.g. "6/6") | — |
| `VisionRightEye` | String | Vision reading (e.g. "6/6") | — |
| `ColorBlindness` | String | "Normal" or "Abnormal" | — |
| `Vaccine` | String | "Done" or "N/A" | — |
| `Height` | String/Number | Height in cm | Validated 30–300 |
| `Weight` | String/Number | Weight in kg | Validated 1–600 |
| `BP` | String | Blood pressure (e.g. "120/80") | Regex validated: `^\d{2,3}/\d{2,3}$` |
| `Pulse` | String/Number | Heart rate in BPM | Validated 20–300 |
| `DoctorConsultation` | String | Free-text doctor notes | — |
| `Timestamp` | ISO String | Last modification timestamp | Auto-set by backend |
| `SlNo` | String/Number | Serial number for camp tracking | High-priority dedup key |
| `Department` | String | Employee department | — |
| `Age` | String/Number | Employee age | Validated 0–150 |
| `Gender` | String | "Male", "Female", or "Other" | — |

### 6.2 `SystemUsers` Sheet

| Column | Type | Purpose | Constraints |
|---|---|---|---|
| `EmployeeID` | String | Auto-generated `USR` + 4 random digits | e.g. `USR4821` |
| `FullName` | String | User's display name | Required on registration |
| `Email` | String | Login identifier | Must be unique (case-insensitive) |
| `Role` | String | `Admin` or `Employee` | First user → Admin; all others → Employee |
| `Timestamp` | ISO String | Registration timestamp | Auto-set by backend |

### Data Flow

```mermaid
graph LR
    A["React Frontend<br/>(Vercel)"] -->|"GET ?action=fetchData"| B["Google Apps Script<br/>(doGet)"]
    A -->|"POST {action, payload}"| C["Google Apps Script<br/>(doPost)"]
    B --> D["Google Sheets<br/>(getDataRange)"]
    C --> E["Google Sheets<br/>(setValues / appendRow)"]
    D --> B
    E --> C
    B -->|"JSON response"| A
    C -->|"JSON response"| A
```

### Record Lookup Priority (Deduplication)

1. **SlNo** (highest priority) — if present in payload and found in sheet
2. **EmployeeID** (fallback) — case-insensitive match
3. If neither found → **append as new row**

---

## 7. Authentication & Authorization

### Login Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant G as Google Apps Script
    participant S as Google Sheets

    U->>F: Enter email, click "Sign In"
    F->>G: GET ?action=fetchData&sheetName=SystemUsers
    G->>S: Read SystemUsers sheet
    S-->>G: All user rows
    G-->>F: JSON array of users
    F->>F: Find user by email (case-insensitive)
    alt User found
        F->>F: Store user in state + localStorage
        F->>U: Redirect to /dashboard
    else Not found
        F->>U: Show "User not found. Please register."
    end
```

### Registration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant G as Google Apps Script
    participant S as Google Sheets

    U->>F: Enter name + email, click "Register"
    F->>G: GET ?action=fetchData&sheetName=SystemUsers
    G-->>F: All existing users
    F->>F: Check email uniqueness
    alt Email exists
        F->>U: Show "User already exists"
    else New email
        F->>F: Generate EmployeeID (USR + 4 digits)
        F->>F: If 0 existing users → Role=Admin, else Role=Employee
        F->>G: POST {action: "addRow", sheetName: "SystemUsers", payload: newUser}
        G->>S: Append row to SystemUsers
        G-->>F: {success: true}
        F->>F: Store user in state + localStorage
        F->>U: Redirect to /dashboard
    end
```

### User Roles

| Role | Capabilities |
|---|---|
| **Admin** | View all employees, add new registrations, edit all fields (including SlNo, EmployeeID, FullName, Department), access Test Status page |
| **Employee** | View all employees, edit medical test fields only (profile fields disabled) |

### Session Handling

- **Storage**: `localStorage` key `camp_user` stores the full `SystemUser` JSON object
- **Restoration**: On app load, `AuthContext` reads from `localStorage` to restore session
- **Logout**: Clears `localStorage` and sets `user` to `null`
- **Expiry**: ❌ None — session persists indefinitely until manual logout or storage clear

### Security Measures

> [!WARNING]
> This application has minimal security. See [Section 14: Known Issues](#14-known-issues) for details.

- No passwords or tokens
- No backend authorization checks (role enforcement is UI-only)
- Google Apps Script is deployed as "Anyone" access (required for web app)
- CORS is inherently open on GAS web apps

---

## 8. API Documentation

The backend is a single Google Apps Script deployed as a web app. All communication goes through one URL.

**Base URL**: Value of `VITE_GAS_URL` environment variable

### 8.1 `GET` — Fetch Data

| Field | Value |
|---|---|
| **Method** | `GET` |
| **URL** | `{GAS_URL}?action=fetchData&sheetName={sheetName}` |
| **Parameters** | `action` = `fetchData`, `sheetName` = `MedicalRecords` or `SystemUsers` |
| **Authentication** | None |
| **Response (success)** | `{ "data": [ { "EmployeeID": "...", "FullName": "...", ... }, ... ] }` |
| **Response (error)** | `{ "error": "message" }` |

### 8.2 `POST` — Save Row (Add or Update)

| Field | Value |
|---|---|
| **Method** | `POST` |
| **URL** | `{GAS_URL}` |
| **Content-Type** | `text/plain;charset=utf-8` (required for GAS CORS) |
| **Request Body** | `{ "action": "addRow" \| "updateRow", "sheetName": "MedicalRecords" \| "SystemUsers", "payload": { ...fieldValues } }` |
| **Authentication** | None |
| **Response (success — new row)** | `{ "success": true, "message": "Row added" }` |
| **Response (success — update)** | `{ "success": true, "message": "Row updated partially" }` |
| **Response (error)** | `{ "error": "message" }` |

### Backend Functions ([Code.gs](file:///d:/Camp/Code.gs))

| Function | Purpose |
|---|---|
| [initSheets](file:///d:/Camp/Code.gs#L5-L29) | Ensures both sheets exist with correct headers; auto-appends missing headers |
| [doGet](file:///d:/Camp/Code.gs#L71-L101) | Handles GET requests — returns all rows as JSON |
| [doPost](file:///d:/Camp/Code.gs#L49-L69) | Handles POST requests — delegates to `handleSaveRow` |
| [handleSaveRow](file:///d:/Camp/Code.gs#L104-L181) | Core CRUD — finds existing row by SlNo/EmployeeID, performs smart merge or appends new row |
| [buildResponse](file:///d:/Camp/Code.gs#L184-L188) | Creates JSON `ContentService` response |

### Error Handling

- Frontend: [ApiError](file:///d:/Camp/src/services/api.ts#L5-L15) class wraps errors with `code` and `details`
- [handleApiError](file:///d:/Camp/src/services/api.ts#L17-L23) rethrows as `ApiError`
- Backend: try/catch in `doGet`/`doPost` returns `{ error: message }` with appropriate status
- Backend uses `LockService.getScriptLock()` with 15-second timeout for concurrent writes

---

## 9. UI/UX Design

### Design System

| Aspect | Detail |
|---|---|
| **Typography** | [Inter](https://fonts.google.com/specimen/Inter) (Google Fonts) — weights 400, 500, 600, 700 |
| **Primary Palette** | Teal scale (50–950) defined in [tailwind.config.js](file:///d:/Camp/tailwind.config.js#L9-L22) |
| **Accent** | Emerald gradients for brand elements |
| **Neutral** | Slate scale (Tailwind default) |
| **Danger** | Red-500 / Red-50 for destructive actions and errors |
| **Background** | `bg-slate-50` globally; `bg-gradient-to-br from-teal-50 to-teal-100` on login |
| **Glass Effect** | Custom `.glass-panel` utility: `bg-white/70 backdrop-blur-md border-white/20 shadow-xl` ([index.css](file:///d:/Camp/src/index.css#L13-L17)) |
| **Border Radius** | Consistently `rounded-lg` (8px) to `rounded-2xl` (16px) |
| **Shadows** | `shadow-sm` for cards, `shadow-xl shadow-teal-500/30` for hero elements |

### Animations (Framer Motion)

| Element | Animation |
|---|---|
| Login card | Fade up on mount (`opacity: 0, y: 20` → `opacity: 1, y: 0`) |
| Form validation errors | Expand in height with fade |
| Registration name field | Slide in/out with height animation |
| Dashboard table | Container fades up; rows stagger with 50ms delay |
| Test Status cards | Stagger entrance with 50ms delay per card |
| Modal | Scale from 95% with fade; backdrop blur |
| Toggle buttons | `scale-[1.02]` + shadow on active state |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| Mobile (< 640px) | Single column forms, full-width search, hidden user info in nav, compact table |
| Tablet (640–1024px) | Two-column form grid, side-by-side search + actions |
| Desktop (> 1024px) | Three-column profile fields, full nav with user info, 4-column stat grid |

### Component Library

The project uses no external component library — all components are hand-built with Tailwind utility classes. The main reusable patterns are:

- **Toggle buttons** (Done/N/A, Yes/No, Normal/Abnormal) — consistent styling pattern across all test sections
- **Glass panel** — reusable `.glass-panel` CSS utility class
- **Section headers** — icon + uppercase label + border-bottom pattern

---

## 10. Current User Flow

### First-Time Admin Setup

1. User opens the app → redirected to `/login`
2. Clicks "Don't have an ID? Register here"
3. Enters full name + email → clicks Register
4. System assigns `Admin` role (first user) → redirected to `/dashboard`
5. Dashboard shows empty employee list
6. Admin clicks **"+ Add Registration"** → modal opens in "new" mode
7. Admin fills in employee profile (SlNo, EmployeeID, FullName, Department, etc.)
8. Admin fills medical test results as available
9. Clicks **Save Record** → data sent to Google Sheet → modal closes → list refreshes

### Returning Staff Login

1. User opens the app → if session exists in localStorage, auto-redirected to `/dashboard`
2. If no session → enters email on login page → clicks Sign In
3. System looks up email in `SystemUsers` sheet → if found, logs in
4. Staff sees employee list → searches by name/ID
5. Clicks on an employee row → modal opens in "edit" mode
6. Staff updates test results (only medical fields editable; profile fields disabled)
7. Clicks **Save Record** → only changed fields sent to backend (smart merge)

### Admin Viewing Stats

1. Admin clicks **"Test Status"** in navbar → navigates to `/test-status`
2. Sees 12 stat cards showing count + percentage + progress bar for each test category
3. Clicks back arrow to return to dashboard

---

## 11. Business Logic

### Validation Rules ([MedicalRecordModal.tsx](file:///d:/Camp/src/components/MedicalRecordModal.tsx#L72-L114))

| Field | Rule | Error Message |
|---|---|---|
| Age | Numeric, 0–150 | "Please enter a valid age between 0 and 150." |
| Height | Numeric, 30–300 cm | "Please enter a valid height between 30 and 300 cm." |
| Weight | Numeric, 1–600 kg | "Please enter a valid weight between 1 and 600 kg." |
| Pulse | Numeric, 20–300 bpm | "Please enter a valid pulse rate between 20 and 300 bpm." |
| BP | Regex: `^\d{2,3}/\d{2,3}$` | "Please enter blood pressure in the format 'systolic/diastolic' (e.g. 120/80)." |

### Smart Merge Logic ([Code.gs](file:///d:/Camp/Code.gs#L157-L178))

When updating an existing row, the backend performs a **partial merge**:
- Only fields present in the payload overwrite existing values
- Fields NOT in the payload retain their existing values
- `Timestamp` is always updated to current time

### Duplicate Detection

- **Frontend** ([Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx#L35-L40)): When adding a new record, checks if `EmployeeID` already exists in the loaded data
- **Backend** ([Code.gs](file:///d:/Camp/Code.gs#L133-L153)): Searches by `SlNo` first, then by `EmployeeID` (case-insensitive) to find existing rows

### Test Completion Counting ([TestStatus.tsx](file:///d:/Camp/src/pages/TestStatus.tsx#L11-L52))

| Stat Category | Counted When |
|---|---|
| Anthropometric | Height OR Weight has a non-empty value |
| Vital Signs | BP OR Pulse has a non-empty value |
| Blood Test | Value is "Done" or "Collected" |
| Urine Test | Value is "Done" or "Collected" |
| Sputum Test | Value is "Done" or "Collected" |
| Stool Test | Value is "Done" or "Collected" |
| Audiometry | Right ear OR Left ear non-empty, OR Deaf = "Yes" |
| Spirometry | Value is "Done" |
| ECG | Value is "Done" |
| X-ray | Value is "Done" |
| Color Blindness | Value is "Normal" or "Abnormal" |
| Vaccine | Value is "Done" |

### Role Assignment

- The **first user** to register gets `Admin` role
- All subsequent users get `Employee` role
- No role management UI exists (roles cannot be changed after assignment)

### User ID Generation

- Format: `USR` + 4 random digits (e.g. `USR7342`)
- Generated client-side: `Math.floor(1000 + Math.random() * 9000)`
- ⚠️ Small collision risk with many users

---

## 12. Environment Variables

| Variable | Purpose | Required | Example |
|---|---|---|---|
| `VITE_GAS_URL` | Google Apps Script web app deployment URL | ✅ Yes | `https://script.google.com/macros/s/AKfycb.../exec` |

> [!IMPORTANT]
> This is the **only** environment variable. It must be set in a `.env` file at the project root. The `VITE_` prefix is required for Vite to expose it to the browser.

---

## 13. Third-Party Integrations

### Google Apps Script (GAS)

| Field | Detail |
|---|---|
| **Service** | Google Apps Script |
| **Purpose** | Serverless backend — handles all CRUD operations on Google Sheets |
| **Auth Method** | Deployed as web app with "Anyone" access (no auth needed for API calls) |
| **Configuration** | Code is in [Code.gs](file:///d:/Camp/Code.gs); deployed separately via Apps Script editor; URL set in `.env` |
| **Key Configs** | `SCRIPT_VERSION = "2.0"`, `RECORDS_SHEET = "MedicalRecords"`, `USERS_SHEET = "SystemUsers"` |

### Google Sheets

| Field | Detail |
|---|---|
| **Service** | Google Sheets |
| **Purpose** | Database — stores all employee records and system users |
| **Auth Method** | Accessed via GAS (inherits spreadsheet owner's permissions) |
| **Configuration** | Sheet names must match constants in Code.gs; headers are auto-initialized |

### Vercel

| Field | Detail |
|---|---|
| **Service** | Vercel |
| **Purpose** | Static site hosting + CI/CD |
| **Auth Method** | Git-based deployment (auto-deploy on push) |
| **Configuration** | [vercel.json](file:///d:/Camp/vercel.json) — SPA rewrite rule: all routes → `/index.html` |

### Google Fonts

| Field | Detail |
|---|---|
| **Service** | Google Fonts CDN |
| **Purpose** | Loads Inter font family |
| **Configuration** | Imported in [index.css](file:///d:/Camp/src/index.css#L1) via `@import url(...)` |

---

## 14. Known Issues

### 🔴 Security Concerns

| Issue | Severity | Detail |
|---|---|---|
| No password authentication | 🔴 Critical | Anyone who knows a registered email can log in |
| No backend authorization | 🔴 Critical | Role checks are UI-only; direct API calls bypass all restrictions |
| GAS URL exposed in frontend | 🟡 Medium | URL is in client-side JS; anyone can call the API directly |
| No CSRF protection | 🟡 Medium | POST endpoint accepts requests from any origin |
| Session never expires | 🟡 Medium | localStorage session persists indefinitely |
| User IDs may collide | 🟢 Low | `USR` + 4 random digits has collision potential at scale |

### 🟡 Technical Debt

| Issue | Detail |
|---|---|
| Unused template files | [App.css](file:///d:/Camp/src/App.css) contains Vite template CSS not used by the app; [hero.png](file:///d:/Camp/src/assets/hero.png), [react.svg](file:///d:/Camp/src/assets/react.svg), [vite.svg](file:///d:/Camp/src/assets/vite.svg) are unused assets |
| README not updated | [README.md](file:///d:/Camp/README.md) still contains default Vite template content |
| God Context | [AuthContext.tsx](file:///d:/Camp/src/contexts/AuthContext.tsx) handles auth, data fetching, and CRUD — should be split |
| Large modal component | [MedicalRecordModal.tsx](file:///d:/Camp/src/components/MedicalRecordModal.tsx) is 528 lines — should be decomposed into sub-components |
| Logo file size | [logo.jpeg](file:///d:/Camp/public/logo.jpeg) is 933KB — should be compressed/converted to WebP |
| `any` types | Several `any` casts in [api.ts](file:///d:/Camp/src/services/api.ts) and [AuthContext.tsx](file:///d:/Camp/src/contexts/AuthContext.tsx) |
| No error boundary | No React error boundary for graceful failure handling |
| `Content-Type: text/plain` | POST requests use `text/plain` instead of `application/json` (GAS CORS workaround) |

### 🟡 Performance Issues

| Issue | Detail |
|---|---|
| Full data load | All employee records loaded on every page load — no pagination |
| No caching | Data refetched completely on every refresh |
| No loading skeletons | Only spinner shown during data load; no skeleton UI |
| Staggered row animations | With 100+ employees, 50ms stagger delay causes slow visual rendering |

### 🟡 Scalability Concerns

| Issue | Detail |
|---|---|
| Google Sheets limits | Max 10 million cells; GAS 6min execution timeout; 30 simultaneous users |
| No indexing | Full sheet scan on every write operation |
| Script lock contention | Single lock for all writes — bottleneck under concurrent use |

---

## 15. Future Roadmap

### Planned / Incomplete Features

| Feature | Priority | Detail |
|---|---|---|
| Password authentication | 🔴 High | Add password hashing and proper session tokens |
| Role management UI | 🟡 Medium | Allow admins to promote/demote users |
| Export to PDF/CSV | 🟡 Medium | Export individual or bulk medical reports |
| Print medical record | 🟡 Medium | Printable view of employee medical summary |
| Real-time sync | 🟡 Medium | WebSocket or polling for live data updates across tabs |
| Pagination | 🟡 Medium | Server-side pagination for large employee lists |
| Data validation on backend | 🟡 Medium | Mirror frontend validation rules in Code.gs |
| Offline mode | 🟢 Low | PWA support for areas with poor connectivity |
| Photo capture | 🟢 Low | Attach employee photos to records |
| Multi-camp support | 🟢 Low | Support multiple concurrent medical camps |
| Notification system | 🟢 Low | Alert admins when test completion reaches thresholds |

### Recommended Improvements

1. **Migrate database** from Google Sheets to Firebase/Supabase for real-time sync and proper auth
2. **Add backend authorization** — validate user role in Code.gs before allowing writes
3. **Compress logo** — convert 933KB JPEG to optimized WebP (~50KB)
4. **Split AuthContext** into `AuthContext` + `EmployeeContext` + `useEmployeeApi` hook
5. **Decompose MedicalRecordModal** into section sub-components
6. **Add error boundaries** with fallback UI
7. **Remove unused template files** (App.css, hero.png, react.svg, vite.svg)
8. **Update README** with actual project documentation

---

## 16. Development History

### Major Commits (37 total, chronological bottom-to-top)

| Commit | What Changed | Why |
|---|---|---|
| `a48d251` first commit | Initial project creation | — |
| `fae3dc3` Initial | Vite + React + TypeScript scaffold | Base template setup |
| `2e563fb` Trigger Vercel rebuild | — | Clean deployment |
| `d7d688d` Smart merge | Backend `handleSaveRow` with partial merge | Multiple staff stations updating different fields simultaneously |
| `f95a09f` Add SlNo field | Serial number tracking | Camp organizers track by serial number, not just employee ID |
| `5e642dd` Statistics dashboard | Test completion widget | Admins needed at-a-glance camp progress |
| `73dcfd8` Fix search crash | String coercion for numerical IDs | EmployeeIDs sometimes come as numbers from Sheets |
| `207ddaf` Add Department, Age, Gender | New profile fields | Medical records need demographic data |
| `9387bd0` Restrict SlNo editing | Admin-only SlNo field | Prevent staff from changing serial numbers |
| `d19f0c3` vercel.json | SPA rewrite rules | Fix 404 on page refresh (SPA routing) |
| `cf79681` Vision + Vaccine fields | New test types | Camp requires vision screening and vaccination tracking |
| `29c24c0` Registration option | Admin "Add Registration" button | Admins need to register employees on-site |
| `8ca75a5` Prevent duplicates | Client-side EmployeeID uniqueness check | Staff accidentally creating duplicate records |
| `c671b2b` Audiometry section | Ear test fields + Deaf indicator | Camp requires hearing tests |
| `73f20ae` Color blindness field | Vision screening expansion | Occupational health requirement |
| `7fa6f86` Form restructure | Reordered sections to match medical camp workflow | — |
| `e0a987f` → `c74d8f1` Branding | Genetik Health logo, navbar styling | Client branding requirements |
| `e425e17` Test Status page | Separate page for stats | Stats dashboard was cluttering the main page |
| `03867fb` Session persistence | localStorage for user state | Users were logged out on every page refresh |
| `d806c3c` → `45aa8bb` Deduplication fixes | Multiple iterations fixing record lookup | Backend was creating duplicates instead of updating existing records |
| `51d145c` Bug fix batch | Backend validation, stats counting, accessibility | Comprehensive cleanup pass |

### Key Architectural Decisions

| Decision | Rationale | Alternatives Considered | Tradeoff |
|---|---|---|---|
| Google Sheets as DB | Zero cost, familiar to client, easy data export | Firebase, Supabase, PostgreSQL | Limited scalability, no real-time, weak security |
| Google Apps Script backend | Free serverless, tight Sheets integration | Vercel serverless functions, AWS Lambda | 6min timeout, limited debugging, no proper auth framework |
| Email-only auth | Simplicity for camp environment (shared devices, quick login) | Google OAuth, email/password, magic links | No security; anyone with an email can impersonate |
| TailwindCSS | Rapid development, consistent design tokens | Vanilla CSS, CSS Modules, styled-components | Bundle size, learning curve |
| Single AuthContext | Simplicity — one provider for everything | Separate contexts for auth vs data | God object anti-pattern, coupled concerns |
| Client-side search | All data loaded anyway; instant filtering | Backend search API | Won't scale past ~1000 records |
| `text/plain` Content-Type | GAS rejects `application/json` from cross-origin requests | CORS proxy, GAS doPost parsing | Unconventional, may confuse future developers |

---

## 17. Current Code Context

### Critical Files to Understand

| File | Lines | Why It's Critical |
|---|---|---|
| [AuthContext.tsx](file:///d:/Camp/src/contexts/AuthContext.tsx) | 132 | **Central nervous system** — handles all auth state, data fetching, and employee CRUD. Every component depends on it. |
| [MedicalRecordModal.tsx](file:///d:/Camp/src/components/MedicalRecordModal.tsx) | 528 | **The main feature** — the entire medical data entry form. Most changes will touch this file. |
| [Code.gs](file:///d:/Camp/Code.gs) | 189 | **The backend** — all server-side logic. Changes here require redeployment in Google Apps Script editor. |
| [api.ts](file:///d:/Camp/src/services/api.ts) | 71 | **API layer** — all HTTP communication with the backend. |
| [types/index.ts](file:///d:/Camp/src/types/index.ts) | 46 | **Data contracts** — `Employee`, `SystemUser`, `ApiResponse` interfaces. |
| [App.tsx](file:///d:/Camp/src/App.tsx) | 67 | **Routing** — all routes, guards, and provider hierarchy. |

### Important Functions

| Function | File | Purpose |
|---|---|---|
| [login](file:///d:/Camp/src/contexts/AuthContext.tsx#L43-L60) | AuthContext | Fetches SystemUsers, finds by email, sets state + localStorage |
| [register](file:///d:/Camp/src/contexts/AuthContext.tsx#L62-L90) | AuthContext | Creates new user with role assignment logic |
| [updateEmployee](file:///d:/Camp/src/contexts/AuthContext.tsx#L92-L111) | AuthContext | Sends partial employee update with `UpdatedBy` stamp |
| [refreshData](file:///d:/Camp/src/contexts/AuthContext.tsx#L27-L37) | AuthContext | Fetches all MedicalRecords and updates state |
| [handleSaveRow](file:///d:/Camp/Code.gs#L104-L181) | Code.gs | Core backend CRUD with locking and smart merge |
| [handleSubmit](file:///d:/Camp/src/components/MedicalRecordModal.tsx#L72-L141) | MedicalRecordModal | Form validation + diff computation + save |
| [testStats](file:///d:/Camp/src/pages/TestStatus.tsx#L11-L52) | TestStatus | Computes completion counts across all test categories |
| [cn](file:///d:/Camp/src/lib/utils.ts#L4-L6) | utils | Merges Tailwind classes with conflict resolution |

### Important Hooks

| Hook | Purpose |
|---|---|
| `useAuth()` | Access auth state, employees list, login/logout/register/updateEmployee/refreshData |
| `useNavigate()` | React Router navigation |
| `useMemo()` | Memoized search filtering and test stat computation |

---

## 18. AI Handover Summary

### What the New AI Must Know

1. **This is a medical camp management tool** for Genetik Health. It tracks 15+ medical tests for employees attending corporate health camps.

2. **The architecture is: React SPA → Google Apps Script → Google Sheets.** There is no traditional database or backend server.

3. **Code.gs is NOT deployed from this repo.** It lives in Google Apps Script editor and must be manually copy-pasted and redeployed there. The file in this repo is a reference copy.

4. **The `VITE_GAS_URL` env var points to a live deployed GAS web app.** Do not change it unless redeploying the backend.

5. **AuthContext is the God Object.** It handles authentication, employee data, and all CRUD operations. Every page and component depends on it.

6. **POST requests use `text/plain` Content-Type.** This is NOT a mistake — it's required because Google Apps Script blocks `application/json` from cross-origin requests (CORS preflight issue).

7. **There is no real security.** No passwords, no tokens, no backend auth. This was a deliberate tradeoff for simplicity in a controlled camp environment.

### Common Mistakes to Avoid

| Mistake | Explanation |
|---|---|
| ❌ Changing POST Content-Type to `application/json` | GAS will reject the CORS preflight. Must use `text/plain`. |
| ❌ Adding fields without updating Code.gs headers | New columns won't appear in the sheet unless added to the `recordsHeaders` array in `initSheets()` |
| ❌ Forgetting to redeploy Code.gs | Editing Code.gs in this repo does nothing. Must copy to GAS editor and create a new deployment. |
| ❌ Trusting `user.Role` from localStorage | A user can modify localStorage to grant themselves Admin. Never trust client-side role checks for security. |
| ❌ Assuming EmployeeID is always a string | Google Sheets may return numeric IDs as numbers. Always coerce with `String()`. |
| ❌ Breaking the SlNo → EmployeeID lookup priority | The backend deliberately checks SlNo first because multiple employees can share EmployeeIDs across departments. |

### Architectural Constraints

- **Google Sheets cell limit**: 10 million cells total across all sheets
- **GAS execution timeout**: 6 minutes per invocation
- **GAS concurrent users**: ~30 simultaneous users before throttling
- **No WebSocket/SSE support**: GAS only supports request-response
- **No file uploads**: GAS web apps don't support multipart form data easily

### Coding Conventions

- **TypeScript** with strict mode for app code
- **TailwindCSS** utility classes (no CSS modules or styled-components)
- **Functional components** with hooks (no class components)
- **Framer Motion** for all animations
- **Lucide React** for all icons
- **`cn()` utility** for conditional class merging
- **Teal** as primary color, **Slate** as neutral, **Emerald** for gradients
- **Git commit style**: `type: description` (feat/fix/style/chore prefixes)

### Recommended Next Steps

1. Add password authentication or migrate to Google OAuth
2. Split `AuthContext` into focused contexts
3. Add backend role validation in Code.gs
4. Compress the logo image
5. Add error boundaries
6. Add loading skeletons for better UX
7. Remove unused template files

---

## 19. Change Request Guidance

### Adding a New Medical Test Field

| Step | Files Affected |
|---|---|
| 1. Add field to `Employee` interface | [types/index.ts](file:///d:/Camp/src/types/index.ts) |
| 2. Add column header to `recordsHeaders` in `initSheets()` | [Code.gs](file:///d:/Camp/Code.gs#L13-L17) (redeploy required) |
| 3. Add form input/toggle to appropriate section | [MedicalRecordModal.tsx](file:///d:/Camp/src/components/MedicalRecordModal.tsx) |
| 4. If countable, add to `testStats` computation | [TestStatus.tsx](file:///d:/Camp/src/pages/TestStatus.tsx#L11-L52) |
| 5. Test: Submit form → verify data in Google Sheet → verify stats card |

### Adding a New Page/Route

| Step | Files Affected |
|---|---|
| 1. Create page component | `src/pages/NewPage.tsx` |
| 2. Add route to `AppRoutes` | [App.tsx](file:///d:/Camp/src/App.tsx#L29-L53) |
| 3. Add `ProtectedRoute` wrapper if auth required | [App.tsx](file:///d:/Camp/src/App.tsx#L8-L27) |
| 4. Add navigation link | [Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx) navbar section |
| 5. Test: Navigation works, auth guard works, Vercel SPA rewrite handles the route |

### Modifying User Roles/Permissions

| Step | Files Affected |
|---|---|
| 1. Update `SystemUser.Role` union type | [types/index.ts](file:///d:/Camp/src/types/index.ts#L5) |
| 2. Update role assignment logic | [AuthContext.tsx](file:///d:/Camp/src/contexts/AuthContext.tsx#L70) |
| 3. Update UI guards (`user?.Role === 'Admin'` checks) | [Dashboard.tsx](file:///d:/Camp/src/pages/Dashboard.tsx), [TestStatus.tsx](file:///d:/Camp/src/pages/TestStatus.tsx) |
| 4. (Ideally) Add backend role validation | [Code.gs](file:///d:/Camp/Code.gs) |

### Changing the Database Schema

| Step | Detail |
|---|---|
| 1. Update `recordsHeaders` or `usersHeaders` in Code.gs | Add/rename columns |
| 2. Redeploy Code.gs | New deployment URL (update `.env` if URL changes) |
| 3. Update TypeScript interfaces | [types/index.ts](file:///d:/Camp/src/types/index.ts) |
| 4. Update any components that read/write the changed fields | — |
| 5. Existing data migration | May need to manually update existing Google Sheet columns |

---

## 20. Full Project Summary

> **Camp** is a medical camp management web application built for **Genetik Health** to digitize employee health screening at corporate medical camps.

**Architecture**: React 19 + TypeScript SPA (hosted on Vercel) communicates with a Google Apps Script backend that reads/writes a Google Sheets "database."

**What it does**: Medical staff log in with their email, view a searchable list of registered employees, and record results for 15+ medical tests (blood, urine, vision, hearing, ECG, X-ray, vitals, etc.) through a comprehensive modal form. Admins can register new employees and view camp-wide test completion statistics on a dedicated dashboard.

**Key technical facts**:
- **3 routes**: Login, Dashboard, Test Status (Admin-only)
- **1 React component modal** handles all medical data entry (528 lines)
- **1 React Context** manages all state (auth + data + CRUD)
- **1 Google Apps Script** file is the entire backend (189 lines)
- **2 Google Sheets** serve as the database: `MedicalRecords` (28 columns) + `SystemUsers` (5 columns)
- **Smart merge**: Backend only overwrites changed fields, preserving concurrent updates from different stations
- **Deduplication**: Record lookup prioritizes SlNo, then EmployeeID (case-insensitive)
- **No real security**: Email-only auth, no passwords, no backend authorization

**To run locally**: `npm run dev` (requires `.env` with `VITE_GAS_URL`)

**To deploy**: Push to Git → Vercel auto-deploys. Backend changes require separate Code.gs redeployment in Google Apps Script editor.

**Biggest risks**: No auth security, Google Sheets scalability limits (~30 concurrent users, 10M cell limit), and the God Context anti-pattern making the codebase harder to maintain as it grows.
