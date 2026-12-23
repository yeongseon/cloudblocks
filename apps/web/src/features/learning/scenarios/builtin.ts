import type {
  Connection,
  ContainerBlock,
  ResourceBlock,
  ResourceType as SchemaResourceType,
} from '@cloudblocks/schema';
import { endpointId, generateEndpointsForBlock, getDefaultCategory } from '@cloudblocks/schema';
import type { ArchitectureSnapshot, Scenario } from '../../../shared/types/learning';
import { registerScenario } from './registry';

// ─── Checkpoint builders ───────────────────────────────────
//
// A step's checkpoint is the state "Reset Step" restores: everything the earlier
// steps asked for, and nothing from this one. Every step after the first needs
// one, otherwise resetting drops the learner back to an empty canvas.

type LessonNode = ContainerBlock | ResourceBlock;

const VNET_HEIGHT = 0.3;
const SUBNET_HEIGHT = 0.2;

/** Subnet centers, left to right, inside the lesson network. */
const SUBNET_X = [-11, 0, 11] as const;

function vnet(prefix: string): ContainerBlock {
  return {
    id: `container-${prefix}-vnet`,
    name: 'VNet',
    kind: 'container',
    layer: 'region',
    resourceType: 'virtual_network',
    category: 'network',
    provider: 'azure',
    parentId: null,
    position: { x: 0, y: 0, z: 0 },
    frame: { width: 34, height: VNET_HEIGHT, depth: 18 },
    metadata: {},
  };
}

function subnet(prefix: string, slug: string, name: string, slot: 0 | 1 | 2): ContainerBlock {
  return {
    id: `container-${prefix}-${slug}`,
    name,
    kind: 'container',
    layer: 'subnet',
    resourceType: 'subnet',
    category: 'network',
    provider: 'azure',
    parentId: `container-${prefix}-vnet`,
    position: { x: SUBNET_X[slot], y: VNET_HEIGHT, z: -2 },
    frame: { width: 10, height: SUBNET_HEIGHT, depth: 8 },
    metadata: {},
  };
}

function block(
  id: string,
  name: string,
  resourceType: SchemaResourceType,
  subtype: string,
  parent: ContainerBlock,
  x: number,
  z: number,
): ResourceBlock {
  return {
    id: `block-${id}`,
    name,
    kind: 'resource',
    layer: 'resource',
    resourceType,
    category: getDefaultCategory(resourceType) ?? 'compute',
    subtype,
    provider: 'azure',
    parentId: parent.id,
    position: { x, y: parent.frame.height, z },
    metadata: {},
  };
}

function internet(prefix: string): ResourceBlock {
  return {
    id: `block-${prefix}-internet`,
    name: 'Internet',
    kind: 'resource',
    layer: 'resource',
    resourceType: 'internet',
    category: 'delivery',
    provider: 'azure',
    parentId: null,
    position: { x: -11, y: 0, z: -15 },
    metadata: {},
    roles: ['external'],
  };
}

function snapshot(
  name: string,
  nodes: LessonNode[] = [],
  links: Array<[source: ResourceBlock, target: ResourceBlock]> = [],
): ArchitectureSnapshot {
  // Number ports the way the editor does when a learner draws the same links.
  const connections: Connection[] = links.map(([source, target], index) => {
    const earlier = links.slice(0, index);
    return {
      id: `conn-${source.id}-${target.id}`,
      from: endpointId(source.id, 'output', 'data'),
      to: endpointId(target.id, 'input', 'data'),
      metadata: {
        type: 'dataflow',
        sourceId: source.id,
        targetId: target.id,
        sourcePort: earlier.filter(([from]) => from.id === source.id).length,
        targetPort: earlier.filter(([, to]) => to.id === target.id).length,
      },
    };
  });

  return {
    name,
    version: '1',
    nodes,
    connections,
    endpoints: nodes.flatMap((node) => generateEndpointsForBlock(node.id)),
    externalActors: [],
  };
}

const CONNECT_HINT =
  'Click Connect in the toolbar, then click the source block followed by the target block. Press Esc when you are done.';

const INTERNET_HINT =
  'Internet is in the External group at the top of the palette. It sits outside your VNet.';

const GATEWAY_SUBNET_HINT =
  'Azure requires an Application Gateway to have a subnet to itself, so keep every other resource off its Subnet.';

const FUNCTIONS_SUBNET_HINT =
  'Drawing Functions on a Subnet shows which part of the network they work with. In Azure, Functions run outside the VNet and reach it through VNet integration, a setting you turn on separately.';

const PLACEMENT_HINT =
  'Click an item in the palette to place it on the first Subnet that can take it, or drag it onto the Subnet you want.';

// ─── Three-Tier Web Application ────────────────────────────

