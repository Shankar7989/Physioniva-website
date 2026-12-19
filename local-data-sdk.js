(() => {
  const STORAGE_KEY = 'physioniva.records.v1';
  let records = [];
  let handler = null;
  let initialized = false;

  const copy = (value) => JSON.parse(JSON.stringify(value));
  const fail = (operation, error) => {
    console.error(`PhysioNiva local storage ${operation} failed.`, error);
    return { isOk: false };
  };
  const notify = () => {
    if (handler) handler.onDataChanged(copy(records));
  };

  function persist(next, operation) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      records = next;
      notify();
      return { isOk: true };
    } catch (error) {
      return fail(operation, error);
    }
  }

  window.dataSdk = {
    async init(nextHandler) {
      handler = nextHandler;
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        const parsed = stored === null ? [] : JSON.parse(stored);
        if (!Array.isArray(parsed)) {
          throw new TypeError('Stored records must be an array.');
        }
        records = parsed;
        initialized = true;
        queueMicrotask(notify);
        return { isOk: true };
      } catch (error) {
        return fail('initialization', error);
      }
    },

    async create(record) {
      if (!initialized || !record || typeof record !== 'object') {
        return fail('create', new Error('Storage is not initialized or the record is invalid.'));
      }
      const localId = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      return persist([...records, { ...record, _localId: localId }], 'create');
    },

    async update(record) {
      if (!initialized || !record || !record._localId) {
        return fail('update', new Error('Storage is not initialized or the record has no local ID.'));
      }
      const index = records.findIndex((item) => item._localId === record._localId);
      if (index < 0) {
        return fail('update', new Error('The record no longer exists.'));
      }
      const next = records.slice();
      next[index] = { ...record };
      return persist(next, 'update');
    },

    async delete(record) {
      if (!initialized || !record || !record._localId) {
        return fail('delete', new Error('Storage is not initialized or the record has no local ID.'));
      }
      const next = records.filter((item) => item._localId !== record._localId);
      if (next.length === records.length) {
        return fail('delete', new Error('The record no longer exists.'));
      }
      return persist(next, 'delete');
    }
  };
})();
