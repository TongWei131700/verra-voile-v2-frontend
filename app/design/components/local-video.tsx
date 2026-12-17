'use client';

import { useEffect, useState } from 'react';

export const videoPrefix = '视频 · ';

export async function videoStore(action: (store: IDBObjectStore) => IDBRequest) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('verra-design-media', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<File | undefined>((resolve, reject) => {
      const tx = db.transaction('videos', 'readwrite');
      const request = action(tx.objectStore('videos'));
      tx.oncomplete = () => resolve(request.result instanceof File ? request.result : undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export default function LocalVideo({ source, className, controls = false }: {
  source: File | string; className: string; controls?: boolean;
}) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let src = '';
    setFailed(false);
    setUrl('');
    const file = typeof source === 'string' ? videoStore(store => store.get(source)) : Promise.resolve(source);
    file.then(value => {
      if (!active) return;
      if (!value) return setFailed(true);
      src = URL.createObjectURL(value);
      setUrl(src);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (src) URL.revokeObjectURL(src); };
  }, [source]);
  if (failed) return <span className="text-xs text-slate-500">无法预览视频</span>;
  return <video src={url || undefined} className={className} playsInline controls={controls} muted preload="metadata" onError={() => setFailed(true)} />;
}