const threeTierName = 'Three-Tier Learning Scenario';
const threeTier = (() => {
  const p = 'scn3tier';
  const net = vnet(p);
  const ingress = subnet(p, 'ingress', 'Ingress Subnet', 0);
  const app = subnet(p, 'app', 'App Subnet', 1);
  const data = subnet(p, 'data', 'Data Subnet', 2);
  const subnets = [ingress, app, data];
  const gateway = block(
    `${p}-gateway`,
    'Application Gateway',
    'application_gateway',
    'application-gateway',
    ingress,
    0,
    0,
  );
  const compute = block(`${p}-compute`, 'Virtual Machine', 'virtual_machine', 'vm', app, 0, 0);
  const database = block(
    `${p}-database`,
    'SQL Database',
    'sql_database',
    'sql-database',
    data,
    0,
    0,
  );
  const web = internet(p);
  const resources = [net, ...subnets, gateway, compute, database];

  return {
    networkOnly: snapshot(threeTierName, [net]),
    withSubnets: snapshot(threeTierName, [net, ...subnets]),
    withBlocks: snapshot(threeTierName, resources),
    connected: snapshot(
      threeTierName,
      [...resources, web],
      [
        [web, gateway],
        [gateway, compute],
        [compute, database],
      ],
    ),
  };
})();

const threeTierScenario: Scenario = {
  id: 'scenario-three-tier',
  name: 'Build a Three-Tier Web Application',
  description:
    'Learn cloud architecture basics by building a classic three-tier web application — a gateway that receives traffic, a server that runs your app, and a database that stores your data.',
  difficulty: 'beginner',
  category: 'web-application',
  tags: ['three-tier', 'beginner', 'gateway', 'compute', 'database'],
  estimatedMinutes: 10,
  paletteResources: ['network', 'subnet', 'app-gateway', 'vm', 'sql'],
  initialArchitecture: snapshot(threeTierName),
  steps: [
    {
      id: 'step-three-tier-create-network',
      order: 1,
      title: 'Create Your Network',
      instruction:
        'Click VNet in the palette to create your network — the private cloud space that keeps your resources isolated and secure.',
      hints: [
        'A Virtual Network (VNet) is the foundation of any cloud architecture. Think of it as a private, walled-off section of the cloud just for you.',
        'Look in the Network group of the palette on the left and click VNet once.',
      ],
      validationRules: [{ type: 'container-exists', containerLayer: 'region' }],
    },
    {
      id: 'step-three-tier-add-subnets',
      order: 2,
      title: 'Add Subnets',
      instruction:
        'Add three Subnets inside your network: one for the gateway, one for your app and one for your data. Subnets are smaller sections that group related resources together.',
      hints: [
        'Placing resources on separate Subnets improves security by keeping them isolated from each other.',
        'Click Subnet in the Network group of the palette three times.',
      ],
      validationRules: [{ type: 'min-container-count', containerLayer: 'subnet', count: 3 }],
      checkpoint: threeTier.networkOnly,
    },
    {
      id: 'step-three-tier-place-resources',
      order: 3,
      title: 'Place Your Resources',
      instruction:
        '1. Place an Application Gateway on the first Subnet — the entry point that receives internet traffic and routes it to your app.\n2. Place a Virtual Machine on the second Subnet — a cloud computer that runs your application code.\n3. Place a SQL Database on the third Subnet — a managed database that stores your application data.',
      hints: [
        PLACEMENT_HINT,
        GATEWAY_SUBNET_HINT,
        'Keeping the database on its own Subnet isolates it from direct internet access.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'delivery', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'compute', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'data', onContainerLayer: 'subnet' },
      ],
      checkpoint: threeTier.withSubnets,
    },
    {
      id: 'step-three-tier-connect-flow',
      order: 4,
      title: 'Connect the Data Flow',
      instruction:
        '1. Add Internet from the External group of the palette.\n2. Connect Internet to Application Gateway.\n3. Connect Application Gateway to Virtual Machine.\n4. Connect Virtual Machine to SQL Database.',
      hints: [
        CONNECT_HINT,
        INTERNET_HINT,
        'The arrows show the direction data travels: users send requests to the gateway, which forwards them to the Virtual Machine, which queries the database.',
      ],
      validationRules: [
        { type: 'connection-exists', sourceCategory: 'internet', targetCategory: 'delivery' },
        { type: 'connection-exists', sourceCategory: 'delivery', targetCategory: 'compute' },
        { type: 'connection-exists', sourceCategory: 'compute', targetCategory: 'data' },
      ],
      checkpoint: threeTier.withBlocks,
    },
    {
      id: 'step-three-tier-validate',
      order: 5,
      title: 'Validate Your Architecture',
      instruction:
        'Check that your architecture passes all validation rules. Click Validate in the toolbar to review any issues, then click Learn to come back here.',
      hints: [
        'A three-tier architecture separates presentation, logic, and data — validation confirms each tier is correctly isolated and connected.',
        GATEWAY_SUBNET_HINT,
        '🎉 Congratulations! You built a classic three-tier web architecture. Next, try the Serverless HTTP (Hypertext Transfer Protocol) API (Application Programming Interface) scenario to learn a serverless pattern!',
      ],
      validationRules: [{ type: 'architecture-valid' }],
      checkpoint: threeTier.connected,
    },
  ],
};

