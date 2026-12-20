import { moduleCover } from '../../../utils/design-sections';

export default function WorkspaceCover({ category = 'venue' }: { category?: string }) {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden rounded-[inherit] bg-slate-800 2xl:block">
    <picture>
      <source media="(min-width: 96rem)" srcSet={moduleCover(category)} />
      <img alt="" className="absolute inset-0 size-full object-cover" />
    </picture>
    <div className="absolute inset-0 bg-linear-to-b from-black/20 via-black/55 to-black/30" />
  </div>;
}
