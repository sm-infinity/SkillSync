#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/204bcf487b758da3e2f323b2c3bc8689897c578edd3de2d7f6fd5b2b2889b971/contract';
import endContract from '../../snapshots/204bcf487b758da3e2f323b2c3bc8689897c578edd3de2d7f6fd5b2b2889b971/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/5d1ac687cde66bf79274ffc9705d333140119d59964128e704fb3120d4515482/contract';
import startContract from '../../snapshots/5d1ac687cde66bf79274ffc9705d333140119d59964128e704fb3120d4515482/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createExtension({ extension: 'vector' }),
      this.addColumn({
        schema: 'public',
        table: 'EmbeddingRecord',
        column: col('vector', 'vector(1536)', {
          codecRef: { codecId: 'sql/raw@1', typeParams: { sql: 'vector(1536)' } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
