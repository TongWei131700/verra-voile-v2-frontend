import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { OtaConfigurationModule, OtaConfigurationOption } from '../../../graphql/generated';
import { OTA_CONFIGURATION } from '../../../graphql/operations';
import { requestGraphQL } from '../../../utils/graphql-client';
import { otaImage } from '../ota-image';
import { configurationFormId, readConfigurationSelection } from '../configuration-selection';

type ConfigurationTarget = { venueSlug: string; editModule?: string };

const previewModuleCount = 2;
const cardGrid = 'grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fill,15rem)]';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#334155]';

type ConfigurationRequest =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; modules: OtaConfigurationModule[] };

export default function OtaConfiguration({ venueSlug, editModule }: ConfigurationTarget) {
  const [request, setRequest] = useState<ConfigurationRequest>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestGraphQL<{ otaConfiguration: OtaConfigurationModule[] }>(OTA_CONFIGURATION, {}, controller.signal)
      .then(({ otaConfiguration }) => {
        if (!controller.signal.aborted) setRequest({ status: 'ready', modules: otaConfiguration });
      })
      .catch(() => {
        if (!controller.signal.aborted) setRequest({ status: 'error' });
      });

    return () => controller.abort();
  }, [attempt]);

  if (request.status === 'loading') return <ConfigurationSkeleton />;
  if (request.status === 'error') {
    return (
      <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-3 text-sm">
        <p>场地配置暂时无法加载</p>
        <button
          type="button"
          className={'cursor-pointer rounded-lg border border-slate-300 px-3 py-2 font-medium ' + focusRing}
          onClick={() => {
            setRequest({ status: 'loading' });
            setAttempt(current => current + 1);
          }}
        >
          重试
        </button>
      </div>
    );
  }
  if (!request.modules.length) return <p className="mt-4 text-sm text-slate-600">暂无场地配置</p>;

  return <ConfigurationList key={venueSlug} modules={request.modules} venueSlug={venueSlug} editModule={editModule} />;
}