// ─── Serverless HTTP API ───────────────────────────────────

const serverlessName = 'Serverless API Learning Scenario';
const serverless = (() => {
  const p = 'scnsrv';
  const net = vnet(p);
  const api = subnet(p, 'api', 'API Subnet', 0);
  const functions = subnet(p, 'functions', 'Functions Subnet', 1);
  const data = subnet(p, 'data', 'Data Subnet', 2);
  const subnets = [api, functions, data];
  const gateway = block(
    `${p}-gateway`,
    'API Management',
    'api_management',
    'api-management',
    api,
    0,
    0,
  );
  const handler = block(
    `${p}-function`,
    'Functions',
    'function_compute',
    'functions',
    functions,
    0,
    0,
  );
  const database = block(`${p}-database`, 'Cosmos DB', 'cosmos_db', 'cosmos-db', data, 0, 0);
  const web = internet(p);
  const resources = [net, ...subnets, gateway, handler, database];

  return {
    withSubnets: snapshot(serverlessName, [net, ...subnets]),
    withBlocks: snapshot(serverlessName, resources),
    connected: snapshot(
      serverlessName,
      [...resources, web],
      [
        [web, gateway],
        [gateway, handler],
        [handler, database],
      ],
    ),
  };
})();

const serverlessApiScenario: Scenario = {
  id: 'scenario-serverless-api',
  name: 'Serverless HTTP API',
  description:
    'Build a serverless HTTP (Hypertext Transfer Protocol) API (Application Programming Interface) — an architecture where your code runs on-demand without managing servers. You will use functions, an API gateway, and a managed database.',
  difficulty: 'intermediate',
  category: 'serverless',
  tags: ['serverless', 'function', 'api', 'intermediate'],
  estimatedMinutes: 8,
  paletteResources: ['network', 'subnet', 'api-management', 'function', 'cosmos-db'],
  initialArchitecture: snapshot(serverlessName),
  steps: [
    {
      id: 'step-serverless-api-network-zones',
      order: 1,
      title: 'Set Up Network Zones',
      instruction:
        '1. Click VNet in the palette to create your private cloud network.\n2. Add three Subnets inside it: one for the API gateway, one for your functions and one for data services.',
      hints: [
        'Even in serverless architectures, you still need network boundaries to organize and secure your resources.',
        'Click Subnet in the Network group of the palette three times.',
      ],
      validationRules: [{ type: 'min-container-count', containerLayer: 'subnet', count: 3 }],
    },
    {
      id: 'step-serverless-api-deploy-components',
      order: 2,
      title: 'Deploy Serverless Components',
      instruction:
        '1. Place API Management on the first Subnet — this is the front door that receives web requests.\n2. Place Functions on the second Subnet — this is the serverless code that processes requests.\n3. Place Cosmos DB on the third Subnet — this is the database that stores your API data.',
      hints: [
        PLACEMENT_HINT,
        'API Management acts as the public entry point — it receives web requests and routes them to your Function.',
        FUNCTIONS_SUBNET_HINT,
      ],
      validationRules: [
        { type: 'block-exists', category: 'delivery', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'compute', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'data', onContainerLayer: 'subnet' },
      ],
      checkpoint: serverless.withSubnets,
    },
    {
      id: 'step-serverless-api-wire-flow',
      order: 3,
      title: 'Wire the API Flow',
      instruction:
        '1. Add Internet from the External group of the palette.\n2. Connect Internet to API Management.\n3. Connect API Management to Functions.\n4. Connect Functions to Cosmos DB.',
      hints: [
        CONNECT_HINT,
        INTERNET_HINT,
        'The flow shows how a request travels: a user sends an HTTP (Hypertext Transfer Protocol) request, API Management receives it and triggers a Function, which reads or writes data in Cosmos DB.',
      ],
      validationRules: [
        { type: 'connection-exists', sourceCategory: 'internet', targetCategory: 'delivery' },
        { type: 'connection-exists', sourceCategory: 'delivery', targetCategory: 'compute' },
        { type: 'connection-exists', sourceCategory: 'compute', targetCategory: 'data' },
      ],
      checkpoint: serverless.withBlocks,
    },
    {
      id: 'step-serverless-api-validate',
      order: 4,
      title: 'Validate Your Architecture',
      instruction:
        'Check that your serverless architecture passes all validation rules. Click Validate in the toolbar to review any issues, then click Learn to come back here.',
      hints: [
        'Validation ensures every block is correctly placed inside its container and every connection follows the allowed flow rules.',
        '🎉 Congratulations! You built a serverless API. Next, try the Event-Driven Data Pipeline scenario to learn asynchronous event processing!',
      ],
      validationRules: [{ type: 'architecture-valid' }],
      checkpoint: serverless.connected,
    },
  ],
};

