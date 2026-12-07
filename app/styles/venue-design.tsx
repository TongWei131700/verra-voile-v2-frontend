'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { emptyDesign, readWeddingDesign, saveWeddingDesign, type WeddingDesign } from '../wedding-plans';

import type { ConsultationGroup } from './consultation-checklist';

const requirementCardClassName = 'flex h-full min-h-14 w-full cursor-pointer flex-col justify-center rounded-lg border border-ink/20 bg-ivory p-3 text-left text-sm wrap-anywhere hover:border-ink/60 focus-visible:outline-2 disabled:cursor-default';

const requirementModules = [
  {
    title: '模块1 · 场地与布置',
    className: 'rounded-xl bg-white p-4',
    options: ['不要外人打扰', '增加10把椅子'],
  },
  {
    title: '模块2 · 仪式安排',
    options: ['婚礼仪式摆放在树林边', '预留宾客休息区'],
  },
];
const supplierProducts = ['商品1', '商品2', '商品3'];
const tipClassName = 'max-w-full rounded-xl border border-ink/15 bg-ivory px-3.5 py-2 text-sm wrap-anywhere';

type VenueDesignProps = {
  venueId: string;
  consultationGroups: ConsultationGroup[] | null;
};

export default function VenueDesign({ venueId, consultationGroups }: VenueDesignProps) {
  const [draft, setDraft] = useState('');
  const [design, setDesign] = useState(emptyDesign);
  const [error, setError] = useState(false);
  const { requirements, products } = design;

  useEffect(() => {
    try {
      setDesign(readWeddingDesign(venueId));
    } catch {
      setError(true);
    }
  }, [venueId]);

  function updateDesign(update: (current: WeddingDesign) => WeddingDesign) {
    try {
      const next = update(readWeddingDesign(venueId));
      saveWeddingDesign(venueId, next);
      setDesign(next);
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    }
  }

  function addRequirement(requirement: string) {
    return updateDesign((current) => current.requirements.includes(requirement)
      ? current
      : { ...current, requirements: [...current.requirements, requirement] });
  }

  function toggleRequirement(requirement: string) {
    updateDesign((current) => ({
      ...current,
      requirements: current.requirements.includes(requirement)
        ? current.requirements.filter((item) => item !== requirement)
        : [...current.requirements, requirement],
    }));
  }

  function toggleProduct(product: string) {
    updateDesign((current) => ({
      ...current,
      products: current.products.includes(product)
        ? current.products.filter((name) => name !== product)
        : [...current.products, product],
    }));
  }

  function submitRequirement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const requirement = draft.trim();
    if (!requirement) {
      return;
    }

    if (addRequirement(requirement)) {
      setDraft('');
    }
  }

  return (
    <>
      <section aria-labelledby="venue-requirements-heading">
        <h2 className="wedding-card-title" id="venue-requirements-heading">我的诉求</h2>
        <div className="mt-5" aria-live="polite">
          {requirements.length === 0 ? (
            <p className="text-sm text-ink/65">暂无诉求</p>
          ) : (
            <ul className="flex list-none flex-wrap gap-2">
              {requirements.map((requirement) => (
                <li className={tipClassName} key={requirement}>{requirement}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-10 tablet:mt-14" aria-labelledby="venue-design-heading">
        <h2 className="wedding-card-title" id="venue-design-heading">布局</h2>
        {requirementModules.map(({ title, options, className = '' }) => (
          <section className={`mt-5 ${className}`} key={title}>
            <h3 className="font-semibold">{title}</h3>
            <ul className="mt-3 grid list-none grid-cols-2 gap-2">
              {options.map((requirement) => {
                const added = requirements.includes(requirement);

                return (
                  <li className="min-w-0" key={requirement}>
                    <button
                      className={`${requirementCardClassName} disabled:bg-ink/10`}
                      type="button"
                      onClick={() => addRequirement(requirement)}
                      disabled={added}
                    >
                      {requirement}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <form className="mt-5 flex items-stretch gap-2" onSubmit={submitRequirement}>
          <label className="sr-only" htmlFor="venue-requirement">婚礼场地需求</label>
          <input
            className="min-w-0 flex-1 rounded-lg border border-ink/20 bg-ivory px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-ink"
            id="venue-requirement"
            placeholder="输入你的婚礼场地需求"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button
            className="min-h-11 shrink-0 cursor-pointer rounded-lg bg-ink px-4 font-medium text-ivory hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-default disabled:bg-ink/65"
            type="submit"
            disabled={!draft.trim()}
          >
            确定
          </button>
        </form>
        <section className="mt-8" aria-labelledby="consultation-checklist-heading">
          <h3 className="font-serif text-xl font-semibold" id="consultation-checklist-heading">
            大理目的地婚礼咨询清单
          </h3>
          {consultationGroups === null ? (
            <p className="mt-3 text-sm text-ink/65">暂时无法加载咨询清单，请稍后刷新页面。</p>
          ) : consultationGroups.map(({ code, stage, title, questions }, index) => (
            <div key={code}>
              {stage !== consultationGroups[index - 1]?.stage && (
                <h4 className="mt-5 font-semibold">{stage}</h4>
              )}
              <details className="mt-3 rounded-xl bg-white p-4">
                <summary className="cursor-pointer font-semibold focus-visible:outline-2">
                  {code} {title} <span className="ml-1 text-sm font-normal text-ink/65">{questions.length} 项</span>
                </summary>
                <ul className="mt-3 grid list-none grid-cols-1 gap-2 min-[30rem]:grid-cols-2">
                  {questions.map(({ id, text, note }) => {
                    const selected = requirements.includes(text);

                    return (
                      <li className="min-w-0" key={id}>
                        <button
                          className={`${requirementCardClassName} relative pr-9 aria-pressed:border-ink aria-pressed:inset-ring-1 aria-pressed:inset-ring-ink`}
                          type="button"
                          onClick={() => toggleRequirement(text)}
                          aria-pressed={selected}
                        >
                          <span>{text}</span>
                          {note && <span className="mt-1 text-ink/65">{note}</span>}
                          {selected && (
                            <span className="absolute top-3 right-3 font-bold text-black" aria-hidden="true">✓</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </div>
          ))}
        </section>
      </section>
      <section className="mt-10 tablet:mt-14" aria-labelledby="supplier-recommendations-heading">
        <h2 className="wedding-card-title" id="supplier-recommendations-heading">供应商推荐</h2>
        <ul className="mt-5 grid list-none gap-3 sm:grid-cols-3 lg:gap-2">
          {supplierProducts.map((product) => {
            const selected = products.includes(product);

            return (
              <li key={product}>
                <button
                  type="button"
                  className="flex min-h-24 w-full cursor-pointer items-end justify-between gap-2 rounded-xl border border-ink/15 bg-ivory p-4 text-left hover:border-ink/50 focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-ink sm:min-h-28"
                  aria-label={product}
                  aria-pressed={selected}
                  onClick={() => toggleProduct(product)}
                >
                  <span className="text-lg font-semibold">{product}</span>
                  <span className="text-sm" aria-hidden="true">{selected ? '✓ 已选' : '+ 选择'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {error && <p className="mt-3 text-sm text-red-800" role="alert">暂时无法读写婚礼设计</p>}
    </>
  );
}
