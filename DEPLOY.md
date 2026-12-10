# Deploying the Attendance app

The app needs three things: a PostgreSQL database (Supabase, Mumbai), a host that runs Node.js 22
over **HTTPS**, and a few environment variables. Phones only allow location and the device key on
HTTPS sites, so a plain `http://` address will not work.

Plans and prices below were checked in mid-2026; confirm them on each provider's pricing page.

## 1. Database (Supabase)

1. Create a project at supabase.com. **Region: South Asia (Mumbai)**. Save the database password
   in your password manager.
2. Project Settings › Database › Connection string. You need two of them:
   - **Transaction pooler** (port 6543): the app uses this → `DATABASE_URL`
   - **Session pooler** (port 5432): migrations and backups use this → `DATABASE_URL_MIGRATIONS`,
     `BACKUP_DATABASE_URL`
3. Optional but recommended: Project Settings › API › turn off the **Data API**. The app never uses
   it (row level security already blocks it).
4. Create the tables from your computer:

   ```bash
   # in .env.local: DATABASE_URL=<transaction pooler>, DATABASE_URL_MIGRATIONS=<session pooler>
   npm run db:migrate
   ```

## 2. Admin password

```bash
npm run admin:hash -- 'a-long-admin-password'
```

Copy the printed `ADMIN_PASSWORD_HASH_B64=...` value. Keep the password in your password manager.

## 3. Environment variables (same on any host)

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler URI (port 6543) |
| `ADMIN_USERNAME` | e.g. `admin` |
| `ADMIN_PASSWORD_HASH_B64` | from step 2 |

Never commit these. `.env.local` is ignored by git.

## 4. Host: pick one

### Option A: Vercel (simplest)

- The free **Hobby** plan is for non-commercial use only; a company app needs **Pro** (about US$20/month).
- `vercel.json` already sets the server region to Mumbai (`bom1`), next to the database.

1. vercel.com › Add New › Project › import the GitHub repository.
2. Framework: Next.js (detected). Leave build settings as they are.
3. Add the three environment variables (Production).
4. Deploy. You get `https://<project>.vercel.app`; add your own domain under Settings › Domains if you like.

### Option B: Render

- Use a paid instance (Starter, about US$7/month). Free instances sleep when idle, and the first
  check-in of the morning would wait ~50 s for it to wake up.
- Render has no India region; choose **Singapore** (closest to Mumbai).

1. render.com › New › Web Service › connect the GitHub repository.
2. Runtime **Node**, Build command `npm ci && npm run build`, Start command `npm start`.
3. Health check path: `/api/health`.
4. Add the three environment variables, plus `NODE_VERSION=22`.
5. Create. You get `https://<name>.onrender.com`; custom domains are under Settings.

## 5. First-time setup (at the office)

1. Open `https://<your-address>/admin/login` and sign in.
2. **Office settings**: on a phone, standing in the middle of the office, tap **Use this device's
   location**, then save. Check the radius (start with 150 m) and accuracy limit (start with 50 m).
3. **Employees › Add employee** for each person; give them their temporary password in person.
4. Each employee opens `https://<your-address>` on their phone:
   - **iPhone**: Safari › Share › **Add to Home Screen**, then open the app from the Home Screen
     icon before registering (otherwise Safari may delete the phone's key).
   - **Android**: Chrome › ⋮ › **Install app** (or Add to Home screen).
   - Sign in, set a password, register the phone.
5. Approve the phones under **Devices**.

### Trial week

Run with a few people for a week before everyone starts. Look at rejected check-ins (they are kept
in the `attendance_attempts` table with distance and accuracy) and adjust the radius and accuracy
limit in Office settings. Indoors, phones often report ±20–50 m.

## 6. Backups

`.github/workflows/backup.yml` dumps the database every night at 01:30 IST, encrypts it, and keeps
30 days of copies as workflow artifacts.

1. GitHub › repository › Settings › Secrets and variables › Actions › New repository secret:
   - `BACKUP_DATABASE_URL` = Supabase **session pooler** URI
   - `BACKUP_PASSPHRASE` = a long random passphrase (also save it in your password manager;
     without it the backups cannot be opened)
2. Actions › Daily database backup › **Run workflow** once to check it works.

### Restoring a backup

```bash
# download attendance-YYYY-MM-DD.dump.gpg from the workflow run's artifacts, then:
gpg --decrypt attendance-YYYY-MM-DD.dump.gpg > attendance.dump      # asks for the passphrase
pg_restore --no-owner -d "<connection string of an EMPTY database>" attendance.dump
```

A message that `schema "public" already exists` is expected and harmless.

## 7. Updating the app

1. Commit and push. CI (`.github/workflows/ci.yml`) runs lint, types, unit tests and the
   end-to-end acceptance tests on every push; only deploy a green build.
2. If the change includes a new file in `drizzle/`, run `npm run db:migrate` against production
   **before** the new version goes live.
3. Vercel and Render deploy automatically from the main branch.

## 8. Before go-live checklist

- [ ] Site opens on `https://` with no warnings
- [ ] `https://<your-address>/api/health` returns `{"ok":true}`
- [ ] Admin password is long and stored in a password manager
- [ ] Office location saved from inside the office
- [ ] One Android phone and one iPhone have each checked in and out inside the office, and been
      rejected outside it
- [ ] Backup workflow has run once and the file decrypts with the passphrase
- [ ] GitHub repository is **private** (recommended: the code describes the check-in rules)
