import { describe, expect, test } from 'bun:test';
import { createQuery, type Executor } from './query.js';

describe('Prisma compatibility query deletes', () => {
  test('deletes every row matching the filter and returns one for legacy callers', async () => {
    const rows = [
      { id: 'first', userId: 'candidate-a' },
      { id: 'second', userId: 'candidate-a' },
      { id: 'other', userId: 'candidate-b' },
    ];
    let deletedFilter: Record<string, unknown> | undefined;
    const delegate: Executor = {
      findMany: async ({ where }: { where: Record<string, unknown> }) => rows.filter((row) => row.userId === where.userId),
      deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
        deletedFilter = where;
        const before = rows.length;
        for (let index = rows.length - 1; index >= 0; index -= 1) {
          if (rows[index]?.userId === where.userId) rows.splice(index, 1);
        }
        return { count: before - rows.length };
      },
    };

    const deleted = await createQuery(delegate, { userId: 'candidate-a' }).delete();

    expect(deleted).toEqual({ id: 'first', userId: 'candidate-a' });
    expect(deletedFilter).toEqual({ userId: 'candidate-a' });
    expect(rows).toEqual([{ id: 'other', userId: 'candidate-b' }]);
  });

  test('returns null and leaves rows unchanged when the filter matches nothing', async () => {
    let deleteCalled = false;
    const delegate: Executor = {
      findMany: async () => [],
      deleteMany: async () => { deleteCalled = true; return { count: 0 }; },
    };

    expect(await createQuery(delegate, { id: 'missing' }).delete()).toBeNull();
    expect(deleteCalled).toBe(false);
  });
});