// ─── Event-Driven Data Pipeline ────────────────────────────

const eventPipelineName = 'Event Pipeline Learning Scenario';
const eventPipeline = (() => {
  const p = 'scnevt';
  const net = vnet(p);
  const functions = subnet(p, 'functions', 'Functions Subnet', 0);
  const data = subnet(p, 'data', 'Data Subnet', 2);
  const events = block(`${p}-events`, 'Event Grid', 'event_grid', 'event-grid', net, -11, 5);
  const queue = block(`${p}-queue`, 'Service Bus', 'message_queue', 'service-bus', net, -5, 5);
  const handler = block(
    `${p}-handler`,
    'Functions (Event Handler)',
    'function_compute',
    'functions',
    functions,
    -2,
    0,
  );
  const batch = block(
    `${p}-batch`,
    'Functions (Batch Processor)',
    'function_compute',
    'functions',
    functions,
    2,
    0,
  );
  const storage = block(
    `${p}-storage`,
    'Storage Account',
    'blob_storage',
    'blob-storage',
    data,
    0,
    0,
  );
  const sources = [net, events, queue];
  const processing = [...sources, functions, handler, batch];
  const all = [...processing, data, storage];

  return {
    withSources: snapshot(eventPipelineName, sources),
    withFunctions: snapshot(eventPipelineName, processing),
    withStorage: snapshot(eventPipelineName, all),
    connected: snapshot(eventPipelineName, all, [
      [events, handler],
      [queue, batch],
      [batch, storage],
    ]),
  };
})();

const eventPipelineScenario: Scenario = {
  id: 'scenario-event-pipeline',
  name: 'Event-Driven Data Pipeline',
  description:
    'Design an event-driven pipeline — an architecture where events (like a file upload or a queued message) automatically trigger processing functions that transform data and store results.',
  difficulty: 'advanced',
  category: 'data-pipeline',
  tags: ['event-driven', 'pipeline', 'queue', 'advanced'],
  estimatedMinutes: 12,
  paletteResources: ['network', 'subnet', 'event-grid', 'queue', 'function', 'storage'],
  initialArchitecture: snapshot(eventPipelineName),
  steps: [
    {
      id: 'step-event-pipeline-add-sources',
      order: 1,
      title: 'Add Event Sources',
      instruction:
        '1. Click VNet in the palette to create your private cloud network.\n2. Place Event Grid on the VNet — it detects when something happens (like a file upload) and notifies other services.\n3. Place Service Bus on the VNet — a message queue that buffers work items for processing.',
      hints: [
        'Event Grid and Service Bus are both in the Messaging group of the palette.',
        'Messaging resources belong directly on the VNet, not inside a Subnet.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'messaging', onContainerLayer: 'region' },
        { type: 'min-block-count', category: 'messaging', count: 2 },
      ],
    },
    {
      id: 'step-event-pipeline-add-functions',
      order: 2,
      title: 'Add Processing Functions',
      instruction:
        '1. Add a Subnet inside your network for your functions.\n2. Place Functions on the Subnet for real-time event processing.\n3. Place a second Functions block on the same Subnet for batch processing (handling large volumes of data at once).',
      hints: [
        'Azure Functions are small pieces of code that run automatically when triggered, without managing servers.',
        'You need two functions: one handles incoming events and another processes batches of data.',
        FUNCTIONS_SUBNET_HINT,
        'Functions can also run on a schedule. That is a setting on the function itself, so it does not need its own block.',
      ],
      validationRules: [
        { type: 'min-container-count', containerLayer: 'subnet', count: 1 },
        { type: 'min-block-count', category: 'compute', count: 2 },
      ],
      checkpoint: eventPipeline.withSources,
    },
    {
      id: 'step-event-pipeline-add-storage',
      order: 3,
      title: 'Add Storage',
      instruction:
        '1. Add a second Subnet inside your network for pipeline output.\n2. Place a Storage Account on the second Subnet — cloud file storage for your pipeline output.',
      hints: [
        PLACEMENT_HINT,
        'The Storage Account holds the final output of your pipeline. A separate Subnet keeps it isolated from the functions.',
      ],
      validationRules: [
        { type: 'min-container-count', containerLayer: 'subnet', count: 2 },
        { type: 'block-exists', category: 'data', onContainerLayer: 'subnet' },
      ],
      checkpoint: eventPipeline.withFunctions,
    },
    {
      id: 'step-event-pipeline-connect',
      order: 4,
      title: 'Connect the Pipeline',
      instruction:
        '1. Connect Event Grid to the first Functions block (your event handler).\n2. Connect Service Bus to the second Functions block (your batch processor).\n3. Connect the second Functions block to the Storage Account.',
      hints: [
        CONNECT_HINT,
        'Events and queues trigger Functions to start processing data.',
        'Functions process data and write results to storage.',
      ],
      validationRules: [
        { type: 'connection-exists', sourceCategory: 'messaging', targetCategory: 'compute' },
        { type: 'connection-exists', sourceCategory: 'compute', targetCategory: 'data' },
      ],
      checkpoint: eventPipeline.withStorage,
    },
    {
      id: 'step-event-pipeline-final-validate',
      order: 5,
      title: 'Validate Your Architecture',
      instruction:
        'Check that your event-driven pipeline passes all validation rules. Click Validate in the toolbar to review any issues, then click Learn to come back here.',
      hints: [
        'An event-driven pipeline decouples producers from consumers — each event source triggers its own processing function.',
        '🎉 Congratulations! You built an event-driven data pipeline. Next, try the Full-Stack Web App with Event Processing scenario to learn a complete architecture!',
      ],
      validationRules: [
        { type: 'architecture-valid' },
        { type: 'min-block-count', category: 'compute', count: 2 },
        { type: 'min-container-count', containerLayer: 'region', count: 1 },
      ],
      checkpoint: eventPipeline.connected,
    },
  ],
};

