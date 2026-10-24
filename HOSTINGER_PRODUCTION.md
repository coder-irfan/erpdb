# Hostinger production database workflow

## Decision

Use the guarded `db push` workflow below only to create a brand-new, empty staging database that will be exported and imported into Hostinger. Do not run it against `servicedb`, an existing production database, or the Hostinger database after import.

`prisma migrate deploy` is not safe for this repository's current migration history:

- `20260909120000_preserve_leave_task_links` exists as an empty directory and has no `migration.sql`, which causes Prisma P3015.
- The missing migration file is not present in reachable Git history or in the local `_prisma_migrations` ledger, so its SQL cannot be recovered without inventing it.
- Multiple legacy SQL migrations refer to mixed-case table names such as `Task`, while the current schema creates lowercase names such as `task`. That is not a safe assumption on Hostinger's Linux/MariaDB servers.

The application itself does not require `_prisma_migrations` to run. The imported SQL is the complete, current-schema baseline. Do not run `prisma migrate deploy` on that imported database; it would attempt to replay the incompatible legacy history.

## Create the SQL dump

1. In local MySQL, create a new **empty** database just for this export. Do not reuse `servicedb`.
2. In the shell, set `DATABASE_URL` to that empty database, plus the intended Super Admin credentials. Keep the credentials out of Git and shell history where possible.

   ```powershell
   $env:DATABASE_URL = 'mysql://USER:PASSWORD@HOST:3306/CLEAN_DATABASE'
   $env:SEED_SUPER_ADMIN_NAME = '<intended-super-admin-name>'
   $env:SEED_SUPER_ADMIN_EMAIL = '<intended-super-admin-email>'
   $env:SEED_SUPER_ADMIN_PASSWORD = '<unique-long-production-password>'
   pnpm db:prepare-hostinger
   ```

   The command refuses a non-empty database, applies the current `schema.prisma`, seeds only permissions, roles, reference options, and the selected Super Admin, verifies that every business table remains empty, and writes `artifacts/hostinger-initial.sql`.

3. Keep that SQL file private. It contains the Super Admin password hash and is deliberately ignored by Git.

## Import into Hostinger

Create a new empty database in hPanel, then import `artifacts/hostinger-initial.sql` through phpMyAdmin. The dump deliberately has no `CREATE DATABASE`, `DROP DATABASE`, triggers, routines, or definers. Hostinger documents that imports should target an empty database and should not include those restricted statements. [Hostinger import guidance](https://www.hostinger.com/support/1864324-how-to-upload-and-set-up-your-database-at-hostinger/)

Set the deployed application's `DATABASE_URL` to the Hostinger MariaDB connection string, then install dependencies, run `pnpm build`, and start with `pnpm start`. Do not run seed or migration commands during deployment.

### Server Actions deployment safety

This application uses Next.js Server Actions for operations such as approving, rejecting, and paying an expense. A browser page from an old release cannot call an action from a newer server release; Next.js reports this as `Server Action "..." was not found`.

Set these production environment variables in Hostinger before building and keep them available when starting the app:

```env
# Generate once with: openssl rand -base64 32
# Keep this secret and unchanged across releases and all app instances.
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=<stable-secret>

# Set a new unique value for every release, such as the Git commit SHA or release timestamp.
DEPLOYMENT_VERSION=2026-10-13-1
```

For every release, use this order: stop the old Node process, install the new code, run `pnpm build` with the new `DEPLOYMENT_VERSION`, then start one fresh `pnpm start` process. Do not leave an old process serving the previous `.next` build. After this configuration is deployed, a page left open during a release is hard-refreshed instead of sending an unknown Server Action ID.

## Future schema changes

Until the legacy migration history is deliberately rebuilt on a separate branch and reviewed, treat each schema change as a controlled SQL-baseline release: validate it on a new clean staging database, export it, and import it through the approved change process. Do not mark the legacy migrations as applied and do not create replacement SQL for the missing migration from inference.
