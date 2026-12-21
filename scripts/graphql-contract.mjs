import { buildSchema, findBreakingChanges } from 'graphql';

// 契约门禁：对比基线 schema 的破坏性变更。登记在 graphql/removed.json 的故意移除被豁免，
// 其余破坏（含未登记的移除、类型/字段改型等）一律拦截。
export function contractBreakingChanges(previousText, currentText, removals = []) {
  const allowed = new Set(removals.map(entry => entry.kind === 'field'
    ? `${entry.parent}.${entry.name} was removed.`
    : `${entry.name} was removed.`));
  return findBreakingChanges(buildSchema(previousText), buildSchema(currentText))
    .filter(change => !allowed.has(change.description));
}