// ─── Simple Compute Setup ──────────────────────────────────

const simpleComputeName = 'Simple Compute Learning Scenario';
const simpleCompute = (() => {
  const p = 'scnsimple';
  const net = vnet(p);
  const ingress = subnet(p, 'ingress', 'Ingress Subnet', 0);
  const app = subnet(p, 'app', 'App Subnet', 1);
  const gateway = block(
    `${p}-gateway`,
    'Application Gateway',
    'application_gateway',
    'application-gateway',
    ingress,
    0,
    0,
  );
  const compute = block(`${p}-compute`, 'App Service', 'app_service', 'app-service', app, 0, 0);

  return {
    networkOnly: snapshot(simpleComputeName, [net]),
    withSubnets: snapshot(simpleComputeName, [net, ingress, app]),
    withBlocks: snapshot(simpleComputeName, [net, ingress, app, gateway, compute]),
  };
})();

const simpleComputeScenario: Scenario = {
  id: 'scenario-simple-compute',
  name: 'Simple Compute Setup',
  description:
    'Build the simplest cloud web setup — one network, two Subnets, a gateway to receive traffic, and a managed app service to run your website.',
  difficulty: 'beginner',
  category: 'web-application',
  tags: ['simple', 'compute', 'app-service', 'beginner'],
  estimatedMinutes: 6,
  paletteResources: ['network', 'subnet', 'app-gateway', 'app-service'],
  initialArchitecture: snapshot(simpleComputeName),
  steps: [
    {
      id: 'step-simple-compute-create-network',
      order: 1,
      title: 'Create Your Network',
      instruction:
        'Click VNet in the palette to create your network — the private cloud space that isolates your resources from the public internet.',
      hints: [
        'A Virtual Network (VNet) is the first thing you create in any cloud architecture.',
        'Look in the Network group of the palette on the left and click VNet once.',
      ],
      validationRules: [{ type: 'container-exists', containerLayer: 'region' }],
    },
    {
      id: 'step-simple-compute-add-subnets',
      order: 2,
      title: 'Add Subnets',
      instruction:
        'Add two Subnets inside your network: one for the gateway and one for your app. A Subnet is a smaller section that groups related resources together.',
      hints: [GATEWAY_SUBNET_HINT, 'Click Subnet in the Network group of the palette twice.'],
      validationRules: [{ type: 'min-container-count', containerLayer: 'subnet', count: 2 }],
      checkpoint: simpleCompute.networkOnly,
    },
    {
      id: 'step-simple-compute-place-tier',
      order: 3,
      title: 'Place Gateway and Compute',
      instruction:
        '1. Place an Application Gateway on the first Subnet — the entry point that receives internet traffic.\n2. Place an App Service on the second Subnet — a managed platform that runs your web app without requiring you to manage the underlying server.',
      hints: [
        PLACEMENT_HINT,
        'The Application Gateway receives incoming requests from the internet and forwards them to your app.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'delivery', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'compute', onContainerLayer: 'subnet' },
      ],
      checkpoint: simpleCompute.withSubnets,
    },
    {
      id: 'step-simple-compute-connect-flow',
      order: 4,
      title: 'Connect the Traffic Flow',
      instruction:
        '1. Add Internet from the External group of the palette.\n2. Connect Internet to Application Gateway.\n3. Connect Application Gateway to App Service.',
      hints: [
        CONNECT_HINT,
        INTERNET_HINT,
        '🎉 Congratulations! You built the simplest cloud web setup. Next, try the Three-Tier Web Application scenario to learn how to add a database layer!',
      ],
      validationRules: [
        { type: 'connection-exists', sourceCategory: 'internet', targetCategory: 'delivery' },
        { type: 'connection-exists', sourceCategory: 'delivery', targetCategory: 'compute' },
      ],
      checkpoint: simpleCompute.withBlocks,
    },
  ],
};

