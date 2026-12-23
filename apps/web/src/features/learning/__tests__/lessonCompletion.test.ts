import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Block } from '@cloudblocks/schema';
import { useArchitectureStore } from '../../../entities/store/architectureStore';
import { useUIStore } from '../../../entities/store/uiStore';
import { validateArchitecture } from '../../../entities/validation/engine';
import {
  buildTechTreeState,
  RESOURCE_DEFINITIONS,
  type ResourceType,
} from '../../../shared/hooks/useTechTree';
import type { ArchitectureSnapshot } from '../../../shared/types/learning';
import {
  abandonLearning,
  advanceToNextStep,
  resetCurrentStep,
  startLearningScenario,
} from '../scenario-engine';
import { evaluateRules } from '../step-validator';
import { registerBuiltinScenarios } from '../scenarios/builtin';
import { clearScenarioRegistry, listScenarios } from '../scenarios/registry';

/**
 * Lessons must be completable with what the editor offers, not just with
 * hand-built models. Blocks here go through the same store actions and the same
 * placement targeting as a palette click, and connections through
 * `addConnection`, so a rule nobody can satisfy fails this suite.
 */

type Action =
  { place: ResourceType } | { addInternet: true } | { connect: [source: string, target: string] };

const place = (id: ResourceType): Action => ({ place: id });
const internet: Action = { addInternet: true };
/** `resourceType` or `resourceType#n` for the nth block of that type. */
const connect = (source: string, target: string): Action => ({ connect: [source, target] });

const LESSONS: Record<string, Action[][]> = {
  'scenario-three-tier': [
    [place('network')],
    [place('subnet'), place('subnet'), place('subnet')],
    [place('app-gateway'), place('vm'), place('sql')],
    [
      internet,
      connect('internet', 'application_gateway'),
      connect('application_gateway', 'virtual_machine'),
      connect('virtual_machine', 'sql_database'),
    ],
    [],
  ],
  'scenario-serverless-api': [
    [place('network'), place('subnet'), place('subnet'), place('subnet')],
    [place('api-management'), place('function'), place('cosmos-db')],
    [
      internet,
      connect('internet', 'api_management'),
      connect('api_management', 'function_compute'),
      connect('function_compute', 'cosmos_db'),
    ],
    [],
  ],
  'scenario-event-pipeline': [
    [place('network'), place('event-grid'), place('queue')],
    [place('subnet'), place('function'), place('function')],
    [place('subnet'), place('storage')],
    [
      connect('event_grid', 'function_compute#1'),
      connect('message_queue', 'function_compute#2'),
      connect('function_compute#2', 'blob_storage'),
    ],
    [],
  ],
  'scenario-simple-compute': [
    [place('network')],
    [place('subnet'), place('subnet')],
    [place('app-gateway'), place('app-service')],
    [
      internet,
      connect('internet', 'application_gateway'),
      connect('application_gateway', 'app_service'),
    ],
  ],
  'scenario-data-storage': [
    [place('network')],
    [place('subnet'), place('subnet'), place('subnet')],
    [place('app-gateway'), place('vm')],
    [place('sql'), place('storage')],
    [
      internet,
      connect('internet', 'application_gateway'),
      connect('application_gateway', 'virtual_machine'),
      connect('virtual_machine', 'sql_database'),
      connect('virtual_machine', 'blob_storage'),
    ],
  ],
  'scenario-full-stack': [
    [place('network'), place('subnet'), place('subnet'), place('subnet')],
    [
      place('app-gateway'),
      place('vm'),
      internet,
      connect('internet', 'application_gateway'),
      connect('application_gateway', 'virtual_machine'),
    ],
    [
      place('sql'),
      place('storage'),
      connect('virtual_machine', 'sql_database'),
      connect('virtual_machine', 'blob_storage'),
    ],
    [
      place('function'),
      place('function'),
      place('function'),
      place('queue'),
      place('event-grid'),
      connect('message_queue', 'function_compute#2'),
      connect('event_grid', 'function_compute#3'),
    ],
    [],
  ],
};

const store = () => useArchitectureStore.getState();
const architecture = () => store().workspace.architecture;

function findBlockId(reference: string): string {
  const [resourceType, nth = '1'] = reference.split('#');
  const matches = architecture().nodes.filter((node) => node.resourceType === resourceType);
  const match = matches[Number(nth) - 1];
  if (!match) throw new Error(`No ${reference} on the canvas`);
  return match.id;
}

