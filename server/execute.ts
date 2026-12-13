import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  buildSchema, execute, getOperationAST, GraphQLError, isScalarType, Kind, parse, validate,
  type ExecutionResult, type FragmentDefinitionNode, type SelectionSetNode,
} from 'graphql';
import { homeStyleCards, listingStyles, listingVenues } from './catalog';
import { otaVenue } from './ota';
import { otaConfiguration, otaOrderSummary } from './ota-configuration';
import { designDraft, saveDesignDraft, type DesignContext } from './design';

const schema = buildSchema(readFileSync(path.join(process.cwd(), 'graphql/schema.graphql'), 'utf8'));
const dateTime = schema.getType('DateTime');
if (isScalarType(dateTime)) dateTime.serialize = value => (value as Date).toISOString();

const rootValue = { homeStyleCards, listingStyles, listingVenues, designDraft, saveDesignDraft, otaVenue, otaOrderSummary, otaConfiguration: () => otaConfiguration() };

export async function executeGraphQL(
  source: string,
  variableValues?: Record<string, unknown>,
  operationName?: string,
  contextValue: DesignContext = {},
): Promise<ExecutionResult> {
  let document;
  try {
    document = parse(source, { maxTokens: 1000 });
  } catch (error) {
    return { errors: [error as GraphQLError] };
  }
  const errors = validate(schema, document, undefined, { maxErrors: 10 });
  if (errors.length) return { errors };
  const operation = getOperationAST(document, operationName);
  if (!operation) return { errors: [new GraphQLError('Select one operation')] };

  const fragments = new Map(document.definitions.filter(
    (definition): definition is FragmentDefinitionNode => definition.kind === Kind.FRAGMENT_DEFINITION,
  ).map(fragment => [fragment.name.value, fragment.selectionSet]));
  let budget = 160;
  function withinBudget(set: SelectionSetNode, depth: number): boolean {
    if (depth > 8) return false;
    return set.selections.every(selection => {
      if (--budget < 0) return false;
      if (selection.kind === Kind.FRAGMENT_SPREAD) return withinBudget(fragments.get(selection.name.value)!, depth + 1);
      return !selection.selectionSet || withinBudget(selection.selectionSet, depth + 1);
    });
  }
  if (!withinBudget(operation.selectionSet, 0)) {
    return { errors: [new GraphQLError('Query is too complex', { extensions: { code: 'BAD_USER_INPUT' } })] };
  }
  const result = await execute({ schema, document, rootValue, operationName, variableValues, contextValue });
  if (result.errors) {
    return {
      ...result,
      errors: result.errors.map(error => {
        if (!error.originalError || error.extensions.code) return error;
        console.error('GraphQL resolver failed', error.originalError.name);
        return new GraphQLError('Service temporarily unavailable', {
          path: error.path, extensions: { code: 'SERVICE_UNAVAILABLE' },
        });
      }),
    };
  }
  return result;
}

export async function readOperation<T>(source: string, variables?: Record<string, unknown>): Promise<T> {
  const result = await executeGraphQL(source, variables);
  if (!result.data || result.errors?.length) throw new Error('Catalog temporarily unavailable');
  // GraphQL response objects use null prototypes. Normalize them before passing to React.
  return JSON.parse(JSON.stringify(result.data)) as T;
}