// ─── Data Storage Backend ──────────────────────────────────

const dataStorageName = 'Data Storage Learning Scenario';
const dataStorage = (() => {
  const p = 'scndata';
  const net = vnet(p);
  const ingress = subnet(p, 'ingress', 'Ingress Subnet', 0);
  const app = subnet(p, 'app', 'App Subnet', 1);
  const data = subnet(p, 'data', 'Data Subnet', 2);
  const subnets = [ingress, app, data];
  const gateway = block(
    `${p}-gateway`,
    'Application Gateway',
    'application_gateway',
    'application-gateway',
    ingress,
    0,
    0,
  );
  const compute = block(`${p}-compute`, 'Virtual Machine', 'virtual_machine', 'vm', app, 0, 0);
  const database = block(
    `${p}-database`,
    'SQL Database',
    'sql_database',
    'sql-database',
    data,
    -2,
    0,
  );
  const storage = block(
    `${p}-storage`,
    'Storage Account',
    'blob_storage',
    'blob-storage',
    data,
    2,
    0,
  );
  const appTier = [net, ...subnets, gateway, compute];

  return {
    networkOnly: snapshot(dataStorageName, [net]),
    withSubnets: snapshot(dataStorageName, [net, ...subnets]),
    withAppTier: snapshot(dataStorageName, appTier),
    withData: snapshot(dataStorageName, [...appTier, database, storage]),
  };
})();

const dataStorageScenario: Scenario = {
  id: 'scenario-data-storage',
  name: 'Data Storage Backend',
  description:
    'Design a backend architecture with separate Subnets for your application and data services — learn how network isolation keeps databases secure.',
  difficulty: 'intermediate',
  category: 'data-pipeline',
  tags: ['data', 'storage', 'database', 'isolation', 'intermediate'],
  estimatedMinutes: 10,
  paletteResources: ['network', 'subnet', 'app-gateway', 'vm', 'sql', 'storage'],
  initialArchitecture: snapshot(dataStorageName),
  steps: [
    {
      id: 'step-data-storage-create-network',
      order: 1,
      title: 'Create the Network',
      instruction:
        'Click VNet in the palette to create the private cloud network where all your backend resources will live.',
      hints: [
        'A Virtual Network (VNet) is always the first step in any cloud architecture.',
        'Once the network is created, you can add Subnets and resources inside it.',
      ],
      validationRules: [{ type: 'container-exists', containerLayer: 'region' }],
    },
    {
      id: 'step-data-storage-add-subnets',
      order: 2,
      title: 'Add Gateway, Application and Data Subnets',
      instruction:
        '1. Add a Subnet for the gateway.\n2. Add a second Subnet for your application server.\n3. Add a third Subnet for data services (database + storage).',
      hints: [
        'Putting app and data resources on separate Subnets improves security — data services are isolated from direct external access.',
        GATEWAY_SUBNET_HINT,
      ],
      validationRules: [{ type: 'min-container-count', containerLayer: 'subnet', count: 3 }],
      checkpoint: dataStorage.networkOnly,
    },
    {
      id: 'step-data-storage-deploy-app-tier',
      order: 3,
      title: 'Deploy the Application Tier',
      instruction:
        '1. Place an Application Gateway on the first Subnet — the entry point that receives internet traffic.\n2. Place a Virtual Machine on the second Subnet — your cloud computer that runs the application.',
      hints: [
        PLACEMENT_HINT,
        'The Application Gateway receives external traffic and forwards it to your server.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'delivery', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'compute', onContainerLayer: 'subnet' },
      ],
      checkpoint: dataStorage.withSubnets,
    },
    {
      id: 'step-data-storage-add-data-services',
      order: 4,
      title: 'Add Data Services',
      instruction:
        '1. Place a SQL (Structured Query Language) Database on the third Subnet — structured data storage for your application.\n2. Place a Storage Account on the third Subnet — file storage for images, documents, and backups.',
      hints: [
        'Keeping data resources on a dedicated Subnet isolates them from the application tier. Drag them onto the third Subnet.',
        'You need at least two data blocks to complete this step.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'data', onContainerLayer: 'subnet' },
        { type: 'min-block-count', category: 'data', count: 2 },
      ],
      checkpoint: dataStorage.withAppTier,
    },
    {
      id: 'step-data-storage-wire-flow',
      order: 5,
      title: 'Wire the Data Flow',
      instruction:
        '1. Add Internet from the External group of the palette.\n2. Connect Internet to Application Gateway.\n3. Connect Application Gateway to Virtual Machine.\n4. Connect Virtual Machine to SQL Database.\n5. Connect Virtual Machine to the Storage Account.',
      hints: [
        CONNECT_HINT,
        INTERNET_HINT,
        '🎉 Congratulations! You built a data-tier architecture with proper network isolation. Next, try the Event-Driven Data Pipeline scenario to learn asynchronous processing!',
      ],
      validationRules: [
        { type: 'connection-exists', sourceCategory: 'internet', targetCategory: 'delivery' },
        { type: 'connection-exists', sourceCategory: 'delivery', targetCategory: 'compute' },
        { type: 'connection-exists', sourceCategory: 'compute', targetCategory: 'data' },
      ],
      checkpoint: dataStorage.withData,
    },
  ],
};

