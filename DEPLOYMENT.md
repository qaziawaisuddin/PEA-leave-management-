# Deploying PEA Leave Management (always-on, for real school use)

This walks through putting the real system online using [Render](https://render.com),
on a setup that stays running at all times (no "cold start" delay for the
first visitor of the day) and sends real email. It assumes no prior server
experience — just patience with a few dashboards.

**Cost:** about **$13–15/month** total, billed to whatever card you add to
Render. Pricing was checked directly against render.com/pricing while writing
this guide — recheck there before you commit, since cloud pricing changes
over time.

| Piece | Render plan | Cost |
|---|---|---|
| Backend (API) | Web Service — Starter | $7/month |
| Database | Postgres — Basic-256mb | $6/month |
| File storage for attachments | 1–4 GB persistent disk | $0.25–$1/month |
| Frontend (what staff see) | Static Site | Free |
| Render workspace itself | Hobby (free, 1 seat) | Free |

Paying for the Starter web service (rather than using Render's free tier)
matters for two concrete reasons: free services go to sleep after 15 minutes
of inactivity and take up to a minute to wake back up, and free services are
also blocked from sending email over SMTP (ports 465/587), which this system
needs for the leave-request emails. Both limitations go away on Starter.

## Before you start

You'll need:
- A GitHub account (free) — github.com
- A Render account (free to create; you'll add a card when you choose paid
  plans) — render.com
- Real SMTP credentials for sending mail as your school — see "Setting up
  outgoing email" in the main README. If your school uses Google Workspace
  or Microsoft 365 for `@pea.ae` mail, you already have what you need.

## Step 1 — Put the code on GitHub

Render deploys from a Git repository, so the code needs to live on GitHub
first (as a **private** repo, since this will eventually hold real staff
data in its database — though the code itself contains no real staff data).

The easiest route if you haven't used Git before:
1. Install [GitHub Desktop](https://desktop.github.com) and sign in with a
   GitHub account.
2. In GitHub Desktop: File → New Repository. Point it at this
   `pea-leave-management` folder (or a copy of it), name it
   `pea-leave-management`, and tick **Private**.
3. Click "Publish repository" (make sure "Keep this code private" stays
   checked).

If you're comfortable with a terminal instead:
```bash
cd pea-leave-management
git init
git add .
git commit -m "Initial commit"
gh repo create pea-leave-management --private --source=. --push
```
(`gh` is GitHub's command-line tool; install it from cli.github.com if you
don't have it, or create the empty repo on github.com first and use
`git remote add origin <url>` + `git push` instead.)

Either way, double-check `.gitignore` is doing its job — `.env` files and
`node_modules` should never end up on GitHub. This project's `.gitignore`
already excludes them.

## Step 2 — Create the database

1. In the Render dashboard: **New → Postgres**.
2. Name it `pea-leave-db`, choose the **Basic-256mb** instance type ($6/mo),
   leave the default region close to your users (e.g. a Europe/Middle
   East-adjacent region if available, otherwise the closest offered).
3. Once it's created, open it and copy the **Internal Database URL** (you'll
   use this in Step 3 — "internal" is faster and free of bandwidth charges
   since both services live inside Render).

## Step 3 — Deploy the backend (API)

1. **New → Web Service**, connect the GitHub repo you pushed in Step 1.
2. **Root Directory**: `backend`
3. **Build Command**: `npm install`
4. **Start Command**: `npm start`
5. **Instance Type**: **Starter** ($7/month) — this is the step that removes
   the spin-down delay and unblocks outgoing SMTP email.
6. Under **Environment**, add these variables (values from your own setup,
   not the placeholders):

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the Internal Database URL from Step 2 |
| `DATABASE_SSL` | `true` |
| `JWT_SECRET` | a long random string — see note below |
| `JWT_EXPIRES_IN` | `8h` |
| `CLIENT_ORIGIN` | leave blank for now, you'll fill this in after Step 4 |
| `SMTP_HOST` | e.g. `smtp.gmail.com` or `smtp.office365.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` |
| `SMTP_USER` | your sending mailbox, e.g. `notifications@pea.ae` |
| `SMTP_PASS` | the app password / mailbox password |
| `LEAVE_INBOX_EMAIL` | `absent@pea.ae` |
| `HR_EMAIL` | `hr@pea.ae` |
| `PRINCIPAL_EMAIL` | `principal@pea.ae` |
| `MAX_UPLOAD_MB` | `10` |
| `UPLOAD_DIR` | `/data/uploads` |

   For `JWT_SECRET`, anything long and random works — for example, run
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   on any computer with Node installed, and paste the output. Treat it like
   a password: never share it or commit it to GitHub.

7. **Add a persistent disk** so uploaded leave certificates survive
   redeploys (without this, Render's filesystem resets every time you
   deploy, and uploaded files would be lost): in the service's **Disks** tab,
   add a disk, mount path `/data/uploads`, size 1–4 GB ($0.25–$1/month).
8. Click **Create Web Service**. The first deploy takes a few minutes — watch
   the logs. Once it's live, note its URL (something like
   `https://pea-leave-api.onrender.com`).

## Step 4 — Deploy the frontend (what teachers and staff see)

1. **New → Static Site**, same GitHub repo.
2. **Root Directory**: `frontend`
3. **Build Command**: `npm install && npm run build`
4. **Publish Directory**: `dist`
5. Under **Environment**, add:

| Key | Value |
|---|---|
| `VITE_API_BASE_URL` | `https://pea-leave-api.onrender.com/api` (your real backend URL from Step 3, with `/api` on the end) |

6. Click **Create Static Site**. Note its URL too (e.g.
   `https://pea-leave-app.onrender.com`) — static sites are free and don't
   spin down.

## Step 5 — Connect the two

Go back to the backend web service from Step 3, open **Environment**, and
set `CLIENT_ORIGIN` to the frontend's exact URL from Step 4 (e.g.
`https://pea-leave-app.onrender.com`). Save — Render will redeploy the
backend automatically. This is what allows the frontend to actually talk to
the API (the backend rejects requests from origins it doesn't recognise).

## Step 6 — Set up the database tables

Open the backend web service → **Shell** tab (this gives you a terminal
running inside your live service, with all its environment variables already
loaded) and run:

```bash
npm run migrate
npm run seed
```

`migrate` creates all the tables; `seed` adds five sample accounts (one per
role) so you can log in and test immediately, all with the password
`Password123!`.

**Important:** those sample accounts are for testing only. Before any real
member of staff uses this system, either delete the seeded rows from the
`users` table or change every sample account's password — otherwise anyone
who knows this is a PEA system could guess their way into an HR or Principal
account. The README's "Honest scope notes" section covers this and a few
other things worth tightening before a full school-wide rollout.

## Step 7 — Test it

Visit your frontend URL, log in with one of the seeded accounts, submit a
test leave request, and confirm:
- the request appears in the Approval Queue for HR/Principal accounts
- a real email actually lands in `absent@pea.ae` (and HR/Principal/the
  requester) — this is the part that's simulated in the in-chat demo but
  fully real here
- the generated PDF attaches correctly

## Step 7.5 — Replace the placeholder logo (optional but recommended)

Before staff see this for real, swap in the actual PEA logo — see
"Branding" in the main README for exactly which two files to edit.

## Step 8 — Put it on your own domain (optional)

Render's Hobby workspace includes two custom domains free (beyond that,
$0.25/domain/month), with automatic TLS certificates.

1. On the static site (frontend) → **Settings → Custom Domains**, add e.g.
   `leave.pea.ae`. Render gives you a CNAME record to add at whoever manages
   `pea.ae`'s DNS (your domain registrar or IT provider).
2. Optionally do the same for the backend with something like
   `api.pea.ae`.
3. Update `CLIENT_ORIGIN` (backend) and `VITE_API_BASE_URL` (frontend, then
   redeploy) to the new domain names once DNS has propagated.

## Ongoing notes

- Render's Basic Postgres plan includes automated backups and a 3-day
  point-in-time recovery window out of the box — worth knowing it's there,
  but not a substitute for occasionally exporting your own copy (the
  Dashboard's CSV/Excel export covers this for leave records specifically).
- Because this stores staff personal information and, for sick leave,
  medical certificate attachments, it's worth a second pair of eyes — a
  developer or IT colleague reviewing the access controls and backup setup —
  before this becomes the school's system of record. The README's "Honest
  scope notes" section is a good starting checklist for that conversation.
