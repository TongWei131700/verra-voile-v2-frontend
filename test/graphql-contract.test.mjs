import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contractBreakingChanges } from '../scripts/graphql-contract.mjs';

const previous = `type Query { otaVenue: OtaVenue, catalog: ID! }
type OtaVenue { id: ID!, name: String! }`;
const current = `type Query { catalog: ID! }`;

test('未登记的类型与字段移除仍被契约门禁拦截', () => {
  const breaking = contractBreakingChanges(previous, current, []);
  assert.deepEqual(breaking.map(change => change.description).sort(),
    ['OtaVenue was removed.', 'Query.otaVenue was removed.']);
});

test('登记在册的故意移除被放行，未登记的同批移除仍拦截', () => {
  const removals = [{ kind: 'type', name: 'OtaVenue' }];
  const breaking = contractBreakingChanges(previous, current, removals);
  assert.deepEqual(breaking.map(change => change.description), ['Query.otaVenue was removed.']);
  const both = contractBreakingChanges(previous, current, [
    { kind: 'type', name: 'OtaVenue' },
    { kind: 'field', parent: 'Query', name: 'otaVenue' },
  ]);
  assert.deepEqual(both, []);
});

test('白名单只豁免移除，字段类型变更等其它破坏不受影响', () => {
  const changed = `type Query { otaVenue: String, catalog: ID! }
type OtaVenue { id: ID!, name: String! }`;
  const removals = [{ kind: 'field', parent: 'Query', name: 'otaVenue' }];
  const breaking = contractBreakingChanges(previous, changed, removals);
  assert.ok(breaking.some(change => change.description.includes('Query.otaVenue')));
  assert.ok(breaking.every(change => !change.description.endsWith('was removed.')));
});

test('无变化或仅新增不构成破坏', () => {
  assert.deepEqual(contractBreakingChanges(previous, previous, []), []);
  const extended = previous + '\ntype Extra { id: ID! }';
  assert.deepEqual(contractBreakingChanges(previous, extended, []), []);
});
