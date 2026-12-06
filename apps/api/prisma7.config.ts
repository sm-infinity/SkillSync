import 'dotenv/config';
import { defineConfig } from '@prisma/prisma7/config';

const configuredMigrationUrl = process.env.DATABASE_URL_UNPOOLED?.trim()
  || process.env.DIRECT_DATABASE_URL?.trim()
  || process.env.DATABASE_URL?.trim();
const migrationUrl = configuredMigrationUrl ? new URL(configuredMigrationUrl) : undefined;
const migrationSslMode = migrationUrl?.searchParams.get('sslmode');
if (migrationUrl && (migrationSslMode === 'prefer' || migrationSslMode === 'require' || migrationSslMode === 'verify-ca')) {
  migrationUrl.searchParams.set('sslmode', 'verify-full');
}
const migrationDatabaseUrl = migrationUrl?.toString();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  ...(migrationDatabaseUrl ? { datasource: { url: migrationDatabaseUrl } } : {}),
});
