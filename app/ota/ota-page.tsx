import Image from 'next/image';
import type { OtaVenue } from '../../graphql/generated';
import { otaImage } from './ota-image';
import OtaModules from './components/ota-modules';
import { PascaletteContent } from './pascalette-page';

export default function OtaPage({ venue, editModule }: { venue: OtaVenue; editModule?: string }) {
  return (
    <main aria-label="商家详情" className="mx-auto min-h-dvh w-full max-w-[var(--ota-width)] bg-[#f4f5f7] [--ota-surface:#dce3ed] [--ota-width:480px] py-4 text-[#212938] md:max-w-none md:pt-0">
      <OtaModules
        coverUrl={otaImage(venue.cover.url)}
        venueSlug={venue.slug}
        editModule={editModule}
        hero={
          <div className="flex flex-col items-center gap-4 text-center text-[#fff9e8]">
            <Image
              src={otaImage(venue.portrait.url)}
              unoptimized
              alt={venue.portrait.alt}
              width={80}
              height={80}
              className="size-20 rounded-full border-2 border-[#d9c28b] object-cover shadow-lg"
            />
            <p className="rounded-full border border-[#d9c28b]/80 bg-black/35 px-4 py-1.5 text-xs tracking-wider">
              {[venue.country.name, venue.region, venue.city].join(' · ')}
            </p>
            <h1 className="font-serif text-[28px] font-semibold md:text-5xl leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {venue.name}
            </h1>
            <p className="max-w-[24rem] text-sm leading-6 drop-shadow-[0_2px_5px_rgba(0,0,0,0.95)]">
              {venue.tagline}
            </p>
          </div>
        }
      >
        <PascaletteContent venue={venue} />
      </OtaModules>
    </main>
  );
}
