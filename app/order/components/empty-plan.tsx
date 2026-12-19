import Link from 'next/link';

export default function EmptyPlan({ href = '/' }: { href?: string }) {
  return (
    <section className="flex min-h-[calc(100dvh-220px)] flex-col items-center justify-center border-t border-neutral-100 py-6 text-center">
      <svg aria-hidden="true" viewBox="0 0 260 192" className="h-[clamp(130px,24dvh,210px)] max-w-full">
        <ellipse cx="130" cy="173" rx="82" ry="6" fill="#f6f2ed" />
        <circle cx="130" cy="94" r="83" fill="#faf6f1" />
        <g stroke="#b6976c" strokeWidth="1.4" fill="none" strokeLinecap="round">
          <path d="M68 149Q39 122 36 87M44 118Q46 102 56 96M47 124Q33 112 22 113M180 156Q213 135 222 78M217 103Q222 91 238 88M213 116Q211 102 204 97"/>
          <path fill="#e5cdaa" d="M37 99Q26 93 30 79Q40 85 37 99M44 117Q43 103 56 96Q56 110 44 117M40 120Q26 123 20 112Q33 111 40 120M219 98Q223 84 240 87Q232 99 219 98M222 84Q215 70 226 61Q230 74 222 84M214 118Q202 112 203 95Q215 101 214 118"/>
        </g>
        <g fill="#c69d64">
          <path d="M54 35q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11M198 19q1 13 11 14-10 1-11 14-1-13-11-14 10-1 11-14M228 128q0 7 7 8-7 1-7 8-1-7-7-8 6-1 7-8"/>
          <circle cx="75" cy="26" r="2"/><circle cx="29" cy="63" r="2"/><circle cx="214" cy="53" r="2"/>
        </g>
        <g strokeLinejoin="round">
          <path d="M58 86 124 35Q130 30 136 35L202 86V161H58Z" fill="#d6b997" stroke="#b89a75"/>
          <g transform="rotate(-7 130 88)">
            <rect x="76" y="30" width="108" height="112" rx="5" fill="#fffdf8" stroke="#c3a885"/>
            <rect x="82" y="36" width="96" height="99" rx="2" fill="none" stroke="#e9d6ba"/>
            <g fill="none" stroke="#bb8d4c" strokeWidth="2.3">
              <circle cx="122" cy="72" r="13"/><circle cx="138" cy="72" r="13"/>
              <path d="m133 53 3-4h5l3 4-6 6Z" fill="#f5dfbf" strokeWidth="1.4"/>
            </g>
            <path d="M108 96h44m-35 6h26" stroke="#d8c1a1" strokeLinecap="round"/>
          </g>
          <path d="M58 86 130 132 202 86V161Q202 166 197 166H63Q58 166 58 161Z" fill="#efdfcd" stroke="#c5aa88"/>
          <path d="m59 163 65-43q6-4 12 0l65 43q-1 4-6 4H65q-5 0-6-4Z" fill="#f8ecdd" stroke="#c5aa88"/>
          <circle cx="130" cy="128" r="14" fill="#b97569" stroke="#a05d52"/>
          <circle cx="130" cy="128" r="11" fill="none" stroke="#e6ac96"/>
          <path d="M130 134c-16-10-4-15 0-9 4-6 16-1 0 9" fill="#ffead7"/>
        </g>
      </svg>
      <h2 className="mt-5 font-serif text-[22px] font-semibold tracking-wide">从一份灵感开始</h2>
      <p className="mt-2 text-sm leading-6 text-neutral-500">
        挑选喜欢的场地、花艺或礼服<br />您的选择和商家报价会汇集在这里
      </p>
      <Link href={href} prefetch={false} className="mt-7 inline-flex h-12 items-center justify-center gap-4 rounded-full bg-neutral-900 px-9 text-[15px] font-medium text-white active:bg-neutral-700">
        开始设计
        <svg aria-hidden="true" width="19" height="18" viewBox="0 0 20 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 9h16m-6-6 6 6-6 6"/>
        </svg>
      </Link>
    </section>
  );
}
