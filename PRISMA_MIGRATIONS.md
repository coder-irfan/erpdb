# Prisma migration workflow

`src/prisma/schema.prisma` is the source of truth. Prisma reads active migrations only from `src/prisma/migrations`; the SQL that preceded the baseline is preserved in `src/prisma/migration-history` for audit and must never be replayed.

The active `20261011000000_schema_baseline` migration was generated with `prisma migrate diff --from-empty --to-schema-datamodel src/prisma/schema.prisma --script`. It represents the current schema as one clean starting point. It intentionally does not replay legacy data patches or seed data. Run the normal seed process separately when a new environment needs reference data.

## Deployment

The application build only generates the Prisma client and builds Next.js. It never changes a database. In the deployment pipeline, run these as separate, ordered steps with the deployment `DATABASE_URL` injected by the platform:

```powershell
pnpm db:migrate:status
pnpm db:migrate:deploy
pnpm db:generate
pnpm build
```

`db:migrate:deploy` applies only committed pending migration files. Do not use `prisma db push` in CI, release scripts, or production.

## Local schema changes

Use a local disposable/development MySQL database in `DATABASE_URL`. Never point `migrate dev` at production.

For an additive change:

```powershell
# edit src/prisma/schema.prisma
pnpm db:migrate:create -- --name add_customer_reference
# inspect src/prisma/migrations/<timestamp>_add_customer_reference/migration.sql
pnpm db:migrate:dev
pnpm db:migrate:status
```

For a non-destructive modification, use the same commands and commit the schema and generated SQL together. Prefer an expand/contract sequence for changes that could lock a table or make an existing value invalid: add the new nullable field, backfill with reviewed SQL or a one-off job, switch reads/writes, then enforce the constraint in a later migration.

For a column or model removal, do **not** accept Prisma's data-loss prompt automatically and do not use `--accept-data-loss`. First write and review a migration plan that states the retention/export requirement, expected row count, backup and rollback steps, dependency/foreign-key changes, and the explicit SQL to be reviewed. Create the migration with `--create-only`, review and amend its SQL, test it against a restored disposable copy, and obtain approval before `db:migrate:deploy`.

## One-time adoption for existing databases

Existing databases may already have the legacy migration names recorded in `_prisma_migrations`. Do not run the baseline migration against such a database and do not replay the archived SQL. A database owner must perform this one-time, maintenance-window reconciliation only after a verified backup and a successful rehearsal on a disposable restored copy:

```powershell
# Confirm the live schema matches the committed Prisma schema; the diff must be empty.
pnpm prisma migrate diff --from-url "$env:DATABASE_URL" --to-schema-datamodel src/prisma/schema.prisma --script

# Run these SQL statements manually after review; they preserve old migration metadata.
RENAME TABLE `_prisma_migrations` TO `_prisma_migrations_legacy_20261011`;

# Register, rather than execute, the schema baseline.
pnpm db:migrate:resolve -- --applied 20261011000000_schema_baseline
pnpm db:migrate:status
```

Do not perform this reconciliation when the schema diff is non-empty. Resolve the drift with a separately reviewed migration or restore/repair plan first. The application tables and their data are not altered by the reconciliation; the old metadata table is retained for rollback/audit. No production database was modified by this repository change.

## Review gates

Every pull request that changes `schema.prisma` must include its new migration directory and reviewed SQL. CI should run `pnpm db:migrate:validate` and apply `pnpm db:migrate:deploy` to an empty disposable MySQL database. Treat `DROP`, `TRUNCATE`, `DELETE`, type narrowing, new `NOT NULL` constraints, and large-table index/foreign-key operations as manual review gates.
