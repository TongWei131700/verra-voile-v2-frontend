'use client';

import { useEffect, useState } from 'react';
import { weddingListKey } from '../wedding-plans';

export default function WeddingListAction({ venueId }: { venueId: string }) {
  const storageKey = weddingListKey(venueId);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    try {
      setAdded(window.localStorage.getItem(storageKey) === '1');
    } catch {
      setError(true);
    }
  }, [storageKey]);

  function addVenue() {
    try {
      window.localStorage.setItem(storageKey, '1');
      setAdded(true);
      setError(false);
    } catch {
      setError(true);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <span className="text-sm text-red-800" role="status">
        {error ? '暂时无法保存到婚礼清单' : ''}
      </span>
      <button
        className="min-h-11 cursor-pointer rounded-lg bg-ink px-5 font-medium text-ivory hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-default disabled:bg-ink/65"
        type="button"
        onClick={addVenue}
        disabled={added}
      >
        {added ? '已加入婚礼清单' : '加入婚礼清单'}
      </button>
    </div>
  );
}
