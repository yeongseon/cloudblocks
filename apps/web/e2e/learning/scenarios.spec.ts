import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * E2E: guided lessons, completed the way a learner would.
 *
 * Every action goes through visible UI (palette, toolbar, canvas), so a lesson
 * that hides its own panel, asks for a block the palette does not offer, or needs
 * a connection nobody can draw fails here. Runs in CI as "Web E2E".
 */

type Step = (lesson: Lesson) => Promise<void>;

class Lesson {
  constructor(private readonly page: Page) {}

  get panel(): Locator {
    return this.page.locator('.learning-panel-container');
  }

  private paletteItem(type: string): Locator {
    return this.page.locator(`[data-resource-type="${type}"]`);
  }

  private block(name: RegExp, nth = 0): Locator {
    return this.page.getByRole('button', { name }).nth(nth);
  }

  async add(type: string): Promise<void> {
    await this.paletteItem(type).click();
  }

  /** Drag a palette item onto the nth Subnet, as the lesson hints suggest. */
  async dragToSubnet(type: string, subnet: number): Promise<void> {
    const nodes = this.page.getByRole('button', { name: /^Node: / });
    const before = await nodes.count();
    const target = this.page.getByRole('button', { name: 'Container: Subnet' }).nth(subnet - 1);
    const item = this.paletteItem(type);
    await item.scrollIntoViewIfNeeded();

    const from = await item.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error(`Cannot drag ${type}`);

    await this.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
    await this.page.mouse.up();
    await expect(nodes).toHaveCount(before + 1);
  }

  async addInternet(): Promise<void> {
    await this.page.getByTitle('Add Internet').click();
  }

  /**
   * Blocks in a row overlap in the isometric view, so aim at the upper left of
   * the block, the part a neighbor never covers.
   */
  private async clickBlock(block: Locator): Promise<void> {
    const box = await block.boundingBox();
    if (!box) throw new Error('Block is not on the canvas');
    await block.click({ position: { x: box.width * 0.3, y: box.height * 0.35 } });
  }

  async connect(...links: Array<[source: Locator, target: Locator]>): Promise<void> {
    const connections = this.page.getByRole('button', { name: /^Connection from / });
    const toggle = this.page.getByRole('button', { name: 'Connect', exact: true });

    await toggle.click();
    for (const [source, target] of links) {
      const before = await connections.count();
      await this.clickBlock(source);
      await this.clickBlock(target);
      await expect(connections).toHaveCount(before + 1);
    }
    await this.page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  }

  internet = () => this.block(/^Node: Internet/);
  gateway = () => this.block(/^Node: Application Gateway/);
  apim = () => this.block(/^Node: API Management/);
  vm = () => this.block(/^Node: Virtual Machine/);
  appService = () => this.block(/^Node: App Service/);
  fn = (nth = 1) => this.block(/^Node: Functions/, nth - 1);
  sql = () => this.block(/^Node: SQL Database/);
  cosmos = () => this.block(/^Node: Cosmos DB/);
  storage = () => this.block(/^Node: Storage/);
  queue = () => this.block(/^Node: Service Bus/);
  events = () => this.block(/^Node: Event Grid/);
}

const nothingToDo: Step = async () => {};

