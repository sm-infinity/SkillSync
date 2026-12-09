export type Executor = Record<string, any>;
export type Filter = Record<string, unknown>;

export function createQuery(delegate: Executor, where: Filter, fields?: string[]) {
  const select = fields?.length ? Object.fromEntries(fields.map((field) => [field, true])) : undefined;
  return {
    where: (additional: Filter) => createQuery(delegate, { ...where, ...additional }, fields),
    all: () => delegate.findMany({ where, ...(select ? { select } : {}) }),
    first: () => delegate.findFirst({ where, ...(select ? { select } : {}) }),
    update: async (data: Record<string, unknown>) => {
      const current = await delegate.findFirst({ where, select: { id: true } });
      if (!current) return null;
      return delegate.update({ where: { id: current.id }, data });
    },
    updateMany: async (data: Record<string, unknown>) => {
      const result = await delegate.updateMany({ where, data });
      return result.count;
    },
    delete: async () => {
      // The compatibility delete has collection semantics: remove every row
      // matching a filter while returning the first row for legacy callers.
      const matching = await delegate.findMany({ where });
      if (matching.length === 0) return null;
      await delegate.deleteMany({ where });
      return matching[0];
    },
  };
}
