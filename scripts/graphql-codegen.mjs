import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { buildSchema, Kind, parse, validate } from 'graphql';
import { contractBreakingChanges } from './graphql-contract.mjs';

const schemaText = await readFile('graphql/schema.graphql', 'utf8');
const schema = buildSchema(schemaText);
const baseline = process.env.GRAPHQL_BASE_SHA;
if (baseline && /^[a-f0-9]{40}$/.test(baseline) && !/^0+$/.test(baseline)) {
  const commit = spawnSync('git', ['cat-file', '-e', baseline]);
  if (commit.status !== 0) throw new Error('GraphQL baseline commit unavailable');
  const previous = spawnSync('git', ['show', baseline + ':graphql/schema.graphql'], { encoding: 'utf8' });
  if (previous.status === 0) {
    const removed = await readFile(new URL('../graphql/removed.json', import.meta.url), 'utf8')
      .then(text => JSON.parse(text).removals ?? []).catch(() => []);
    const breaking = contractBreakingChanges(previous.stdout, schemaText, removed);
    if (breaking.length) throw new Error(breaking.map(change => change.description).join('\n'));
  }
}
const operations = await readFile('graphql/operations/index.ts', 'utf8');
const documents = [...operations.matchAll(/export const [A-Z_]+ = `([\s\S]*?)`;/g)];
if (!documents.length) throw new Error('No named GraphQL operations');
for (const [, source] of documents) {
  const errors = validate(schema, parse(source));
  if (errors.length) throw new Error(errors.map(error => error.message).join('\n'));
}

const scalar = { ID: 'string', String: 'string', Boolean: 'boolean', Int: 'number', Float: 'number', DateTime: 'string' };
function typeOf(type) {
  if (type.kind === Kind.NON_NULL_TYPE) return nonNull(type.type);
  return `${nonNull(type)} | null`;
}
function nonNull(type) {
  if (type.kind === Kind.LIST_TYPE) return `Array<${typeOf(type.type)}>`;
  return scalar[type.name.value] ?? type.name.value;
}
const text = ['// Generated from graphql/schema.graphql by npm run graphql:generate.', ''];
for (const node of parse(schemaText).definitions) {
  const name = node.name?.value;
  if (node.kind === Kind.ENUM_TYPE_DEFINITION) {
    text.push(`export type ${name} = ${node.values.map(value => JSON.stringify(value.name.value)).join(' | ')};`, '');
  }
  if (node.kind === Kind.OBJECT_TYPE_DEFINITION || node.kind === Kind.INPUT_OBJECT_TYPE_DEFINITION) {
    if (name === 'Query' || name === 'Mutation') continue;
    text.push(`export type ${name} = {`);
    for (const field of node.fields) {
      const optional = node.kind === Kind.INPUT_OBJECT_TYPE_DEFINITION && field.type.kind !== Kind.NON_NULL_TYPE;
      text.push(`  ${field.name.value}${optional ? '?' : ''}: ${typeOf(field.type)};`);
    }
    text.push('};', '');
  }
}
const output = text.join('\n');
if (process.argv.includes('--check')) {
  if (await readFile('graphql/generated.ts', 'utf8') !== output) throw new Error('Run npm run graphql:generate');
} else {
  await writeFile('graphql/generated.ts', output);
}