// ─── Full-Stack Web App with Event Processing ──────────────

const fullStackName = 'Full-Stack Event Processing Learning Scenario';
const fullStack = (() => {
  const p = 'scnfs';
  const net = vnet(p);
  const ingress = subnet(p, 'ingress', 'Ingress Subnet', 0);
  const app = subnet(p, 'app', 'App Subnet', 1);
  const data = subnet(p, 'data', 'Data Subnet', 2);
  const foundation = [net, ingress, app, data];
  const web = internet(p);
  const gateway = block(
    `${p}-gateway`,
    'Application Gateway',
    'application_gateway',
    'application-gateway',
    ingress,
    0,
    0,
  );
  const compute = block(`${p}-compute`, 'Virtual Machine', 'virtual_machine', 'vm', app, -3, -2);
  const database = block(
    `${p}-database`,
    'SQL Database',
    'sql_database',
    'sql-database',
    data,
    -2,
    0,
  );
  const storage = block(
    `${p}-storage`,
    'Storage Account',
    'blob_storage',
    'blob-storage',
    data,
    2,
    0,
  );
  const fn = (slug: string, name: string, x: number) =>
    block(`${p}-${slug}`, name, 'function_compute', 'functions', app, x, 2);
  const apiFunction = fn('fn-api', 'Functions (API)', -3);
  const worker = fn('fn-worker', 'Functions (Worker)', 0);
  const batch = fn('fn-batch', 'Functions (Batch)', 3);
  const queue = block(`${p}-queue`, 'Service Bus', 'message_queue', 'service-bus', net, -5, 5);
  const events = block(`${p}-events`, 'Event Grid', 'event_grid', 'event-grid', net, 5, 5);

  const webTier = [...foundation, web, gateway, compute];
  const webLinks: Array<[ResourceBlock, ResourceBlock]> = [
    [web, gateway],
    [gateway, compute],
  ];
  const dataTier = [...webTier, database, storage];
  const dataLinks: Array<[ResourceBlock, ResourceBlock]> = [
    ...webLinks,
    [compute, database],
    [compute, storage],
  ];

  return {
    foundation: snapshot(fullStackName, foundation),
    withWebTier: snapshot(fullStackName, webTier, webLinks),
    withData: snapshot(fullStackName, dataTier, dataLinks),
    withServerless: snapshot(
      fullStackName,
      [...dataTier, apiFunction, worker, batch, queue, events],
      [...dataLinks, [queue, worker], [events, batch]],
    ),
  };
})();

