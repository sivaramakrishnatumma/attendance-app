-- Employees are identified by email only. Emails are stored in lower case so sign-in is case-insensitive.
DROP INDEX "employees_code_unique";--> statement-breakpoint
ALTER TABLE "employees" DROP COLUMN "employee_code";--> statement-breakpoint
UPDATE "employees" SET "email" = lower(trim("email")) WHERE "email" <> lower(trim("email"));
