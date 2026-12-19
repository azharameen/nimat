const DB_NAME = 'noor_al_huda_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'cache_entries';
const MAX_MEMORY_ENTRIES = 60;

interface CacheRecord<T> {
  key: string;
  value: T;
  updatedAt: number;
}

const memoryCache = new Map<string, unknown>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let offlineCacheEnabled = true;

export function setOfflineCacheEnabled(enabled: boolean): void {
  offlineCacheEnabled = Boolean(enabled);
}

export function isOfflineCacheEnabled(): boolean {
  return offlineCacheEnabled;
}

function setMemoryCache(key: string, value: unknown): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  }
  memoryCache.set(key, value);
  if (memoryCache.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function getCachedItem<T>(key: string): Promise<T | null> {
  if (memoryCache.has(key)) {
    const val = memoryCache.get(key) as T;
    // Refresh LRU recency
    setMemoryCache(key, val);
    return val;
  }
  const db = await openDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const record = req.result as CacheRecord<T> | undefined;
        if (record) {
          setMemoryCache(key, record.value);
          resolve(record.value);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function setCachedItem<T>(key: string, value: T): Promise<void> {
  setMemoryCache(key, value);
  if (!offlineCacheEnabled) return;
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: CacheRecord<T> = {
        key,
        value,
        updatedAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listCachedKeys(prefix: string): Promise<string[]> {
  const db = await openDb();
  if (!db) {
    return Array.from(memoryCache.keys()).filter((k) => k.startsWith(prefix));
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result as string[]).filter((k) => k.startsWith(prefix));
        resolve(keys);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}
