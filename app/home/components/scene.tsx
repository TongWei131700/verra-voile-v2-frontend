import Link from 'next/link';
import Image from 'next/image';
import type { HomeData } from '../../../server/home';
import DesignPending from '../../design/design-pending';

const card = 'h-[11.94em] w-[8em] flex-none snap-start overflow-hidden rounded-[.48em] border border-[#dcc49e66] bg-[#202a23] transition duration-300 hover:border-[#dcc49e] hover:-translate-y-1 phone:hover:translate-y-0 focus-within:border-[#dcc49e] motion-safe:animate-home-reveal';
const english = 'block font-serif text-[.87em] leading-[1.3] text-[#dcc49e] italic';

export default function Scene({ step, current, data, lite }: { lite: boolean; step: number; current: boolean; data: HomeData }) {
  const index = Math.floor(step / 2);
  const shop = step % 2 === 1;
  const { id, name, title, caption, cards, design, listing } = data.chapters[index];
  const placement = shop ? 'left-1/2 top-[15%] text-center text-[min(1.62vw,3dvh)] tracking-widest phone:top-[32%] phone:text-[min(5.65vw,3dvh)]'
    : (index % 2 ? 'left-[71%]' : 'left-[29%]') + ' top-1/2 -mt-[5vw] phone:left-1/2 phone:top-[21%] phone:mt-0 phone:w-[94%] phone:text-center phone:whitespace-normal';
  return <section id={current ? id : undefined} data-current={current} data-step={step} inert={!current}
    className={`pointer-events-none absolute inset-0 z-10 ${lite ? '[&_*]:animate-none' : current ? 'motion-safe:animate-home-arrive' : 'motion-safe:animate-home-depart motion-reduce:hidden'}`}>
    <Link className={`pointer-events-auto absolute -translate-x-1/2 whitespace-nowrap [text-shadow:0_2px_20px_#101012] hover:text-[#f2ddbc] motion-safe:animate-home-reveal ${placement}`} href={design} prefetch={false}>
      {shop && <span>{data.intro}</span>}
      <h1 className={shop ? 'mt-[1.6dvh] text-[length:calc(4.07*var(--unit))] leading-[1.45] tracking-normal phone:mt-[.9dvh] phone:text-[min(11vw,5.4dvh)]'
        : 'text-[min(4.18vw,9dvh)] leading-[1.45] tracking-[-.03em] phone:text-[min(8.5vw,46px)]'}>{shop ? name : title}</h1>
      {!shop && <p className="mt-[3.2dvh] text-[clamp(14px,1.46vw,26px)] tracking-[.045em] text-[#d2cdc5] phone:mx-auto phone:mt-[2.4dvh] phone:max-w-[88%] phone:text-[min(4.35vw,22px)] phone:tracking-normal phone:text-balance">{caption}</p>}
      <DesignPending />
    </Link>
    {shop && <ul aria-label={name + '风格'} className="pointer-events-auto absolute top-[var(--rail-top)] left-1/2 flex -translate-x-1/2 gap-[.61em] text-[length:var(--rail-size)] leading-tight phone:left-0 phone:w-full phone:translate-x-0 phone:snap-x phone:scroll-px-[6.15vw] phone:overflow-x-auto phone:overscroll-x-contain phone:px-[6.15vw] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {cards.map(({ title, englishTitle, href, image }, i) =>
        <li key={href} className={card} style={{animationDelay: i * 60 + 'ms'}}>
          <Link href={href} className="block h-full" prefetch={false}>
            <Image className="h-[71.2%] w-full bg-white/5 object-cover" src={image} unoptimized={image.startsWith('https://')} alt="" width={460} height={490} sizes="(max-width: 760px) 33vw, 16vw" draggable={false} />
            <div className="px-[.58em] py-[.47em]"><small className="float-right font-sans text-[.55em] leading-[2] text-[#dcc49e]">{String(i + 1).padStart(2,'0')}</small>{title}<em className={english} lang="en">{englishTitle}</em></div>
            <DesignPending />
          </Link>
        </li>)}
      <li className={card}><Link className="flex h-full flex-col items-center justify-center gap-[.25em]" href={listing} prefetch={false}>
        <span className="mb-[.25em] font-sans text-[1.8em] leading-[1.6] text-[#dcc49e]" aria-hidden="true">→</span>{data.more}<em className={english} lang="en">{data.englishMore}</em>
      </Link></li>
    </ul>}
  </section>;
}
