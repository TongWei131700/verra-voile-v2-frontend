import { publicAsset } from '../public-asset';
import Image from 'next/image';
import Link from 'next/link';
import { weddingStylesHref, type WeddingStyle } from '../wedding-styles';
import { loadConsultationChecklist } from './consultation-checklist';
import VenueDesign from './venue-design';
import WeddingListAction from './wedding-list-action';

const venueImages = {
  castle: '/venues/castle.webp',
  meadow: '/venues/meadow.jpg',
  beach: '/venues/beach.jpg',
} as const;

type VenueDetailProps = {
  weddingStyle: WeddingStyle;
  venueDetails: WeddingStyle['venues'][number];
};

export default async function VenueDetail({ weddingStyle, venueDetails }: VenueDetailProps) {
  const consultationGroups = await loadConsultationChecklist();
  const venueId = `${weddingStyle.theme}/${venueDetails.slug}`;

  return (
    <main className="relative isolate flex h-dvh flex-col overflow-clip">
      <header className="pointer-events-none relative z-20 shrink-0 px-5 max-lg:absolute max-lg:inset-x-0 max-lg:top-0 max-lg:pt-3 lg:pointer-events-auto lg:border-b lg:border-ink/10 lg:bg-ivory lg:px-10 lg:py-4">
        <Link
          aria-label={`返回${weddingStyle.name}婚礼推荐地点`}
          className="pointer-events-auto inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 max-lg:min-h-11 max-lg:rounded-full max-lg:bg-black/60 max-lg:px-3.5 max-lg:text-sm max-lg:font-medium max-lg:text-white lg:underline lg:underline-offset-4"
          href={weddingStylesHref(weddingStyle.theme)}
        >
          <span aria-hidden="true">←</span>
          <span>返回{weddingStyle.name}<span className="hidden lg:inline">婚礼推荐地点</span></span>
        </Link>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="flex min-h-[calc(min(20rem,36dvh)+5rem)] shrink-0 items-end bg-ink text-ivory lg:relative lg:min-h-0 lg:overflow-hidden" aria-labelledby="venue-heading">
          <Image
            src={publicAsset(venueImages[weddingStyle.theme])}
            alt={`${weddingStyle.name}婚礼场地示意`}
            fill
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="object-cover"
            preload
          />
          <div className="relative z-10 w-full bg-linear-to-t from-black/85 to-transparent px-5 pt-[min(5rem,8dvh)] pb-12 max-lg:bg-[linear-gradient(to_bottom,transparent,rgba(0,0,0,0.85)_calc(100%-1.5rem),transparent)] lg:px-10 lg:pt-20 lg:pb-10">
            <h1 className="font-serif text-4xl font-semibold lg:text-6xl" id="venue-heading">{venueDetails.name}</h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed lg:text-base">{venueDetails.description}</p>
          </div>
        </section>

        <section
          aria-label="场地配置"
          tabIndex={0}
          className="relative z-10 min-h-0 min-w-0 venue-config-scrollbar flex-1 overflow-y-auto overscroll-contain scroll-py-6 rounded-t-3xl lg:scroll-py-8 bg-paper/80 px-5 py-6 max-lg:-mt-6 lg:rounded-none lg:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 lg:border-l lg:border-ink/10 lg:px-8 lg:py-8"
        >
          <VenueDesign key={venueId} venueId={venueId} consultationGroups={consultationGroups} />
        </section>
      </div>

      <footer className="sticky bottom-0 z-10 shrink-0 border-t border-ink/10 bg-paper pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-[1248px] flex-wrap items-center justify-between gap-2 px-[clamp(20px,5vw,64px)] py-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-lg border border-ink/20 px-4 font-medium hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2"
            href="/my-wedding"
          >
            查看我的婚礼
          </Link>
          <WeddingListAction key={venueId} venueId={venueId} />
        </div>
      </footer>
    </main>
  );
}
