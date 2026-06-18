# PEA Leave Management System
Pakistan Education Academy (PEA), Dubai — Teacher Leave Request Portal

A full-stack leave management application: teachers submit leave requests online,
the system applies PEA's written leave regulations automatically, HR and the
Principal review and decide on requests, and everyone gets emailed a record —
with a dashboard for school-wide reporting.

## What's included

```
pea-leave-management/
├── backend/                  Node.js + Express + PostgreSQL API
│   ├── src/
│   │   ├── controllers/      auth, leave requests, dashboard
│   │   ├── routes/
│   │   ├── middleware/       JWT auth, role checks, file upload, errors
│   │   ├── services/         email (Nodemailer) + PDF generation (pdfkit)
│   │   ├── utils/             leaveRules.js — the 14 PEA regulations as code
│   │   └── server.js
│   ├── database/
│   │   ├── schema.sql
│   │   └── seed.sql           sample accounts for local testing
│   └── .env.example
└── frontend/                  React + Vite + Tailwind CSS
    └── src/
        ├── components/        LeaveRequestForm, RegulationsPanel, ApprovalQueue, Dashboard, Header
        ├── pages/              Login
        ├── context/            AuthContext (JWT session)
        └── services/api.js
```

## How the leave rules were implemented

Every numbered rule from PEA's policy lives in `backend/src/utils/leaveRules.js`
as a single function, `evaluateLeaveRequest()`, so it's easy to audit, unit-test,
or hand to HR for a policy review:

- Casual leave: capped at 2 consecutive days; a casual leave that touches the
  Friday/Saturday weekend is counted as 3 days; an annual running total per
  staff member is checked against the 6-day cap.
- Short leave: capped at 2 per month; flagged if requested with less than 2
  days' notice.
- Sick leave over 3 days **blocks submission** until a certificate is attached
  (this is the one rule treated as hard-blocking rather than a warning, since
  the source policy phrases it as a requirement, not a caution).
- Probation staff: leave is automatically recorded as unpaid.
- Maternity / Paternity / Hajj / Umrah: marked as special categories, exempt
  from the day caps above.
- Same-day requests outside Emergency Leave, and late-filed emergency leave,
  surface as informational notes for HR/Principal judgement rather than blocks.

Every flag raised is stored on the leave request itself (`flagged_rules` —
JSON), shown to HR/Principal in the approval queue, and printed on the
generated PDF, so there's a paper trail of *why* a request was or wasn't
flagged at the time it was made.

## Running it locally

**Database**
```bash
createdb pea_leave_db
cd backend
cp .env.example .env   # set DATABASE_URL to point at pea_leave_db, e.g.
                        # postgresql://localhost:5432/pea_leave_db
npm install
npm run migrate        # creates the tables
npm run seed            # adds sample teacher/HR/principal/admin logins
```
`migrate` and `seed` run the SQL files via the `pg` driver already in
`package.json` — no separate PostgreSQL command-line tools needed.

**Backend**
```bash
cd backend
cp .env.example .env     # fill in DATABASE_URL, JWT_SECRET, SMTP_* values
npm install
npm run dev               # http://localhost:4000
```

**Frontend**
```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

The seed file creates one account per role, all with the password
`Password123!` — change these before using real data. Sign in at
`http://localhost:5173/login`.

## Setting up outgoing email

The system sends the leave request to `absent@pea.ae` (configurable via
`LEAVE_INBOX_EMAIL`), CC's HR and the Principal, and BCC's the teacher a
confirmation copy, with the generated PDF and any uploaded certificate
attached. To make this work you need real SMTP credentials in `.env`:

- **Google Workspace**: host `smtp.gmail.com`, port `587`, and an
  [App Password](https://support.google.com/accounts/answer/185833) (not the
  account's normal password — Google blocks plain password SMTP login).
- **Microsoft 365**: host `smtp.office365.com`, port `587`.
- A transactional provider (SendGrid, Postmark, Resend) generally has better
  deliverability than a personal mailbox if you expect more than a handful of
  emails a day.

## Deploying it

For a full, copy-paste-able walkthrough — including exact costs, dashboard
steps, and which environment variables to set where — see
[`DEPLOYMENT.md`](./DEPLOYMENT.md). It covers a Render-based setup that stays
always-on (no cold-start delay) for roughly $13–15/month.

The short version, if you're deploying somewhere else instead:

1. **Database** — a managed Postgres instance (Render, Supabase, Neon, or
   Railway all offer one). Run `npm run migrate` and `npm run seed` from
   `backend/` against it (these use the `pg` driver directly, so no separate
   `psql` install is required on the host).
2. **Backend** — deploy the `backend/` folder. Set the environment variables
   from `.env.example` in the host's dashboard. Point `DATABASE_URL` at step 1.
3. **Frontend** — deploy `frontend/` (`npm run build` produces a static
   `dist/` folder). Set `VITE_API_BASE_URL` to your deployed backend's URL.
4. Point a subdomain (e.g. `leave.pea.ae`) at the frontend, and restrict CORS
   on the backend (`CLIENT_ORIGIN`) to that domain only.

## Branding

Drop your real logo file in `frontend/public/` and update the `src` in
`frontend/src/components/Header.jsx` and `frontend/src/pages/Login.jsx`
(currently pointing at the placeholder `pea-logo-placeholder.svg`). The green
(`#146B43`) / white / gold accent palette lives in `frontend/tailwind.config.js`
under the `pea` color key — change it there and it updates everywhere.

## Honest scope notes

This is a strong, working foundation — not a fully hardened production system
out of the box. Before rolling this out school-wide with real staff data,
budget time (yours or a developer's) for:

- **CSRF protection** — the API currently relies on a strict CORS allow-list
  plus JWT-in-header (which is itself CSRF-resistant, unlike cookie-based
  sessions); add a CSRF token layer if you switch to cookie-based auth.
- **Password policy & reset flow** — there's no self-service "forgot password"
  yet; administrators reset accounts directly via the database or a future
  admin screen.
- **Rate limiting** beyond the login endpoint, and a structured logger
  (e.g. pino) in place of `console.log`.
- **Encryption at rest** is handled by your hosting provider (enable it in
  your Postgres provider's settings) rather than in application code.
- **A KHDA/GDPR data-retention policy** — how long leave records and medical
  certificates are kept, and who can export them — is a school decision to
  document, not something code alone can enforce.

## License

Built for Pakistan Education Academy, Dubai. Adapt freely for internal use.
