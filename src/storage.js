const DB_NAME = 'emerald-noel-tree-db';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_META = 'meta';

export const MAX_PHOTOS = 24;

export const DEFAULT_CARD_SETTINGS = Object.freeze({
  recipient: 'To 最特别的你',
  headline: 'Merry Christmas',
  message: '愿这一棵装满微光与回忆的圣诞树，\n陪你度过一个温暖闪亮的冬夜。',
  signature: 'From 惦记你的人 · 2026.12.25',
  aspect: 'portrait', // 'portrait' | 'landscape'
});

let dbPromise = null;

function openDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB 不可用'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        const photoStore = db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
        photoStore.createIndex('order', 'order', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('打开本地数据库失败'));
  });

  return dbPromise;
}

function runTx(storeName, mode, operation) {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let result;
        try {
          result = operation(store);
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(result instanceof IDBRequest ? result.result : result);
        tx.onerror = () => reject(tx.error || new Error('本地存储写入失败'));
        tx.onabort = () => reject(tx.error || new Error('本地存储事务已中止'));
      }),
  );
}

export async function loadMetaFlag(key, fallback = null) {
  try {
    const record = await runTx(STORE_META, 'readonly', (store) => store.get(key));
    return record ? record.value : fallback;
  } catch {
    return fallback;
  }
}

export async function saveMetaFlag(key, value) {
  try {
    await runTx(STORE_META, 'readwrite', (store) => store.put({ key, value }));
    return true;
  } catch {
    return false;
  }
}

export async function loadPhotos() {
  const list = await runTx(STORE_PHOTOS, 'readonly', (store) => store.getAll());
  return (list || []).sort((a, b) => (a.order ?? a.createdAt ?? 0) - (b.order ?? b.createdAt ?? 0));
}

export async function savePhoto(photo) {
  await runTx(STORE_PHOTOS, 'readwrite', (store) => store.put(photo));
}

export async function replaceAllPhotos(photos) {
  await openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_PHOTOS, 'readwrite');
        const store = tx.objectStore(STORE_PHOTOS);
        store.clear();
        photos.forEach((photo, index) => {
          store.put({ ...photo, order: index });
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('保存照片列表失败'));
      }),
  );
}

export async function deletePhoto(id) {
  await runTx(STORE_PHOTOS, 'readwrite', (store) => store.delete(id));
}

export async function loadCardSettings() {
  const saved = await loadMetaFlag('cardSettings', null);
  return {
    ...DEFAULT_CARD_SETTINGS,
    ...(saved && typeof saved === 'object' ? saved : {}),
  };
}

export async function saveCardSettings(settings) {
  return saveMetaFlag('cardSettings', {
    ...DEFAULT_CARD_SETTINGS,
    ...settings,
  });
}

export const DEFAULT_GIFT_BOXES = Object.freeze([
  { id: 'gift-emerald', label: '祖母绿金丝礼盒', theme: 'emerald' },
  { id: 'gift-ruby', label: '绯红鎏金礼盒', theme: 'ruby' },
  { id: 'gift-champagne', label: '香槟暖金礼盒', theme: 'champagne' },
  { id: 'gift-pine', label: '松影星辰礼盒', theme: 'pine' },
]);

export async function loadGiftBoxes() {
  const saved = await loadMetaFlag('giftBoxes', null);
  const map = saved && typeof saved === 'object' ? saved : {};
  return DEFAULT_GIFT_BOXES.map((preset) => {
    const item = map[preset.id];
    return {
      id: preset.id,
      label: preset.label,
      theme: preset.theme,
      imageData: item?.imageData || '',
      cloudUrl: item?.cloudUrl || '',
      title: item?.title || '',
      message: item?.message || '',
      from: item?.from || '',
      updatedAt: item?.updatedAt || 0,
    };
  });
}

export async function saveGiftBoxes(gifts) {
  const map = {};
  for (const g of gifts) {
    map[g.id] = {
      imageData: g.imageData || '',
      cloudUrl: g.cloudUrl || '',
      title: g.title || '',
      message: g.message || '',
      from: g.from || '',
      updatedAt: g.updatedAt || 0,
    };
  }
  return saveMetaFlag('giftBoxes', map);
}

export async function loadCloudShareMeta() {
  const saved = await loadMetaFlag('cloudShare', null);
  if (!saved || typeof saved !== 'object') {
    return { shareId: '', editToken: '', lastSyncedAt: 0 };
  }
  return {
    shareId: typeof saved.shareId === 'string' ? saved.shareId : '',
    editToken: typeof saved.editToken === 'string' ? saved.editToken : '',
    lastSyncedAt: Number(saved.lastSyncedAt || 0),
  };
}

export async function saveCloudShareMeta(meta) {
  return saveMetaFlag('cloudShare', {
    shareId: meta?.shareId || '',
    editToken: meta?.editToken || '',
    lastSyncedAt: Number(meta?.lastSyncedAt || 0),
  });
}

export function createPhotoId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
