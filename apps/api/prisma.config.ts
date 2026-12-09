import 'dotenv/config';
import { defineConfig as ormConfig, postgres18, postgresDriver } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

const migrationDatabaseUrl = process.env.DIRECT_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
if (!migrationDatabaseUrl) {
  throw new Error('Set DIRECT_DATABASE_URL or DATABASE_URL before running Prisma migration commands');
}

const url = new URL(migrationDatabaseUrl);
if (process.env.TOKEN) {
  url.password = process.env.TOKEN;
}

export default definePrismaConfig({
  orm: ormConfig({
    contract: {
      path: "./src/prisma/contract.prisma",
      requiredCapabilities: [...postgres18, ...postgresDriver],
    },
    db: {
      connection: url.toString(),
    },
  }),
});
