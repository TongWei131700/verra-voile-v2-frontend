'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readWeddingDesign, weddingListKey, type WeddingDesign } from '../wedding-plans';
import { weddingStyles, weddingStylesHref } from '../wedding-styles';

type SavedVenue = WeddingDesign & {
  id: string;
  title: string;
  href: string;
};

export default function WeddingSummary() {
  const [venues, setVenues] = useState<SavedVenue[] | null>(null);
  const [error, setError] = useState(false);
  const [showPublishNotice, setShowPublishNotice] = useState(false);

  useEffect(() => {
    try {
      const savedVenues = weddingStyles.flatMap(({ name, theme, venues }) =>
        venues.flatMap((venue) => {
          const id = `${theme}/${venue.slug}`;
          if (window.localStorage.getItem(weddingListKey(id)) !== '1') {
            return [];
          }

          return [{
            id,
            title: `${name} · ${venue.name}`,
            href: weddingStylesHref(theme, venue.slug),
            ...readWeddingDesign(id),
          }];
        }),
      );
      setVenues(savedVenues);
    } catch {
      setError(true);
    }
  }, []);

  if (error) {
    return <p role="alert">暂时无法读取婚礼清单。</p>;
  }

  if (venues === null) {
    return <p role="status">正在读取婚礼清单…</p>;
  }

  return (
    <>
      {venues.length === 0 ? (
        <p>婚礼清单暂时是空的。可以在地点详情页点击「加入婚礼清单」。</p>
      ) : (
        <ul className="grid list-none gap-5">
          {venues.map(({ id, title, href, requirements, products }) => (
            <li className="overflow-hidden rounded-xl border border-ink/15 bg-ivory" key={id}>
              <table className="w-full table-fixed border-collapse text-sm leading-relaxed tablet:text-base">
                <caption className="sr-only">{title}的婚礼清单</caption>
                <colgroup>
                  <col className="w-[7rem] tablet:w-40" />
                  <col />
                </colgroup>
                <tbody>
                  <tr>
                    <th className="border-e border-ink/10 bg-paper px-3 py-4 text-start font-semibold tablet:px-5" scope="row">
                      地点
                    </th>
                    <td className="px-4 py-4 wrap-anywhere tablet:px-6">
                      <Link
                        className="font-semibold underline decoration-ink/35 underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                        href={href}
                      >
                        {title}
                      </Link>
                    </td>
                  </tr>
                </tbody>

                {[
                  { label: '诉求', items: requirements },
                  { label: '供应商商品', items: products },
                ].map(({ label, items }) => items.length > 0 && (
                  <tbody key={label}>
                    {items.map((item, index) => (
                      <tr key={item}>
                        {index === 0 && (
                          <th
                            className="border-e border-t border-ink/10 bg-paper px-3 py-3 text-start align-top font-semibold tablet:px-5"
                            rowSpan={items.length}
                            scope="rowgroup"
                          >
                            {label}
                          </th>
                        )}
                        <td className="border-t border-ink/10 px-4 py-3 wrap-anywhere tablet:px-6">
                          {item}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </li>
          ))}
        </ul>
      )}

      <footer className="mt-8 flex flex-wrap items-center justify-end gap-3 border-t border-ink/15 pt-4">
        <p className="text-sm text-ink/70" role="status">
          {showPublishNotice ? '当前演示尚未接入发布服务。' : ''}
        </p>
        <button
          className="min-h-11 cursor-pointer rounded-lg bg-ink px-5 font-medium text-ivory hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-default disabled:bg-ink/65"
          type="button"
          disabled={venues.length === 0}
          onClick={() => setShowPublishNotice(true)}
        >
          发布需求
        </button>
      </footer>
    </>
  );
}