const LESSONS: Array<{ name: string; difficulty: string; steps: Array<[string, Step]> }> = [
  {
    name: 'Build a Three-Tier Web Application',
    difficulty: 'beginner',
    steps: [
      ['Create Your Network', (l) => l.add('network')],
      [
        'Add Subnets',
        async (l) => {
          await l.add('subnet');
          await l.add('subnet');
          await l.add('subnet');
        },
      ],
      [
        'Place Your Resources',
        async (l) => {
          await l.dragToSubnet('app-gateway', 1);
          await l.dragToSubnet('vm', 2);
          await l.dragToSubnet('sql', 3);
        },
      ],
      [
        'Connect the Data Flow',
        async (l) => {
          await l.addInternet();
          await l.connect([l.internet(), l.gateway()], [l.gateway(), l.vm()], [l.vm(), l.sql()]);
        },
      ],
      ['Validate Your Architecture', nothingToDo],
    ],
  },
  {
    name: 'Serverless HTTP API',
    difficulty: 'intermediate',
    steps: [
      [
        'Set Up Network Zones',
        async (l) => {
          await l.add('network');
          await l.add('subnet');
          await l.add('subnet');
          await l.add('subnet');
        },
      ],
      [
        'Deploy Serverless Components',
        async (l) => {
          await l.dragToSubnet('api-management', 1);
          await l.dragToSubnet('function', 2);
          await l.dragToSubnet('cosmos-db', 3);
        },
      ],
      [
        'Wire the API Flow',
        async (l) => {
          await l.addInternet();
          await l.connect([l.internet(), l.apim()], [l.apim(), l.fn()], [l.fn(), l.cosmos()]);
        },
      ],
      ['Validate Your Architecture', nothingToDo],
    ],
  },
  {
    name: 'Event-Driven Data Pipeline',
    difficulty: 'advanced',
    steps: [
      [
        'Add Event Sources',
        async (l) => {
          await l.add('network');
          await l.add('event-grid');
          await l.add('queue');
        },
      ],
      [
        'Add Processing Functions',
        async (l) => {
          await l.add('subnet');
          await l.add('function');
          await l.add('function');
        },
      ],
      [
        'Add Storage',
        async (l) => {
          await l.add('subnet');
          await l.dragToSubnet('storage', 2);
        },
      ],
      [
        'Connect the Pipeline',
        (l) => l.connect([l.events(), l.fn(1)], [l.queue(), l.fn(2)], [l.fn(2), l.storage()]),
      ],
      ['Validate Your Architecture', nothingToDo],
    ],
  },
  {
    name: 'Simple Compute Setup',
    difficulty: 'beginner',
    steps: [
      ['Create Your Network', (l) => l.add('network')],
      [
        'Add Subnets',
        async (l) => {
          await l.add('subnet');
          await l.add('subnet');
        },
      ],
      [
        // Clicks only: the palette has to find a free Subnet for each resource.
        'Place Gateway and Compute',
        async (l) => {
          await l.add('app-gateway');
          await l.add('app-service');
        },
      ],
      [
        'Connect the Traffic Flow',
        async (l) => {
          await l.addInternet();
          await l.connect([l.internet(), l.gateway()], [l.gateway(), l.appService()]);
        },
      ],
    ],
  },
  {
    name: 'Data Storage Backend',
    difficulty: 'intermediate',
    steps: [
      ['Create the Network', (l) => l.add('network')],
      [
        'Add Gateway, Application and Data Subnets',
        async (l) => {
          await l.add('subnet');
          await l.add('subnet');
          await l.add('subnet');
        },
      ],
      [
        'Deploy the Application Tier',
        async (l) => {
          await l.dragToSubnet('app-gateway', 1);
          await l.dragToSubnet('vm', 2);
        },
      ],
      [
        'Add Data Services',
        async (l) => {
          await l.dragToSubnet('sql', 3);
          await l.dragToSubnet('storage', 3);
        },
      ],
      [
        'Wire the Data Flow',
        async (l) => {
          await l.addInternet();
          await l.connect(
            [l.internet(), l.gateway()],
            [l.gateway(), l.vm()],
            [l.vm(), l.sql()],
            [l.vm(), l.storage()],
          );
        },
      ],
    ],
  },
  {
    name: 'Full-Stack Web App with Event Processing',
    difficulty: 'advanced',
    steps: [
      [
        'Build the Network Foundation',
        async (l) => {
          await l.add('network');
          await l.add('subnet');
          await l.add('subnet');
          await l.add('subnet');
        },
      ],
      [
        'Deploy the Web Tier',
        async (l) => {
          await l.dragToSubnet('app-gateway', 1);
          await l.dragToSubnet('vm', 2);
          await l.addInternet();
          await l.connect([l.internet(), l.gateway()], [l.gateway(), l.vm()]);
        },
      ],
      [
        'Add Data Services',
        async (l) => {
          await l.dragToSubnet('sql', 3);
          await l.dragToSubnet('storage', 3);
          await l.connect([l.vm(), l.sql()], [l.vm(), l.storage()]);
        },
      ],
      [
        'Build the Serverless Layer',
        async (l) => {
          await l.dragToSubnet('function', 2);
          await l.dragToSubnet('function', 2);
          await l.dragToSubnet('function', 2);
          await l.add('queue');
          await l.add('event-grid');
          await l.connect([l.queue(), l.fn(2)], [l.events(), l.fn(3)]);
        },
      ],
      ['Validate Your Architecture', nothingToDo],
    ],
  },
];

async function openScenarioGallery(page: Page): Promise<void> {
  // Fonts come from a third-party host; the lessons must not depend on it.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Get Started' }).first().click();
  await expect(page.locator('.builder-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: 'Browse guided scenarios' }).click();
  await expect(page.locator('.scenario-gallery')).toBeVisible();
}

async function startLesson(page: Page, name: string): Promise<Lesson> {
  await openScenarioGallery(page);
  await page
    .locator('.scenario-gallery-card', { hasText: name })
    .getByRole('button', { name: 'Start' })
    .click();

  const lesson = new Lesson(page);
  await expect(lesson.panel).toBeVisible();
  return lesson;
}

test.describe('Guided lessons', () => {
  test('gallery lists every lesson with its difficulty', async ({ page }) => {
    await openScenarioGallery(page);

    await expect(page.locator('.scenario-gallery-card')).toHaveCount(LESSONS.length);
    for (const { name, difficulty } of LESSONS) {
      await expect(
        page
          .locator('.scenario-gallery-card', { hasText: name })
          .locator('.scenario-gallery-badge'),
      ).toHaveText(difficulty);
    }
  });

  for (const { name, steps } of LESSONS) {
    test(`"${name}" can be completed`, async ({ page }, testInfo) => {
      const lesson = await startLesson(page, name);

      for (const [title, perform] of steps) {
        await expect(lesson.panel.locator('.learning-panel-card-title')).toHaveText(title);
        await perform(lesson);
        await expect(lesson.panel.locator('.validation-icon.fail')).toHaveCount(0);
        await page.screenshot({ path: testInfo.outputPath(`${title}.png`) });
        await lesson.panel.getByRole('button', { name: 'Next Step' }).click();
      }

      await expect(lesson.panel).toContainText('Congratulations!');
    });
  }

  test('selecting a block keeps the lesson on screen', async ({ page }) => {
    const lesson = await startLesson(page, 'Simple Compute Setup');
    await lesson.add('network');
    await page.getByRole('button', { name: 'Container: VNet' }).click();
    await expect(lesson.panel).toBeVisible();
  });
});
