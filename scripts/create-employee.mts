// Command-line shortcut for test data (the admin Employees screen is the normal way).
// Usage: npm run employee:create -- "Priya Sharma" priya@example.com "+91 9800000001" 'temporary-pass'
import { existsSync } from "node:fs";
import { hash } from "@node-rs/argon2";
import postgres from "postgres";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);

const [name, rawEmail, mobile, password] = process.argv.slice(2);
if (!name || !rawEmail || !mobile || !password || password.length < 10) {
  console.error('Usage: npm run employee:create -- "Full Name" email@example.com "+91 98..." \'temporary-password (10+ chars)\'');
  process.exit(1);
}
const email = rawEmail.trim().toLowerCase();

const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
const passwordHash = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
const [row] = await sql`
  insert into employees (name, email, mobile, password_hash)
  values (${name}, ${email}, ${mobile}, ${passwordHash})
  returning id`;
await sql`insert into audit_log (actor_type, action, target_type, target_id, details)
  values ('system', 'employee.created', 'employee', ${row!.id}, ${sql.json({ email, via: "script" })})`;
await sql.end();
console.log(`Created ${name} (${email}). They must set a new password at first sign-in.`);
