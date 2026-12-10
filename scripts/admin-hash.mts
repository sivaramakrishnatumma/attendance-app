// Prints the value for ADMIN_PASSWORD_HASH_B64.
// Usage: npm run admin:hash -- 'the-admin-password'
import { hash } from "@node-rs/argon2";

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error("Give the admin password (at least 12 characters):  npm run admin:hash -- 'your-password'");
  process.exit(1);
}

const encoded = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
console.log(`ADMIN_PASSWORD_HASH_B64=${Buffer.from(encoded, "utf8").toString("base64")}`);