function ConfigurationSkeleton() {
  return (
    <div role="status" aria-label="正在加载场地配置" className="mt-4">
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        {[2, 3].map(cardCount => (
          <div key={cardCount} className="space-y-2">
            <div className="my-2 h-5 w-20 rounded bg-slate-300/75" />
            <div className={cardGrid}>
              {Array.from({ length: cardCount }, (_, index) => (
                <div key={index} className="overflow-hidden rounded-xl border border-slate-200 bg-white/75">
                  <div className="aspect-[16/9] bg-slate-300/65" />
                  <div className="flex h-11 items-center justify-between gap-2 px-3">
                    <div className="h-3 w-24 rounded bg-slate-300/75" />
                    <div className="size-4 shrink-0 rounded bg-slate-200" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="mx-auto h-11 w-24 rounded-full bg-slate-200" />
      </div>
    </div>
  );
}

function ConfigurationList({ modules, venueSlug, editModule }: ConfigurationTarget & { modules: OtaConfigurationModule[] }) {
  const [activeOption, setActiveOption] = useState<OtaConfigurationOption | null>(null);
  const [savedOptions] = useState(() => readConfigurationSelection(venueSlug));
  const [targetModule, targetOption] = editModule?.split(':', 2) ?? [];
  const editModuleIndex = modules.findIndex(module => module.id === targetModule);
  const editCheckbox = useRef<HTMLInputElement>(null);
  const [showAllModules, setShowAllModules] = useState(editModuleIndex >= previewModuleCount);
  const editHeading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const modulePreview = useRef<HTMLDivElement>(null);
  const listToggle = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (activeOption) dialog.current?.showModal();
  }, [activeOption]);

  useLayoutEffect(() => {
    const checkbox = editCheckbox.current;
    if (checkbox) {
      checkbox.focus({ preventScroll: true });
      checkbox.scrollIntoView({ block: 'center', behavior: 'instant' });
    } else {
      editHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [editModule]);

  useLayoutEffect(() => {
    if (listToggle.current !== document.activeElement) return;
    if (showAllModules) {
      modulePreview.current?.focus({ preventScroll: true });
    } else {
      listToggle.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }, [showAllModules]);

  function renderModule(module: OtaConfigurationModule) {
    const headingId = 'consultation-module-' + module.id;

    return (
      <details key={module.id} open className="group/module">
        <summary className={'list-none cursor-pointer rounded-md py-1 [&::-webkit-details-marker]:hidden ' + focusRing}>
          <h3 id={headingId} ref={module.id === targetModule ? editHeading : undefined} className="flex scroll-mt-4 items-center justify-between gap-3 text-base leading-6 font-semibold">
            {module.name}
            <span aria-hidden="true" className="mr-1 size-2 shrink-0 rotate-45 border-r-2 border-b-2 border-slate-500 group-open/module:rotate-225" />
          </h3>
        </summary>
        <ul aria-labelledby={headingId} className={'mt-2 ' + cardGrid}>
          {module.options.map(option => (
            <li key={option.id} className="relative min-w-0 rounded-xl border border-[#dfe3ea] bg-white transition-colors hover:border-[#8796ad] has-checked:border-slate-600 has-checked:bg-slate-50">
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={event => {
                  event.currentTarget.focus({ preventScroll: true });
                  setActiveOption(option);
                }}
                className={'flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-[11px] text-left ' + focusRing}
              >
                <Image
                  src={otaImage(option.imageUrl)}
                  alt=""
                  width={360}
                  height={480}
                  unoptimized
                  className="aspect-[16/9] w-full bg-[#dce3ed] object-cover"
                />
                <span className="flex min-h-11 w-full flex-1 items-center py-2.5 pr-11 pl-3 text-sm leading-5 font-medium">
                  {option.title}
                </span>
              </button>
              <label className="absolute right-0 bottom-0 grid size-11 cursor-pointer place-items-center">
                <input
                  type="checkbox"
                  ref={module.id === targetModule && String(option.id) === targetOption ? editCheckbox : undefined}
                  form={configurationFormId}
                  name="option"
                  value={option.id}
                  defaultChecked={savedOptions.has(String(option.id))}
                  aria-label={option.title}
                  className={'size-4 cursor-pointer accent-slate-700 ' + focusRing}
                />
              </label>
            </li>
          ))}
        </ul>
      </details>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <input form={configurationFormId} type="hidden" name="configurationReady" value="1" />
      {modules.slice(0, previewModuleCount).map(renderModule)}
      {modules.length > previewModuleCount && (
        <div>
          <div
            ref={modulePreview}
            id="consultation-module-preview"
            tabIndex={-1}
            inert={!showAllModules}
            aria-hidden={!showAllModules}
            className={showAllModules ? undefined : 'max-h-28 overflow-hidden [mask-image:linear-gradient(to_bottom,black_25%,transparent)]'}
          >
            {renderModule(modules[previewModuleCount])}
          </div>
          <div id="consultation-more-modules" hidden={!showAllModules} className="mt-4 space-y-4">
            {modules.slice(previewModuleCount + 1).map(renderModule)}
          </div>
          <div className={'relative flex justify-center [overflow-anchor:none] ' + (showAllModules ? 'mt-4' : '-mt-5')}>
            <button
              ref={listToggle}
              type="button"
              aria-expanded={showAllModules}
              aria-controls="consultation-module-preview consultation-more-modules"
              onClick={() => setShowAllModules(current => !current)}
              className={'min-h-11 cursor-pointer rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold shadow-sm hover:bg-slate-50 ' + focusRing}
            >
              {showAllModules ? '收起列表' : '查看更多'}
            </button>
          </div>
        </div>
      )}

      <dialog
        ref={dialog}
        aria-labelledby="consultation-option-title"
        onClose={() => setActiveOption(null)}
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl border border-[#dfe3ea] bg-white text-[#212938] shadow-xl backdrop:bg-[#182230]/55"
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h2 id="consultation-option-title" className="text-base font-semibold">{activeOption?.title}</h2>
          <form method="dialog">
            <button type="submit" aria-label="关闭咨询详情" className={'grid size-8 cursor-pointer place-items-center rounded-lg bg-[#e7ecf3] text-xl ' + focusRing}>×</button>
          </form>
        </header>
        <p className="px-4 py-4 text-sm leading-6">{activeOption?.question}</p>
      </dialog>
    </div>
  );
}
