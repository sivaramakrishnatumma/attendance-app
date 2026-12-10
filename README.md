# Attendance App

Office attendance for a small team: employees check in and out from an approved phone, inside the office geo-fence; an administrator manages employees, phones and records.

- Plan: see the implementation plan document.
- Stack: Next.js 16 (App Router) + TypeScript, PostgreSQL on Supabase (Mumbai), Drizzle ORM.

## Status

| Module | State |
| --- | --- |
| 1 Foundation and sign-in | Done |
| 2 Employees and office settings | Done |
| 3 Phone registration and approval | Done |
| 4 Check-in and check-out | Done |
| 5 Employee screens | Done |
| 6 Admin attendance | Done |
| 7 Release readiness | Done |

## Run it locally

Requires Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local      # then fill in the values (see below)
npm run db:migrate              # creates the tables in the database
npm run dev                     # http://localhost:3000
```

### Environment variables (`.env.local`)

| Name | What |
| --- | --- |
| `DATABASE_URL` | Supabase → Project Settings → Database → Connection string → **Transaction pooler** URI |
| `DATABASE_URL_MIGRATIONS` | Optional. The Session pooler or direct URI, used only by `npm run db:migrate` |
| `ADMIN_USERNAME` | The admin sign-in name, e.g. `admin` |
| `ADMIN_PASSWORD_HASH_B64` | Output of `npm run admin:hash -- 'your-admin-password'` (12+ characters) |

Never commit `.env.local`; it is ignored by git.

### First-time setup in the app

1. Sign in as admin at `/admin/login`.
2. **Office settings**: enter the office location (or use the device's location), radius, accuracy limit and weekly offs, then save.
3. **Employees → Add employee**: give each person the temporary password shown; they must change it at first sign-in at `/login`.

Employees sign in with their **email address**; it must be unique.

After first sign-in, the employee registers their phone (`/register-device`). The phone creates a
private key that never leaves it; the admin approves the phone under **Devices**. Each employee has
one approved phone; approving a replacement revokes the old one.

### How a check-in is verified

The phone asks for a one-time challenge (valid 60 s), reads a fresh GPS position, and signs the
challenge, action, position and times with its device key. The server then checks, in order:
session → approved phone and valid signature → unused, unexpired challenge (used up) → working day →
office location set → reading no older than 30 s → GPS accuracy within the limit → distance within
the radius → not already done today. The time saved is the database's clock. Every rejection is
saved in `attendance_attempts` with its reason. Check-out runs the same checks.

`npm run employee:create -- "Full Name" name@example.com "+91 98..." 'temp-password'` still works as a command-line shortcut for test data.

## Deploying

See **[DEPLOY.md](DEPLOY.md)**: Supabase, environment variables, Vercel or Render, first-time
setup at the office, backups and the go-live checklist.

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end acceptance tests in Chromium; needs `TEST_DATABASE_URL` (an empty database, wiped each run) and `npx playwright install chromium` once |
| `npm run typecheck` / `npm run lint` | Type and lint checks |
| `npm run db:generate` | New SQL migration after changing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run admin:hash` | Value for `ADMIN_PASSWORD_HASH_B64` |

## Security notes

- Passwords: Argon2id. Sessions: random token in an HttpOnly cookie, only its SHA-256 stored.
- 5 wrong passwords for one account pause it for 15 minutes (30 per network address).
- Every state-changing API call must come from this site's own pages (Origin check).
- `audit_log` and `attendance_corrections` are insert-only (database triggers).
- Row level security is on for every table, which blocks Supabase's public Data API. The app connects as the table owner.
