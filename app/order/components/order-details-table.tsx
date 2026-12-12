import Link from 'next/link';
import { publicAsset } from '../../../utils/public-asset';
import { formatOrderAmount, type order } from '../mock/order';

type Service = (typeof order.sections)[number];

function EditableDetail({ otaPath, target, label, text }: { otaPath: string; target: string; label: string; text: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <span>{text}</span>
      <Link
        href={otaPath + '?' + new URLSearchParams({ edit: target }) + '#configuration'}
        aria-label={'修改' + label}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-[#eef3fa] text-[#0b57d0] hover:bg-[#d3e3fd] focus-visible:outline-2 focus-visible:outline-[#0b57d0]"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13.5 6.5l4 4M4 20l4.5-1L20 7.5a1.4 1.4 0 0 0 0-2l-1.5-1.5a1.4 1.4 0 0 0-2 0L5 15.5 4 20Z" />
        </svg>
      </Link>
    </div>
  );
}

export default function OrderDetailsTable({ service, otaPath }: { service: Service; otaPath: string }) {
  const headingId = `order-${service.id}`;

  return (
    <section aria-labelledby={headingId}>
      <header className="mb-2 flex items-center gap-2.5">
        <span className="rounded-full bg-[#d3e3fd] p-[7px]">
          <img src={publicAsset(service.icon)} alt="" width={18} height={18} />
        </span>
        <h2 id={headingId} className="flex-1 text-[18px] leading-7 font-medium">{service.title}</h2>
        <span lang="en" className="font-[Roboto,Arial,sans-serif] text-[11px] leading-[15px] font-medium tracking-[0.9px] text-[#4c5563] uppercase">
          {service.caption}
        </span>
      </header>

      <div className="overflow-hidden rounded-2xl border border-[#d6dee9] bg-white">
        <table aria-labelledby={headingId} className="w-full table-fixed border-collapse text-left [&_tr>:first-child]:border-r [&_tr>:first-child]:border-[#e2e7ee]">
          <colgroup>
            <col className="w-[114px]" />
            <col />
          </colgroup>
          <thead className="bg-[#eef3fa] text-xs leading-[18px] text-[#4c5563]">
            <tr>
              <th scope="col" className="py-[7px] pr-2 pl-[15px] font-medium">项目</th>
              <th scope="col" className="py-[7px] pr-[15px] pl-[5px] font-medium">明细</th>
            </tr>
          </thead>
          <tbody className="leading-[21px] [&_tr]:border-t [&_tr]:border-[#e2e7ee]">
            {service.rows.map(row => (
              <tr key={row.label} className="align-top">
                <th scope="row" className="py-[7px] pr-2 pl-[15px] text-[13px] font-normal text-[#4c5563]">{row.label}</th>
                <td className="py-[7px] pr-[15px] pl-[5px] text-sm leading-[21px] [overflow-wrap:anywhere]">
                  {'target' in row ? (
                    <EditableDetail otaPath={otaPath} target={row.target} label={row.label} text={row.value} />
                  ) : (
                    <ul className="divide-y divide-[#e2e7ee] [&>li+li]:pt-1 [&>li:not(:last-child)]:pb-1">
                      {row.value.map(item => (
                        <li key={item.target}>
                          <EditableDetail otaPath={otaPath} target={item.target} label={item.text} text={item.text} />
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
            <tr className="bg-[#f3f7fe] font-medium">
              <th scope="row" className="py-[7px] pr-2 pl-[15px] text-[13px] font-medium text-[#4c5563]">{service.feeLabel}</th>
              <td className="py-[7px] pr-[15px] pl-[5px] font-[Roboto,Arial,sans-serif] text-sm leading-[21px] text-[#0b57d0]">
                <EditableDetail otaPath={otaPath} target={service.feeTarget} label={service.feeLabel} text={formatOrderAmount(service.fee)} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