const fullStackScenario: Scenario = {
  id: 'scenario-full-stack',
  name: 'Full-Stack Web App with Event Processing',
  description:
    'Build the most complete architecture — a web application with a database, file storage, and an event-driven serverless layer that processes data automatically.',
  difficulty: 'advanced',
  category: 'serverless',
  tags: ['full-stack', 'serverless', 'event-driven', 'advanced'],
  estimatedMinutes: 15,
  paletteResources: [
    'network',
    'subnet',
    'app-gateway',
    'vm',
    'sql',
    'storage',
    'function',
    'queue',
    'event-grid',
  ],
  initialArchitecture: snapshot(fullStackName),
  steps: [
    {
      id: 'step-full-stack-foundation',
      order: 1,
      title: 'Build the Network Foundation',
      instruction:
        '1. Click VNet in the palette to create your private cloud network.\n2. Add three Subnets inside it: one for the gateway, one for your app and one for data services.',
      hints: [
        'Start with the Virtual Network (VNet), then click Subnet three times.',
        'Separating web and data resources onto different Subnets improves security and organization.',
      ],
      validationRules: [
        { type: 'container-exists', containerLayer: 'region' },
        { type: 'min-container-count', containerLayer: 'subnet', count: 3 },
      ],
    },
    {
      id: 'step-full-stack-web-tier',
      order: 2,
      title: 'Deploy the Web Tier',
      instruction:
        '1. Place an Application Gateway on the first Subnet — the entry point that receives internet traffic.\n2. Place a Virtual Machine (a cloud computer that runs your app) on the second Subnet.\n3. Add Internet from the External group of the palette.\n4. Connect Internet to Application Gateway.\n5. Connect Application Gateway to Virtual Machine.',
      hints: [
        CONNECT_HINT,
        GATEWAY_SUBNET_HINT,
        'Finish the web tier first before adding data or serverless components.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'delivery', onContainerLayer: 'subnet' },
        { type: 'block-exists', category: 'compute', onContainerLayer: 'subnet' },
        { type: 'connection-exists', sourceCategory: 'internet', targetCategory: 'delivery' },
        { type: 'connection-exists', sourceCategory: 'delivery', targetCategory: 'compute' },
      ],
      checkpoint: fullStack.foundation,
    },
    {
      id: 'step-full-stack-data-services',
      order: 3,
      title: 'Add Data Services',
      instruction:
        '1. Place a SQL Database (a managed database for structured data) on the third Subnet.\n2. Place a Storage Account (cloud file storage for images, documents, and backups) on the third Subnet.\n3. Connect Virtual Machine to SQL Database.\n4. Connect Virtual Machine to the Storage Account.',
      hints: [
        'Keeping data services on a separate Subnet isolates them from direct internet access. Drag them onto the third Subnet.',
        'You need at least one compute-to-data connection for validation to pass.',
      ],
      validationRules: [
        { type: 'block-exists', category: 'data', onContainerLayer: 'subnet' },
        { type: 'min-block-count', category: 'data', count: 2 },
        { type: 'connection-exists', sourceCategory: 'compute', targetCategory: 'data' },
      ],
      checkpoint: fullStack.withWebTier,
    },
    {
      id: 'step-full-stack-serverless-layer',
      order: 4,
      title: 'Build the Serverless Layer',
      instruction:
        'Add the serverless event processing layer:\n1. Place three Functions blocks on the second Subnet: one for your API, one for background work and one for batch processing.\n2. Place Service Bus (a message queue that buffers work items) on the VNet.\n3. Place Event Grid (event notifications) on the VNet.\n4. Connect Service Bus to the second Functions block.\n5. Connect Event Grid to the third Functions block.',
      hints: [
        'In this diagram, Functions go on a Subnet, and Service Bus and Event Grid go directly on the VNet.',
        FUNCTIONS_SUBNET_HINT,
        'Messaging resources trigger Functions to process data automatically.',
      ],
      validationRules: [
        { type: 'min-block-count', category: 'compute', count: 4 },
        { type: 'block-exists', category: 'messaging', onContainerLayer: 'region' },
        { type: 'min-block-count', category: 'messaging', count: 2 },
        { type: 'connection-exists', sourceCategory: 'messaging', targetCategory: 'compute' },
      ],
      checkpoint: fullStack.withData,
    },
    {
      id: 'step-full-stack-final-validation',
      order: 5,
      title: 'Validate Your Architecture',
      instruction:
        'Check that your complete architecture passes all validation rules. Click Validate in the toolbar to review any issues, then click Learn to come back here.',
      hints: [
        'A full-stack architecture combines web serving, data storage, and event processing — validation ensures all three layers are wired correctly.',
        GATEWAY_SUBNET_HINT,
        '🎉 Congratulations! You built a full-stack architecture with web, data, and serverless event processing. Next, try designing your own architecture from scratch in the editor!',
      ],
      validationRules: [
        { type: 'architecture-valid' },
        { type: 'min-block-count', category: 'compute', count: 4 },
        { type: 'min-container-count', containerLayer: 'subnet', count: 3 },
      ],
      checkpoint: fullStack.withServerless,
    },
  ],
};

export function registerBuiltinScenarios(): void {
  registerScenario(threeTierScenario);
  registerScenario(serverlessApiScenario);
  registerScenario(eventPipelineScenario);
  registerScenario(simpleComputeScenario);
  registerScenario(dataStorageScenario);
  registerScenario(fullStackScenario);
}
