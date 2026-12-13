import Link from 'next/link';
import type { OtaConfigurationModule, OtaConfigurationOption } from '../../../graphql/generated';

export type SummaryModule = Pick<OtaConfigurationModule, 'id' | 'name'> & {
  options: Pick<OtaConfigurationOption, 'id' | 'title'>[];
};

function EditableDetail({ otaPath, target, text }: { otaPath: string; target: string; text: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <span>{text}</span>
      <Link
        href={otaPath + '?' + new URLSearchParams({ edit: target }) + '#configuration'}
        aria-label={'修改' + text}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-[#eef3fa] text-[#0b57d0] hover:bg-[#d3e3fd] focus-visible:outline-2 focus-visible:outline-[#0b57d0]"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13.5 6.5l4 4M4 20l4.5-1L20 7.5a1.4 1.4 0 0 0 0-2l-1.5-1.5a1.4 1.4 0 0 0-2 0L5 15.5 4 20Z" />
        </svg>
      </Link>
    </div>
  );
}

export default function OrderDetailsTable({ modules, otaPath }: { modules: SummaryModule[]; otaPath: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#d6dee9] bg-white">
      <table aria-labelledby="order-venue" className="w-full table-fixed border-collapse text-left [&_tr>:first-child]:border-r [&_tr>:first-child]:border-[#e2e7ee]">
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
          {modules.map(module => (
            <tr key={module.id} className="align-top">
              <th scope="row" className="py-[7px] pr-2 pl-[15px] text-[13px] font-normal text-[#4c5563]">{module.name}</th>
              <td className="py-[7px] pr-[15px] pl-[5px] text-sm leading-[21px] [overflow-wrap:anywhere]">
                <ul className="divide-y divide-[#e2e7ee] [&>li+li]:pt-1 [&>li:not(:last-child)]:pb-1">
                  {module.options.map(option => (
                    <li key={option.id}>
                      <EditableDetail otaPath={otaPath} target={module.id + ':' + option.id} text={option.title} />
                    </li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