function perform(action: Action): void {
  if ('addInternet' in action) {
    store().addExternalBlock('internet');
    return;
  }

  if ('connect' in action) {
    const [source, target] = action.connect;
    expect(
      store().addConnection(findBlockId(source), findBlockId(target)),
      `${source} -> ${target} was refused`,
    ).not.toBeNull();
    return;
  }

  const definition = RESOURCE_DEFINITIONS[action.place];
  const techTree = buildTechTreeState(architecture());
  expect(techTree.isEnabled(action.place), `${action.place} is locked`).toBe(true);
  const parentId = techTree.getTargetPlateId(action.place);

  if (action.place === 'network' || action.place === 'subnet') {
    store().addNode({
      kind: 'container',
      resourceType: definition.schemaResourceType,
      name: definition.shortLabel,
      parentId,
      layer: action.place === 'network' ? 'region' : 'subnet',
    });
    return;
  }

  expect(parentId, `${action.place} has nowhere to go`).not.toBeNull();
  store().addNode({
    kind: 'resource',
    resourceType: definition.schemaResourceType,
    name: definition.shortLabel,
    parentId,
    provider: 'azure',
    subtype: definition.azureSubtype,
  });
}

function asModel(snapshot: ArchitectureSnapshot) {
  return { ...snapshot, id: 'arch-checkpoint', createdAt: '', updatedAt: '' };
}

describe('built-in lessons', () => {
  beforeEach(() => {
    registerBuiltinScenarios();
    store().resetWorkspace();
    useUIStore.setState({ activeProvider: 'azure' });
  });

  afterEach(() => {
    abandonLearning();
    clearScenarioRegistry();
  });

  it('covers every built-in lesson', () => {
    expect(Object.keys(LESSONS).sort()).toEqual(
      listScenarios()
        .map((scenario) => scenario.id)
        .sort(),
    );
  });

  it.each(Object.entries(LESSONS))('%s can be completed from the palette', (id, steps) => {
    startLearningScenario(id);
    expect(store().activeScenario?.steps).toHaveLength(steps.length);

    steps.forEach((actions, index) => {
      expect(store().progress?.currentStepIndex).toBe(index);
      actions.forEach(perform);
      expect(store().isCurrentStepComplete, `step ${index + 1} is stuck`).toBe(true);
      advanceToNextStep();
    });

    expect(store().progress?.completedAt).toBeDefined();
    expect(validateArchitecture(architecture()).errors).toEqual([]);
  });

  it.each(Object.entries(LESSONS))('%s can be completed after resetting any step', (id, steps) => {
    startLearningScenario(id);

    steps.forEach((actions, index) => {
      resetCurrentStep();
      actions.forEach(perform);
      expect(store().isCurrentStepComplete, `step ${index + 1} is stuck after reset`).toBe(true);
      advanceToNextStep();
    });

    expect(store().progress?.completedAt).toBeDefined();
  });

  it.each(Object.entries(LESSONS))('%s shows every resource it asks for', (id, steps) => {
    const scenario = listScenarios().find((candidate) => candidate.id === id);
    const placed = steps.flat().flatMap((action) => ('place' in action ? [action.place] : []));
    expect(new Set(scenario?.paletteResources)).toEqual(new Set(placed));
  });

  it('gives every step after the first a checkpoint that already satisfies the earlier steps', () => {
    for (const scenario of listScenarios()) {
      scenario.steps.slice(1).forEach((step, offset) => {
        const label = `${scenario.id} step ${offset + 2}`;
        expect(step.checkpoint, label).toBeDefined();
        const model = asModel(step.checkpoint!);

        expect(validateArchitecture(model).errors, label).toEqual([]);
        expect(validateArchitecture(model).warnings, label).toEqual([]);
        expect(model.endpoints.length, label).toBeGreaterThan(0);

        for (const earlier of scenario.steps.slice(0, offset + 1)) {
          expect(evaluateRules(earlier.validationRules, model).passed, label).toBe(true);
        }

        const isValidateOnly = step.validationRules.some(
          (rule) => rule.type === 'architecture-valid',
        );
        expect(evaluateRules(step.validationRules, model).passed, label).toBe(isValidateOnly);
      });
    }
  });

  it('keeps checkpoint blocks inside their parents', () => {
    for (const scenario of listScenarios()) {
      for (const step of scenario.steps) {
        const nodes: Block[] = step.checkpoint?.nodes ?? [];
        for (const node of nodes) {
          if (node.parentId === null) continue;
          expect(
            nodes.some((candidate) => candidate.id === node.parentId),
            node.id,
          ).toBe(true);
        }
      }
    }
  });
});
