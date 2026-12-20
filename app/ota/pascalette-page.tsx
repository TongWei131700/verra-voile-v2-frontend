import OtaGallery from './components/ota-gallery';
import Image from 'next/image';
import type { OtaVenue } from '../../graphql/generated';
import { otaImage } from './ota-image';
import PascaletteBooking from './components/pascalette-booking';

const heading = 'mb-6 border-b border-[#e8e0d4] pb-2.5 text-lg font-medium tracking-[3px]';

export function PascaletteContent({ venue }: { venue: OtaVenue }) {
  return (
    <div className="font-[Cormorant_Garamond,Noto_Serif_SC,Songti_SC,serif] text-[#3a3530]">
      <div className="mx-auto max-w-[90rem] px-5 md:px-8">
        <section aria-labelledby="ota-about" className="px-1 py-10">
          <h2 id="ota-about" className="mb-3 text-center text-[28px] leading-[1.7] tracking-[6px]">关于场地</h2>
          <div aria-hidden="true" className="mx-auto mb-8 h-px w-20 bg-[linear-gradient(90deg,transparent,#d4b896,transparent)]" />
          <div className="mx-auto max-w-[46rem] space-y-5 text-justify text-base leading-8 tracking-[0.5px] text-[#4a4038]">
            {venue.about.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </div>
          <p aria-hidden="true" className="mt-8 text-center text-[#b28c64]">◇</p>
        </section>

        <section aria-labelledby="ota-features" className="mt-6">
          <h2 id="ota-features" className={heading}>场地特色</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {venue.features.map(feature => (
              <section key={feature.name} className="rounded-xl bg-white p-6">
                <h3 className="mb-0.5 text-base leading-7 font-semibold text-[#2c2c2c]">{feature.name}</h3>
                <p className="mb-4 text-[11px] leading-[1.7] tracking-[1px] text-[#777] uppercase">{feature.english}</p>
                <ul className="divide-y divide-black/[0.04]">
                  {feature.items.map(item => (
                    <li key={item} className="flex gap-2.5 py-2 text-sm leading-6 text-[#333]">
                      <span aria-hidden="true" className="text-base font-semibold text-[#b8860b]">✓</span>{item}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>

        <section aria-labelledby="ota-location" className="py-10">
          <h2 id="ota-location" className={heading}>地点</h2>
          <a href={venue.mapUrl} className="flex gap-3" target="_blank" rel="noreferrer">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-1 shrink-0 text-[#b76e79]">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <div>
              <p className="mb-1 text-[15px] leading-[1.7] font-medium text-[#2a2723]">{venue.address.street}</p>
              <p className="text-[13px] leading-[1.7] text-[#666]">{venue.address.locality}</p>
              <span className="mt-1.5 inline-block text-xs text-[#9e5360]">在 Google Maps 中搜索 →</span>
            </div>
          </a>
        </section>

        <section aria-labelledby="ota-gallery" className="pb-10">
          <h2 id="ota-gallery" className={heading}>图集</h2>
          <OtaGallery photos={venue.gallery.map(photo => otaImage(photo.url))}>
            {venue.gallery.map((photo, index) => {
              const source = otaImage(photo.url);
              return (
                <a key={index} data-index={index} href={source} target="_blank" rel="noreferrer" className="mb-2 block cursor-zoom-in break-inside-avoid overflow-hidden rounded-lg bg-[#eee6da] md:mb-4">
                  <Image src={source} alt={photo.alt} width={photo.width} height={photo.height} unoptimized referrerPolicy="no-referrer" className="block h-auto w-full" />
                </a>
              );
            })}
          </OtaGallery>
        </section>
      </div>

      <footer className="border-t border-[#e8e0d4] px-5 pt-10 pb-8 text-center text-sm text-[#777]">
        <p className="text-xl tracking-[4px]">V &amp; V</p>
        <p className="mt-1 text-xs tracking-[3px] uppercase">Forever &amp; Always</p>
        <p className="mt-3 text-xs">© 2026 Verra &amp; Voile (Beijing) Network Technology Co., Ltd.</p>
        <a href="https://beian.miit.gov.cn/" className="mt-2 inline-block text-xs" target="_blank" rel="nofollow noreferrer">皖ICP备2026019280号-1</a>
      </footer>
      <PascaletteBooking website={venue.websiteUrl} venueSlug={venue.slug} />
    </div>
  );
}
