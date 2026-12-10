// Development helper until the admin Employees screen exists (module 2).
// Usage: npm run employee:create -- EMP-001 "Priya Sharma" priya@example.com "+91 9800000001" 'temporary-pass'
import { existsSync } from "node:fs";
import { hash } from "@node-rs/argon2";
import postgres from "postgres";

for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);

const [code, name, email, mobile, password] = process.argv.slice(2);
if (!code || !name || !email || !mobile || !password || password.length < 10) {
  console.error(
    'Usage: npm run employee:create -- EMP-001 "Full Name" email@example.com "+91 98..." \'temporary-password (10+ chars)\'',
  );
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
const passwordHash = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
const [row] = await sql`
  insert into employees (employee_code, name, email, mobile, password_hash)
  values (${code}, ${name}, ${email}, ${mobile}, ${passwordHash})
  returning id`;
await sql`insert into audit_log (actor_type, action, target_type, target_id, details)
  values ('system', 'employee.created', 'employee', ${row!.id}, ${sql.json({ employeeCode: code, via: "script" })})`;
await sql.end();
console.log(`Created ${name} (${code}). They must set a new password at first sign-in.`);
