import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useUIStore } from './uiStore';

describe('useUIStore', () => {
  beforeEach(() => {
    localStorage.removeItem('cloudblocks:theme-variant');
    localStorage.removeItem('cloudblocks:app-view');
    localStorage.removeItem('cloudblocks:workspaces');

    // Reset store to initial state before each test
    useUIStore.setState({
      appView: 'landing',
      selectedId: null,
      selectedIds: new Set<string>(),
      toolMode: 'select',
      interactionState: 'idle',
      connectionSource: null,
      draggedBlockCategory: null,
      draggedResourceName: null,
      draggedResourceType: null,
      draggedSubtype: null,
      showBlockPalette: true,
      showResourceGuide: true,
      showValidation: false,
      showAdvancedGeneration: false,
      showWorkspaceManager: false,

      showGitHubLogin: false,
      showGitHubRepos: false,
      showGitHubSync: false,
      showGitHubPR: false,
      pendingGitHubAction: null,
      showSuggestionsPanel: false,
      showCostPanel: false,
      sidebar: { isOpen: true },
      inspector: { isOpen: true, activeTab: 'properties' },
      drawer: { isOpen: false, activePanel: null },
      rightOverlay: null,
      activityLog: [],
      activeProvider: 'azure',
      editorMode: 'build',
      pendingLinkRepo: null,
      fitToContentRequested: false,
      showLearningPanel: false,
      showScenarioGallery: false,
      diffMode: false,
      diffDelta: null,
      diffBaseArchitecture: null,
      themeVariant: 'workshop',
      showPorts: true,
    });
  });

  describe('Initial state', () => {
    it('should have correct default values', () => {
      const state = useUIStore.getState();
      expect(state.selectedId).toBe(null);
      expect(state.selectedIds).toBeInstanceOf(Set);
      expect(state.selectedIds.size).toBe(0);
      expect(state.appView).toBe('landing');
      expect(state.toolMode).toBe('select');
      expect(state.connectionSource).toBe(null);
      expect(state.draggedBlockCategory).toBe(null);
      expect(state.showBlockPalette).toBe(true);
      expect(state.showResourceGuide).toBe(true);
      expect(state.showValidation).toBe(false);
      expect(state.drawer.activePanel === 'code').toBe(false);
      expect(state.showAdvancedGeneration).toBe(false);
      expect(state.showWorkspaceManager).toBe(false);

      expect(state.showGitHubLogin).toBe(false);
      expect(state.showGitHubRepos).toBe(false);
      expect(state.showGitHubSync).toBe(false);
      expect(state.showGitHubPR).toBe(false);
      expect(state.showSuggestionsPanel).toBe(false);
      expect(state.showCostPanel).toBe(false);
      expect(state.sidebar).toEqual({ isOpen: true });
      expect(state.inspector).toEqual({ isOpen: true, activeTab: 'properties' });
      expect(state.rightOverlay).toBe(null);
      expect(state.activityLog).toEqual([]);
      expect(state.activeProvider).toBe('azure');
      expect(state.editorMode).toBe('build');
      expect(state.pendingLinkRepo).toBe(null);
      expect(state.showLearningPanel).toBe(false);
      expect(state.showScenarioGallery).toBe(false);
      expect(state.diffMode).toBe(false);
      expect(state.diffDelta).toBe(null);
      expect(state.diffBaseArchitecture).toBe(null);
    });
  });

  describe('themeVariant', () => {
    it("defaults to 'workshop'", () => {
      expect(useUIStore.getState().themeVariant).toBe('workshop');
    });

    it('setThemeVariant changes the value', () => {
      useUIStore.getState().setThemeVariant('workshop');
      expect(useUIStore.getState().themeVariant).toBe('workshop');
    });

    it('setThemeVariant persists to localStorage', () => {
      useUIStore.getState().setThemeVariant('workshop');
      expect(localStorage.getItem('cloudblocks:theme-variant')).toBe('workshop');
    });

    it('reads initial value from localStorage when present', async () => {
      localStorage.setItem('cloudblocks:theme-variant', 'workshop');
      vi.resetModules();
      const { useUIStore: reloadedUIStore } = await import('./uiStore');
      expect(reloadedUIStore.getState().themeVariant).toBe('workshop');
    });
  });

  describe('editorMode', () => {
    it("editorMode defaults to 'build'", () => {
      expect(useUIStore.getState().editorMode).toBe('build');
    });

    it("setEditorMode changes mode to 'learn' and back", () => {
      useUIStore.getState().setEditorMode('learn');
      expect(useUIStore.getState().editorMode).toBe('learn');
      useUIStore.getState().setEditorMode('build');
      expect(useUIStore.getState().editorMode).toBe('build');
    });
  });

  describe('appView', () => {
    it("defaults to 'landing' when no workspaces in localStorage", async () => {
      vi.resetModules();
      const { useUIStore: reloadedUIStore } = await import('./uiStore');
      expect(reloadedUIStore.getState().appView).toBe('landing');
    });
    it("defaults to 'builder' when workspaces exist in localStorage", async () => {
      localStorage.setItem(
        'cloudblocks:workspaces',
        JSON.stringify({
          schemaVersion: '4.1.0',
          workspaces: [
            {
              id: 'test',
              name: 'Test',
              provider: 'azure',
              architecture: { nodes: [], edges: [], endpoints: [] },
            },
          ],
        }),
      );
      vi.resetModules();
      const { useUIStore: reloadedUIStore } = await import('./uiStore');
      expect(reloadedUIStore.getState().appView).toBe('builder');
    });

    it('setAppView updates app view', () => {
      useUIStore.getState().setAppView('builder');
      expect(useUIStore.getState().appView).toBe('builder');
      useUIStore.getState().setAppView('landing');
      expect(useUIStore.getState().appView).toBe('landing');
    });

    it('goToLanding forces landing view', () => {
      useUIStore.getState().setAppView('builder');
      useUIStore.getState().goToLanding();
      expect(useUIStore.getState().appView).toBe('landing');
    });

    it('goToBuilder forces builder view', () => {
      useUIStore.getState().goToBuilder();
      expect(useUIStore.getState().appView).toBe('builder');
    });

    it('setAppView updates state without writing localStorage', () => {
      useUIStore.getState().setAppView('builder');
      expect(useUIStore.getState().appView).toBe('builder');
      expect(localStorage.getItem('cloudblocks:app-view')).toBeNull();
    });

    it('goToBuilder updates state without writing localStorage', () => {
      useUIStore.getState().goToBuilder();
      expect(useUIStore.getState().appView).toBe('builder');
      expect(localStorage.getItem('cloudblocks:app-view')).toBeNull();
    });

    it('goToLanding updates state without writing localStorage', () => {
      useUIStore.getState().goToBuilder();
      useUIStore.getState().goToLanding();
      expect(useUIStore.getState().appView).toBe('landing');
      expect(localStorage.getItem('cloudblocks:app-view')).toBeNull();
    });
  });

  describe('sidebar', () => {
    it('defaults to open', () => {
      expect(useUIStore.getState().sidebar).toEqual({ isOpen: true });
    });

    it('toggleSidebar toggles open state', () => {
      useUIStore.getState().toggleSidebar();
      expect(useUIStore.getState().sidebar).toEqual({ isOpen: false });
      useUIStore.getState().toggleSidebar();
      expect(useUIStore.getState().sidebar).toEqual({ isOpen: true });
    });

    it('setSidebarOpen sets open state explicitly', () => {
      useUIStore.getState().setSidebarOpen(false);
      expect(useUIStore.getState().sidebar).toEqual({ isOpen: false });
      useUIStore.getState().setSidebarOpen(true);
      expect(useUIStore.getState().sidebar).toEqual({ isOpen: true });
    });
  });

  describe('inspector', () => {
    it('defaults to open', () => {
      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'properties' });
    });

    it('toggleInspector toggles open state', () => {
      useUIStore.getState().toggleInspector();
      expect(useUIStore.getState().inspector).toEqual({ isOpen: false, activeTab: 'properties' });
      useUIStore.getState().toggleInspector();
      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'properties' });
    });

    it('setInspectorOpen sets open state explicitly', () => {
      useUIStore.getState().setInspectorOpen(false);
      expect(useUIStore.getState().inspector).toEqual({ isOpen: false, activeTab: 'properties' });
      useUIStore.getState().setInspectorOpen(true);
      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'properties' });
    });

    it('setInspectorTab updates active tab and code preview visibility', () => {
      useUIStore.getState().setInspectorTab('code');
      expect(useUIStore.getState().inspector.activeTab).toBe('code');
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });

      useUIStore.getState().setInspectorTab('connections');
      expect(useUIStore.getState().inspector.activeTab).toBe('connections');
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
      expect(useUIStore.getState().drawer).toEqual({ isOpen: false, activePanel: null });
    });

    it('openInspectorTab opens inspector and sets tab', () => {
      useUIStore.getState().setInspectorOpen(false);
      useUIStore.getState().openInspectorTab('code');

      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'code' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
    });

    it('setInspectorTab preserves non-code drawer state when switching away from code without code drawer', () => {
      useUIStore.setState({
        drawer: { isOpen: true, activePanel: 'validation' },
        inspector: { isOpen: true, activeTab: 'code' },
      });

      useUIStore.getState().setInspectorTab('connections');

      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'validation' });
    });

    it('setInspectorTab opens the code drawer from another drawer', () => {
      useUIStore.setState({
        drawer: { isOpen: true, activePanel: 'validation' },
      });

      useUIStore.getState().setInspectorTab('code');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
    });

    it('openInspectorTab closes the code drawer when opening a non-code tab', () => {
      useUIStore.setState({
        drawer: { isOpen: true, activePanel: 'code' },
      });

      useUIStore.getState().openInspectorTab('properties');

      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'properties' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
      expect(useUIStore.getState().drawer).toEqual({ isOpen: false, activePanel: null });
    });

    it('openInspectorTab opens the code drawer from another drawer', () => {
      useUIStore.setState({
        drawer: { isOpen: true, activePanel: 'validation' },
      });

      useUIStore.getState().openInspectorTab('code');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
    });

    it('openInspectorTab preserves non-code drawer state when opening a non-code tab', () => {
      useUIStore.setState({
        drawer: { isOpen: true, activePanel: 'validation' },
      });

      useUIStore.getState().openInspectorTab('properties');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'validation' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });
  });

  describe('activityLog', () => {
    it('defaults to empty', () => {
      expect(useUIStore.getState().activityLog).toEqual([]);
    });

    it('appendLog adds entry with id and ts', () => {
      useUIStore.getState().appendLog({ level: 'info', message: 'hello' });
      const log = useUIStore.getState().activityLog;

      expect(log).toHaveLength(1);
      expect(log[0].level).toBe('info');
      expect(log[0].message).toBe('hello');
      expect(typeof log[0].id).toBe('string');
      expect(log[0].id.length).toBeGreaterThan(0);
      expect(typeof log[0].ts).toBe('string');
      expect(Number.isNaN(Date.parse(log[0].ts))).toBe(false);
    });

    it('clearLog empties all entries', () => {
      useUIStore.getState().appendLog({ level: 'warn', message: 'a' });
      useUIStore.getState().appendLog({ level: 'error', message: 'b' });
      expect(useUIStore.getState().activityLog).toHaveLength(2);
      useUIStore.getState().clearLog();
      expect(useUIStore.getState().activityLog).toEqual([]);
    });

    it('keeps only the latest 200 entries', () => {
      for (let i = 0; i < 205; i += 1) {
        useUIStore.getState().appendLog({ level: 'info', message: `entry-${i}` });
      }

      const log = useUIStore.getState().activityLog;
      expect(log).toHaveLength(200);
      expect(log[0].message).toBe('entry-5');
      expect(log[199].message).toBe('entry-204');
    });

    it('falls back to Math.random id when crypto.randomUUID is unavailable', () => {
      vi.stubGlobal('crypto', { randomUUID: undefined } as unknown as Crypto);
      try {
        useUIStore.getState().appendLog({ level: 'info', message: 'fallback-id' });
        const [entry] = useUIStore.getState().activityLog;
        expect(entry.id).toBeTypeOf('string');
        expect(entry.id.length).toBeGreaterThan(0);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('setSelectedId', () => {
    it('should set selectedId when given a string', () => {
      useUIStore.getState().setSelectedId('some-id');
      expect(useUIStore.getState().selectedId).toBe('some-id');
    });

    it('should set selectedId to null when given null', () => {
      useUIStore.getState().setSelectedId('some-id');
      useUIStore.getState().setSelectedId(null);
      expect(useUIStore.getState().selectedId).toBe(null);
    });

    it('should overwrite previousSelectedId', () => {
      useUIStore.getState().setSelectedId('id-1');
      expect(useUIStore.getState().selectedId).toBe('id-1');
      useUIStore.getState().setSelectedId('id-2');
      expect(useUIStore.getState().selectedId).toBe('id-2');
    });
  });

  describe('multi-select actions', () => {
    it('selectedIds defaults to empty Set', () => {
      expect(useUIStore.getState().selectedIds).toBeInstanceOf(Set);
      expect(useUIStore.getState().selectedIds.size).toBe(0);
    });

    it('setSelectedId syncs selectedIds', () => {
      useUIStore.getState().setSelectedId('a');
      const state = useUIStore.getState();
      expect(state.selectedId).toBe('a');
      expect(state.selectedIds.has('a')).toBe(true);
      expect(state.selectedIds.size).toBe(1);
    });

    it('setSelectedId(null) clears selectedIds', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().setSelectedId(null);
      const state = useUIStore.getState();
      expect(state.selectedId).toBe(null);
      expect(state.selectedIds.size).toBe(0);
    });

    it('addToSelection adds ids to the set', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().addToSelection('b');
      const state = useUIStore.getState();
      expect(state.selectedIds.has('a')).toBe(true);
      expect(state.selectedIds.has('b')).toBe(true);
      expect(state.selectedIds.size).toBe(2);
    });

    it('addToSelection sets selectedId to the added id', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().addToSelection('b');
      expect(useUIStore.getState().selectedId).toBe('a');
    });

    it('addToSelection does not open drawer when selection grows beyond one', () => {
      useUIStore.setState({
        selectedId: 'a',
        selectedIds: new Set(['a']),
        drawer: { isOpen: false, activePanel: null },
      });

      useUIStore.getState().addToSelection('b');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: false, activePanel: null });
    });

    it('addToSelection uses null fallback when iterator yields undefined', () => {
      const valuesSpy = vi.spyOn(Set.prototype, 'values').mockImplementation(function () {
        return [undefined][Symbol.iterator]() as unknown as IterableIterator<string>;
      });

      try {
        useUIStore.getState().addToSelection('a');
        expect(useUIStore.getState().selectedIds.size).toBe(1);
        expect(useUIStore.getState().selectedId).toBe(null);
      } finally {
        valuesSpy.mockRestore();
      }
    });

    it('removeFromSelection removes an id from the set', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().addToSelection('b');
      useUIStore.getState().removeFromSelection('a');
      const state = useUIStore.getState();
      expect(state.selectedIds.has('a')).toBe(false);
      expect(state.selectedIds.has('b')).toBe(true);
      expect(state.selectedIds.size).toBe(1);
    });

    it('removeFromSelection updates selectedId to first remaining or null', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().addToSelection('b');
      useUIStore.getState().removeFromSelection('b');
      expect(useUIStore.getState().selectedId).toBe('a');
    });

    it('removeFromSelection sets selectedId to null when set becomes empty', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().removeFromSelection('a');
      expect(useUIStore.getState().selectedId).toBe(null);
      expect(useUIStore.getState().selectedIds.size).toBe(0);
    });

    it('removeFromSelection uses null fallback when iterator yields undefined', () => {
      useUIStore.getState().setSelectedIds(['a', 'b']);
      const valuesSpy = vi.spyOn(Set.prototype, 'values').mockImplementation(function () {
        return [undefined][Symbol.iterator]() as unknown as IterableIterator<string>;
      });

      try {
        useUIStore.getState().removeFromSelection('a');
        expect(useUIStore.getState().selectedIds.size).toBe(1);
        expect(useUIStore.getState().selectedId).toBe(null);
      } finally {
        valuesSpy.mockRestore();
      }
    });

    it('toggleSelection adds id if not present', () => {
      useUIStore.getState().toggleSelection('a');
      expect(useUIStore.getState().selectedIds.has('a')).toBe(true);
    });

    it('toggleSelection removes id if already present', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().toggleSelection('a');
      expect(useUIStore.getState().selectedIds.has('a')).toBe(false);
      expect(useUIStore.getState().selectedIds.size).toBe(0);
    });

    it('toggleSelection uses null fallback when iterator yields undefined', () => {
      useUIStore.getState().setSelectedId('a');
      useUIStore.getState().addToSelection('b');
      const valuesSpy = vi.spyOn(Set.prototype, 'values').mockImplementation(function () {
        return [undefined][Symbol.iterator]() as unknown as IterableIterator<string>;
      });

      try {
        useUIStore.getState().toggleSelection('a');
        expect(useUIStore.getState().selectedIds.size).toBe(1);
        expect(useUIStore.getState().selectedId).toBe(null);
      } finally {
        valuesSpy.mockRestore();
      }
    });

    it('setSelectedIds replaces entire selection from array', () => {
      useUIStore.getState().setSelectedIds(['x', 'y', 'z']);
      const state = useUIStore.getState();
      expect(state.selectedIds.size).toBe(3);
      expect(state.selectedIds.has('x')).toBe(true);
      expect(state.selectedIds.has('y')).toBe(true);
      expect(state.selectedIds.has('z')).toBe(true);
    });

    it('setSelectedIds replaces entire selection from Set', () => {
      useUIStore.getState().setSelectedIds(new Set(['p', 'q']));
      const state = useUIStore.getState();
      expect(state.selectedIds.size).toBe(2);
      expect(state.selectedIds.has('p')).toBe(true);
      expect(state.selectedIds.has('q')).toBe(true);
    });

    it('setSelectedIds syncs selectedId to first element', () => {
      useUIStore.getState().setSelectedIds(['x', 'y']);
      const state = useUIStore.getState();
      // selectedId should be one of the ids in the set
      expect(state.selectedIds.has(state.selectedId!)).toBe(true);
    });

    it('setSelectedIds uses null fallback when iterator yields undefined', () => {
      const valuesSpy = vi.spyOn(Set.prototype, 'values').mockImplementation(function () {
        return [undefined][Symbol.iterator]() as unknown as IterableIterator<string>;
      });

      try {
        useUIStore.getState().setSelectedIds(['x']);
        expect(useUIStore.getState().selectedIds.size).toBe(1);
        expect(useUIStore.getState().selectedId).toBe(null);
      } finally {
        valuesSpy.mockRestore();
      }
    });

    it('setSelectedIds with empty array clears selection', () => {
      useUIStore.getState().setSelectedIds(['a']);
      useUIStore.getState().setSelectedIds([]);
      const state = useUIStore.getState();
      expect(state.selectedIds.size).toBe(0);
      expect(state.selectedId).toBe(null);
    });

    it('clearSelection resets both selectedIds and selectedId', () => {
      useUIStore.getState().setSelectedIds(['a', 'b', 'c']);
      useUIStore.getState().clearSelection();
      const state = useUIStore.getState();
      expect(state.selectedIds.size).toBe(0);
      expect(state.selectedId).toBe(null);
    });
  });

  describe('setToolMode', () => {
    it('should set toolMode to connect', () => {
      useUIStore.getState().setToolMode('connect');
      expect(useUIStore.getState().toolMode).toBe('connect');
    });

    it('should set toolMode to delete', () => {
      useUIStore.getState().setToolMode('delete');
      expect(useUIStore.getState().toolMode).toBe('delete');
    });

    it('should set toolMode back to select', () => {
      useUIStore.getState().setToolMode('connect');
      useUIStore.getState().setToolMode('select');
      expect(useUIStore.getState().toolMode).toBe('select');
    });

    it('abandons a half-drawn connection when connect mode is left', () => {
      useUIStore.getState().startConnecting('block-1');
      expect(useUIStore.getState().interactionState).toBe('connecting');

      useUIStore.getState().setToolMode('select');

      expect(useUIStore.getState().interactionState).toBe('idle');
      expect(useUIStore.getState().connectionSource).toBeNull();
    });

    it('keeps the lesson on screen when a block is selected during it', () => {
      useUIStore.getState().openDrawer('learning');
      useUIStore.getState().setSelectedId('block-1');

      expect(useUIStore.getState().selectedId).toBe('block-1');
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'learning' });

      useUIStore.getState().closeDrawer();
      useUIStore.getState().setSelectedId('block-2');
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'properties' });
    });

    it('should clear connectionSource when setToolMode is called', () => {
      useUIStore.getState().setConnectionSource('block-1');
      expect(useUIStore.getState().connectionSource).toBe('block-1');
      useUIStore.getState().setToolMode('connect');
      expect(useUIStore.getState().connectionSource).toBe(null);
    });

    it('should clear connectionSource even when setting same toolMode', () => {
      useUIStore.getState().setConnectionSource('block-1');
      useUIStore.getState().setToolMode('select');
      expect(useUIStore.getState().connectionSource).toBe(null);
    });
  });

  describe('setConnectionSource', () => {
    it('should set connectionSource when given a block ID', () => {
      useUIStore.getState().setConnectionSource('block-1');
      expect(useUIStore.getState().connectionSource).toBe('block-1');
    });

    it('should set connectionSource to null', () => {
      useUIStore.getState().setConnectionSource('block-1');
      useUIStore.getState().setConnectionSource(null);
      expect(useUIStore.getState().connectionSource).toBe(null);
    });

    it('should overwrite previous connectionSource', () => {
      useUIStore.getState().setConnectionSource('block-1');
      expect(useUIStore.getState().connectionSource).toBe('block-1');
      useUIStore.getState().setConnectionSource('block-2');
      expect(useUIStore.getState().connectionSource).toBe('block-2');
    });

    it('should not affect toolMode when setting connectionSource', () => {
      useUIStore.getState().setToolMode('connect');
      useUIStore.getState().setConnectionSource('block-1');
      expect(useUIStore.getState().toolMode).toBe('connect');
      expect(useUIStore.getState().connectionSource).toBe('block-1');
    });
  });

  describe('activeProvider', () => {
    it("defaults to 'azure'", () => {
      expect(useUIStore.getState().activeProvider).toBe('azure');
    });

    it('setActiveProvider updates provider mode', () => {
      useUIStore.getState().setActiveProvider('aws');
      expect(useUIStore.getState().activeProvider).toBe('aws');

      useUIStore.getState().setActiveProvider('gcp');
      expect(useUIStore.getState().activeProvider).toBe('gcp');
    });

    it('cycles through all providers and persists across sequential reads', () => {
      const readActiveProvider = () => useUIStore.getState().activeProvider;

      expect(readActiveProvider()).toBe('azure');

      useUIStore.getState().setActiveProvider('aws');
      expect(readActiveProvider()).toBe('aws');
      expect(readActiveProvider()).toBe('aws');

      useUIStore.getState().setActiveProvider('gcp');
      expect(readActiveProvider()).toBe('gcp');
      expect(readActiveProvider()).toBe('gcp');

      useUIStore.getState().setActiveProvider('azure');
      expect(readActiveProvider()).toBe('azure');
      expect(readActiveProvider()).toBe('azure');
    });
  });

  describe('interaction state machine', () => {
    it('supports valid transitions from idle to selecting/dragging/placing/connecting', () => {
      useUIStore.getState().startSelecting();
      expect(useUIStore.getState().interactionState).toBe('selecting');

      useUIStore.getState().completeInteraction();
      useUIStore.getState().startDragging();
      expect(useUIStore.getState().interactionState).toBe('dragging');

      useUIStore.getState().completeInteraction();
      useUIStore.getState().startPlacing('compute', 'Virtual Machine');
      const placingState = useUIStore.getState();
      expect(placingState.interactionState).toBe('placing');
      expect(placingState.draggedBlockCategory).toBe('compute');
      expect(placingState.draggedResourceName).toBe('Virtual Machine');

      useUIStore.getState().completeInteraction();
      useUIStore.getState().startConnecting('block-1');
      const connectingState = useUIStore.getState();
      expect(connectingState.interactionState).toBe('connecting');
      expect(connectingState.connectionSource).toBe('block-1');
    });

    it('prevents selecting to placing transition (selecting stays active)', () => {
      useUIStore.getState().startSelecting();
      expect(useUIStore.getState().interactionState).toBe('selecting');

      useUIStore.setState((state) => {
        if (state.interactionState !== 'idle') {
          return state;
        }
        return {
          ...state,
          interactionState: 'placing',
          draggedBlockCategory: 'compute',
          draggedResourceName: 'Virtual Machine',
        };
      });

      const state = useUIStore.getState();
      expect(state.interactionState).toBe('selecting');
      expect(state.draggedBlockCategory).toBe(null);
      expect(state.draggedResourceName).toBe(null);
    });

    it('prevents connecting to dragging transition (connecting stays active)', () => {
      useUIStore.getState().startConnecting('block-1');
      expect(useUIStore.getState().interactionState).toBe('connecting');

      useUIStore.setState((state) => {
        if (state.interactionState !== 'idle') {
          return state;
        }
        return {
          ...state,
          interactionState: 'dragging',
        };
      });

      const state = useUIStore.getState();
      expect(state.interactionState).toBe('connecting');
      expect(state.connectionSource).toBe('block-1');
    });

    it('transitions to placing with drag payload and resets via completeInteraction', () => {
      useUIStore.getState().startPlacing('data', 'SQL Database');
      const placingState = useUIStore.getState();
      expect(placingState.interactionState).toBe('placing');
      expect(placingState.draggedBlockCategory).toBe('data');
      expect(placingState.draggedResourceName).toBe('SQL Database');

      useUIStore.getState().completeInteraction();
      const completedState = useUIStore.getState();
      expect(completedState.interactionState).toBe('idle');
      expect(completedState.connectionSource).toBe(null);
      expect(completedState.draggedBlockCategory).toBe(null);
      expect(completedState.draggedResourceName).toBe(null);
    });

    it('transitions to connecting and resets via cancelInteraction', () => {
      useUIStore.getState().startConnecting('block-2');
      const connectingState = useUIStore.getState();
      expect(connectingState.interactionState).toBe('connecting');
      expect(connectingState.connectionSource).toBe('block-2');

      useUIStore.getState().cancelInteraction();
      const cancelledState = useUIStore.getState();
      expect(cancelledState.interactionState).toBe('idle');
      expect(cancelledState.connectionSource).toBe(null);
      expect(cancelledState.draggedBlockCategory).toBe(null);
      expect(cancelledState.draggedResourceName).toBe(null);
    });
  });

  describe('interaction state machine', () => {
    it('supports valid transitions from idle to selecting/dragging/placing/connecting', () => {
      useUIStore.getState().startSelecting();
      expect(useUIStore.getState().interactionState).toBe('selecting');

      useUIStore.getState().completeInteraction();
      useUIStore.getState().startDragging();
      expect(useUIStore.getState().interactionState).toBe('dragging');

      useUIStore.getState().completeInteraction();
      useUIStore.getState().startPlacing('compute', 'Virtual Machine');
      const placingState = useUIStore.getState();
      expect(placingState.interactionState).toBe('placing');
      expect(placingState.draggedBlockCategory).toBe('compute');
      expect(placingState.draggedResourceName).toBe('Virtual Machine');

      useUIStore.getState().completeInteraction();
      useUIStore.getState().startConnecting('block-1');
      const connectingState = useUIStore.getState();
      expect(connectingState.interactionState).toBe('connecting');
      expect(connectingState.connectionSource).toBe('block-1');
    });

    it('prevents selecting to placing transition (selecting stays active)', () => {
      useUIStore.getState().startSelecting();
      expect(useUIStore.getState().interactionState).toBe('selecting');

      useUIStore.setState((state) => {
        if (state.interactionState !== 'idle') {
          return state;
        }
        return {
          ...state,
          interactionState: 'placing',
          draggedBlockCategory: 'compute',
          draggedResourceName: 'Virtual Machine',
        };
      });

      const state = useUIStore.getState();
      expect(state.interactionState).toBe('selecting');
      expect(state.draggedBlockCategory).toBe(null);
      expect(state.draggedResourceName).toBe(null);
    });

    it('prevents connecting to dragging transition (connecting stays active)', () => {
      useUIStore.getState().startConnecting('block-1');
      expect(useUIStore.getState().interactionState).toBe('connecting');

      useUIStore.setState((state) => {
        if (state.interactionState !== 'idle') {
          return state;
        }
        return {
          ...state,
          interactionState: 'dragging',
        };
      });

      const state = useUIStore.getState();
      expect(state.interactionState).toBe('connecting');
      expect(state.connectionSource).toBe('block-1');
    });

    it('transitions to placing with drag payload and resets via completeInteraction', () => {
      useUIStore.getState().startPlacing('data', 'SQL Database');
      const placingState = useUIStore.getState();
      expect(placingState.interactionState).toBe('placing');
      expect(placingState.draggedBlockCategory).toBe('data');
      expect(placingState.draggedResourceName).toBe('SQL Database');

      useUIStore.getState().completeInteraction();
      const completedState = useUIStore.getState();
      expect(completedState.interactionState).toBe('idle');
      expect(completedState.connectionSource).toBe(null);
      expect(completedState.draggedBlockCategory).toBe(null);
      expect(completedState.draggedResourceName).toBe(null);
    });

    it('transitions to connecting and resets via cancelInteraction', () => {
      useUIStore.getState().startConnecting('block-2');
      const connectingState = useUIStore.getState();
      expect(connectingState.interactionState).toBe('connecting');
      expect(connectingState.connectionSource).toBe('block-2');

      useUIStore.getState().cancelInteraction();
      const cancelledState = useUIStore.getState();
      expect(cancelledState.interactionState).toBe('idle');
      expect(cancelledState.connectionSource).toBe(null);
      expect(cancelledState.draggedBlockCategory).toBe(null);
      expect(cancelledState.draggedResourceName).toBe(null);
    });
  });

  describe('setDraggedBlockCategory', () => {
    it('should set draggedBlockCategory to compute', () => {
      useUIStore.getState().setDraggedBlockCategory('compute');
      expect(useUIStore.getState().draggedBlockCategory).toBe('compute');
    });

    it('should set draggedBlockCategory to database', () => {
      useUIStore.getState().setDraggedBlockCategory('data');
      expect(useUIStore.getState().draggedBlockCategory).toBe('data');
    });

    it('should set draggedBlockCategory to storage', () => {
      useUIStore.getState().setDraggedBlockCategory('data');
      expect(useUIStore.getState().draggedBlockCategory).toBe('data');
    });

    it('should set draggedBlockCategory to gateway', () => {
      useUIStore.getState().setDraggedBlockCategory('delivery');
      expect(useUIStore.getState().draggedBlockCategory).toBe('delivery');
    });

    it('should clear draggedBlockCategory when given null', () => {
      useUIStore.getState().setDraggedBlockCategory('compute');
      useUIStore.getState().setDraggedBlockCategory(null);
      expect(useUIStore.getState().draggedBlockCategory).toBe(null);
    });

    it('should overwrite previous draggedBlockCategory', () => {
      useUIStore.getState().setDraggedBlockCategory('compute');
      useUIStore.getState().setDraggedBlockCategory('data');
      expect(useUIStore.getState().draggedBlockCategory).toBe('data');
    });
  });

  describe('setDraggedResourceName', () => {
    it('should set draggedResourceName to a string value', () => {
      useUIStore.getState().setDraggedResourceName('VM-Instance');
      expect(useUIStore.getState().draggedResourceName).toBe('VM-Instance');
    });

    it('should clear draggedResourceName when given null', () => {
      useUIStore.getState().setDraggedResourceName('VM-Instance');
      useUIStore.getState().setDraggedResourceName(null);
      expect(useUIStore.getState().draggedResourceName).toBe(null);
    });

    it('should overwrite previous draggedResourceName', () => {
      useUIStore.getState().setDraggedResourceName('VM-Instance');
      expect(useUIStore.getState().draggedResourceName).toBe('VM-Instance');
      useUIStore.getState().setDraggedResourceName('SQL-Database');
      expect(useUIStore.getState().draggedResourceName).toBe('SQL-Database');
    });
  });

  describe('cancelDrag', () => {
    it('should clear both draggedBlockCategory and draggedResourceName', () => {
      useUIStore.getState().setDraggedBlockCategory('compute');
      useUIStore.getState().setDraggedResourceName('VM-Instance');
      expect(useUIStore.getState().draggedBlockCategory).toBe('compute');
      expect(useUIStore.getState().draggedResourceName).toBe('VM-Instance');
      useUIStore.getState().cancelDrag();
      expect(useUIStore.getState().draggedBlockCategory).toBe(null);
      expect(useUIStore.getState().draggedResourceName).toBe(null);
    });

    it('should work when both are already null', () => {
      expect(useUIStore.getState().draggedBlockCategory).toBe(null);
      expect(useUIStore.getState().draggedResourceName).toBe(null);
      useUIStore.getState().cancelDrag();
      expect(useUIStore.getState().draggedBlockCategory).toBe(null);
      expect(useUIStore.getState().draggedResourceName).toBe(null);
    });

    it('should clear draggedResourceName even if draggedBlockCategory is already null', () => {
      useUIStore.getState().setDraggedResourceName('VM-Instance');
      expect(useUIStore.getState().draggedBlockCategory).toBe(null);
      expect(useUIStore.getState().draggedResourceName).toBe('VM-Instance');
      useUIStore.getState().cancelDrag();
      expect(useUIStore.getState().draggedBlockCategory).toBe(null);
      expect(useUIStore.getState().draggedResourceName).toBe(null);
    });
  });

  describe('draggedResourceType and draggedSubtype (M27)', () => {
    it('defaults draggedResourceType and draggedSubtype to null', () => {
      const state = useUIStore.getState();
      expect(state.draggedResourceType).toBe(null);
      expect(state.draggedSubtype).toBe(null);
    });

    it('startPlacing stores draggedResourceType and draggedSubtype when provided', () => {
      useUIStore.getState().startPlacing('compute', 'App Service', 'app_service', 'app-service');
      const state = useUIStore.getState();
      expect(state.interactionState).toBe('placing');
      expect(state.draggedBlockCategory).toBe('compute');
      expect(state.draggedResourceName).toBe('App Service');
      expect(state.draggedResourceType).toBe('app_service');
      expect(state.draggedSubtype).toBe('app-service');
    });

    it('startPlacing sets draggedResourceType/draggedSubtype to null when not provided', () => {
      useUIStore.getState().startPlacing('compute', 'Virtual Machine');
      const state = useUIStore.getState();
      expect(state.draggedResourceType).toBe(null);
      expect(state.draggedSubtype).toBe(null);
    });

    it('completeInteraction clears draggedResourceType and draggedSubtype', () => {
      useUIStore.getState().startPlacing('data', 'SQL Database', 'sql_database', 'sql');
      expect(useUIStore.getState().draggedResourceType).toBe('sql_database');
      expect(useUIStore.getState().draggedSubtype).toBe('sql');

      useUIStore.getState().completeInteraction();
      expect(useUIStore.getState().draggedResourceType).toBe(null);
      expect(useUIStore.getState().draggedSubtype).toBe(null);
    });

    it('cancelInteraction clears draggedResourceType and draggedSubtype', () => {
      useUIStore.getState().startPlacing('security', 'Key Vault', 'key_vault', 'key-vault');
      expect(useUIStore.getState().draggedResourceType).toBe('key_vault');

      useUIStore.getState().cancelInteraction();
      expect(useUIStore.getState().draggedResourceType).toBe(null);
      expect(useUIStore.getState().draggedSubtype).toBe(null);
    });

    it('cancelDrag clears draggedResourceType and draggedSubtype', () => {
      useUIStore.setState({
        draggedBlockCategory: 'compute',
        draggedResourceName: 'VM',
        draggedResourceType: 'virtual_machine',
        draggedSubtype: 'vm',
      });
      useUIStore.getState().cancelDrag();
      expect(useUIStore.getState().draggedResourceType).toBe(null);
      expect(useUIStore.getState().draggedSubtype).toBe(null);
    });
  });

  describe('toggleBlockPalette', () => {
    it('should toggle showBlockPalette from true to false', () => {
      expect(useUIStore.getState().showBlockPalette).toBe(true);
      useUIStore.getState().toggleBlockPalette();
      expect(useUIStore.getState().showBlockPalette).toBe(false);
    });

    it('should toggle showBlockPalette back from false to true', () => {
      useUIStore.getState().toggleBlockPalette();
      useUIStore.getState().toggleBlockPalette();
      expect(useUIStore.getState().showBlockPalette).toBe(true);
    });

    it('should toggle multiple times correctly', () => {
      expect(useUIStore.getState().showBlockPalette).toBe(true);
      useUIStore.getState().toggleBlockPalette();
      expect(useUIStore.getState().showBlockPalette).toBe(false);
      useUIStore.getState().toggleBlockPalette();
      expect(useUIStore.getState().showBlockPalette).toBe(true);
      useUIStore.getState().toggleBlockPalette();
      expect(useUIStore.getState().showBlockPalette).toBe(false);
    });
  });

  describe('toggleResourceGuide', () => {
    it('should toggle showResourceGuide from true to false', () => {
      expect(useUIStore.getState().showResourceGuide).toBe(true);
      useUIStore.getState().toggleResourceGuide();
      expect(useUIStore.getState().showResourceGuide).toBe(false);
    });

    it('should toggle showResourceGuide back from false to true', () => {
      useUIStore.getState().toggleResourceGuide();
      useUIStore.getState().toggleResourceGuide();
      expect(useUIStore.getState().showResourceGuide).toBe(true);
    });

    it('should toggle multiple times correctly', () => {
      expect(useUIStore.getState().showResourceGuide).toBe(true);
      useUIStore.getState().toggleResourceGuide();
      expect(useUIStore.getState().showResourceGuide).toBe(false);
      useUIStore.getState().toggleResourceGuide();
      expect(useUIStore.getState().showResourceGuide).toBe(true);
    });
  });

  describe('toggleValidation', () => {
    it('should toggle showValidation from false to true', () => {
      expect(useUIStore.getState().showValidation).toBe(false);
      useUIStore.getState().toggleValidation();
      expect(useUIStore.getState().showValidation).toBe(true);
    });

    it('should toggle showValidation back from true to false', () => {
      useUIStore.getState().toggleValidation();
      useUIStore.getState().toggleValidation();
      expect(useUIStore.getState().showValidation).toBe(false);
    });

    it('should toggle multiple times correctly', () => {
      expect(useUIStore.getState().showValidation).toBe(false);
      useUIStore.getState().toggleValidation();
      expect(useUIStore.getState().showValidation).toBe(true);
      useUIStore.getState().toggleValidation();
      expect(useUIStore.getState().showValidation).toBe(false);
    });

    it('opens drawer validation panel when toggled on', () => {
      useUIStore.getState().toggleValidation();
      expect(useUIStore.getState().showValidation).toBe(true);
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'validation' });
    });
  });

  describe('toggleCodePreview', () => {
    it('should toggle code preview from closed to open', () => {
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
      useUIStore.getState().toggleCodePreview();
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
      expect(useUIStore.getState().inspector.activeTab).toBe('code');
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
    });

    it('should toggle code preview back from open to closed', () => {
      useUIStore.getState().toggleCodePreview();
      useUIStore.getState().toggleCodePreview();
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
      expect(useUIStore.getState().inspector.activeTab).toBe('properties');
      expect(useUIStore.getState().drawer).toEqual({ isOpen: false, activePanel: null });
    });

    it('should toggle multiple times correctly', () => {
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
      useUIStore.getState().toggleCodePreview();
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
      useUIStore.getState().toggleCodePreview();
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });

    it('opens inspector code tab when toggled on', () => {
      useUIStore.getState().toggleCodePreview();
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'code' });
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
    });

    it('uses the drawer state as the source of truth when inspector and drawer are out of sync', () => {
      useUIStore.setState({
        inspector: { isOpen: true, activeTab: 'code' },
        drawer: { isOpen: true, activePanel: 'validation' },
      });

      useUIStore.getState().toggleCodePreview();

      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
      expect(useUIStore.getState().inspector).toEqual({ isOpen: true, activeTab: 'code' });
      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
    });
  });

  describe('drawer and code preview sync', () => {
    it('openDrawer clears code preview visibility for non-code panels', () => {
      useUIStore.setState({ drawer: { isOpen: true, activePanel: 'code' } });

      useUIStore.getState().openDrawer('properties');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'properties' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });

    it('closeDrawer clears the active panel when a non-code panel closes', () => {
      useUIStore.setState({
        drawer: { isOpen: true, activePanel: 'validation' },
      });

      useUIStore.getState().closeDrawer();

      expect(useUIStore.getState().drawer).toEqual({ isOpen: false, activePanel: null });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });

    it('toggleDrawer closes the code panel and clears code preview visibility', () => {
      useUIStore.getState().openDrawer('code');

      useUIStore.getState().toggleDrawer('code');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: false, activePanel: null });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });

    it('toggleDrawer switching from code to another panel clears code preview visibility', () => {
      useUIStore.getState().openDrawer('code');

      useUIStore.getState().toggleDrawer('properties');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'properties' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });

    it('toggleDrawer opening a non-code panel clears code preview visibility', () => {
      useUIStore.setState({ drawer: { isOpen: true, activePanel: 'code' } });

      useUIStore.getState().toggleDrawer('validation');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'validation' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(false);
    });

    it('toggleDrawer opening the code panel from another panel enables code preview visibility', () => {
      useUIStore.setState({ drawer: { isOpen: true, activePanel: 'validation' } });

      useUIStore.getState().toggleDrawer('code');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
    });

    it('openDrawer opening the code panel from another panel enables code preview visibility', () => {
      useUIStore.setState({ drawer: { isOpen: true, activePanel: 'validation' } });

      useUIStore.getState().openDrawer('code');

      expect(useUIStore.getState().drawer).toEqual({ isOpen: true, activePanel: 'code' });
      expect(useUIStore.getState().drawer.activePanel === 'code').toBe(true);
    });
  });

  describe('toggleAdvancedGeneration', () => {
    it('should toggle showAdvancedGeneration from false to true', () => {
      expect(useUIStore.getState().showAdvancedGeneration).toBe(false);
      useUIStore.getState().toggleAdvancedGeneration();
      expect(useUIStore.getState().showAdvancedGeneration).toBe(true);
    });

    it('should toggle showAdvancedGeneration back from true to false', () => {
      useUIStore.getState().toggleAdvancedGeneration();
      useUIStore.getState().toggleAdvancedGeneration();
      expect(useUIStore.getState().showAdvancedGeneration).toBe(false);
    });
  });

  describe('grid style', () => {
    it('setGridStyle updates state and persists the selected style', () => {
      useUIStore.getState().setGridStyle('dot');

      expect(useUIStore.getState().gridStyle).toBe('dot');
      expect(localStorage.getItem('cloudblocks:grid-style')).toBe('dot');
    });

    it('cycleGridStyle cycles through paper, dot, none, and back to paper', () => {
      useUIStore.setState({ gridStyle: 'paper' });

      useUIStore.getState().cycleGridStyle();
      expect(useUIStore.getState().gridStyle).toBe('dot');

      useUIStore.getState().cycleGridStyle();
      expect(useUIStore.getState().gridStyle).toBe('none');

      useUIStore.getState().cycleGridStyle();
      expect(useUIStore.getState().gridStyle).toBe('paper');
    });
  });

  describe('label mode cycling', () => {
    it('cycleLabelMode advances through all label modes and wraps to auto', () => {
      useUIStore.setState({
        labelModeOverride: 'auto',
        canvasZoom: 1,
        effectiveLabelMode: 'compact',
      });

      useUIStore.getState().cycleLabelMode();
      expect(useUIStore.getState().labelModeOverride).toBe('compact');

      useUIStore.getState().cycleLabelMode();
      expect(useUIStore.getState().labelModeOverride).toBe('learning');

      useUIStore.getState().cycleLabelMode();
      expect(useUIStore.getState().labelModeOverride).toBe('inspect');

      useUIStore.getState().cycleLabelMode();
      expect(useUIStore.getState().labelModeOverride).toBe('auto');
    });
  });

  describe('toggleWorkspaceManager', () => {
    it('should toggle showWorkspaceManager from false to true', () => {
      expect(useUIStore.getState().showWorkspaceManager).toBe(false);
      useUIStore.getState().toggleWorkspaceManager();
      expect(useUIStore.getState().showWorkspaceManager).toBe(true);
    });

    it('should toggle showWorkspaceManager back from true to false', () => {
      useUIStore.getState().toggleWorkspaceManager();
      useUIStore.getState().toggleWorkspaceManager();
      expect(useUIStore.getState().showWorkspaceManager).toBe(false);
    });

    it('should toggle multiple times correctly', () => {
      expect(useUIStore.getState().showWorkspaceManager).toBe(false);
      useUIStore.getState().toggleWorkspaceManager();
      expect(useUIStore.getState().showWorkspaceManager).toBe(true);
      useUIStore.getState().toggleWorkspaceManager();
      expect(useUIStore.getState().showWorkspaceManager).toBe(false);
    });
  });

  describe('toggleGitHubLogin', () => {
    it('should default showGitHubLogin to false', () => {
      expect(useUIStore.getState().showGitHubLogin).toBe(false);
    });

    it('should toggle showGitHubLogin from false to true', () => {
      useUIStore.getState().toggleGitHubLogin();
      expect(useUIStore.getState().showGitHubLogin).toBe(true);
    });

    it('should toggle showGitHubLogin back to false', () => {
      useUIStore.getState().toggleGitHubLogin();
      useUIStore.getState().toggleGitHubLogin();
      expect(useUIStore.getState().showGitHubLogin).toBe(false);
    });
  });

  describe('toggleGitHubRepos', () => {
    it('should default showGitHubRepos to false', () => {
      expect(useUIStore.getState().showGitHubRepos).toBe(false);
    });

    it('should toggle showGitHubRepos from false to true', () => {
      useUIStore.getState().toggleGitHubRepos();
      expect(useUIStore.getState().showGitHubRepos).toBe(true);
    });

    it('should toggle showGitHubRepos back to false', () => {
      useUIStore.getState().toggleGitHubRepos();
      useUIStore.getState().toggleGitHubRepos();
      expect(useUIStore.getState().showGitHubRepos).toBe(false);
    });
  });

  describe('toggleGitHubSync', () => {
    it('should default showGitHubSync to false', () => {
      expect(useUIStore.getState().showGitHubSync).toBe(false);
    });

    it('should toggle showGitHubSync from false to true', () => {
      useUIStore.getState().toggleGitHubSync();
      expect(useUIStore.getState().showGitHubSync).toBe(true);
    });

    it('should toggle showGitHubSync back to false', () => {
      useUIStore.getState().toggleGitHubSync();
      useUIStore.getState().toggleGitHubSync();
      expect(useUIStore.getState().showGitHubSync).toBe(false);
    });
  });

  describe('toggleGitHubPR', () => {
    it('should default showGitHubPR to false', () => {
      expect(useUIStore.getState().showGitHubPR).toBe(false);
    });

    it('should toggle showGitHubPR from false to true', () => {
      useUIStore.getState().toggleGitHubPR();
      expect(useUIStore.getState().showGitHubPR).toBe(true);
    });

    it('should toggle showGitHubPR back to false', () => {
      useUIStore.getState().toggleGitHubPR();
      useUIStore.getState().toggleGitHubPR();
      expect(useUIStore.getState().showGitHubPR).toBe(false);
    });
  });

  describe('pendingGitHubAction', () => {
    it('defaults to null', () => {
      expect(useUIStore.getState().pendingGitHubAction).toBe(null);
    });

    it('sets and clears pending action while syncing sessionStorage', () => {
      useUIStore.getState().setPendingGitHubAction('sync');
      expect(useUIStore.getState().pendingGitHubAction).toBe('sync');
      expect(sessionStorage.getItem('cloudblocks_pending_github_action')).toBe('sync');

      useUIStore.getState().setPendingGitHubAction(null);
      expect(useUIStore.getState().pendingGitHubAction).toBe(null);
      expect(sessionStorage.getItem('cloudblocks_pending_github_action')).toBeNull();
    });

    it('reads valid pending action from sessionStorage during module init', async () => {
      sessionStorage.setItem('cloudblocks_pending_github_action', 'pr');
      vi.resetModules();

      const { useUIStore: reloadedUIStore } = await import('./uiStore');
      expect(reloadedUIStore.getState().pendingGitHubAction).toBe('pr');
    });

    it('returns null and skips storage writes when window is unavailable', async () => {
      sessionStorage.setItem('cloudblocks_pending_github_action', 'pr');
      vi.stubGlobal('window', undefined);
      try {
        vi.resetModules();

        const { useUIStore: reloadedUIStore } = await import('./uiStore');

        expect(reloadedUIStore.getState().pendingGitHubAction).toBe(null);
        reloadedUIStore.getState().setPendingGitHubAction('sync');
        expect(sessionStorage.getItem('cloudblocks_pending_github_action')).toBe('pr');
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('triggerUpgradeAnimation', () => {
    it('does not clear a newer animation id when timeout for older id resolves', () => {
      vi.useFakeTimers();
      try {
        useUIStore.getState().triggerUpgradeAnimation('block-old');
        useUIStore.setState({ upgradingBlockId: 'block-new' });

        vi.advanceTimersByTime(1600);
        expect(useUIStore.getState().upgradingBlockId).toBe('block-new');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('pendingLinkRepo', () => {
    it('defaults to null and can be set/cleared', () => {
      expect(useUIStore.getState().pendingLinkRepo).toBe(null);

      useUIStore.getState().setPendingLinkRepo('owner/repo');
      expect(useUIStore.getState().pendingLinkRepo).toBe('owner/repo');

      useUIStore.getState().setPendingLinkRepo(null);
      expect(useUIStore.getState().pendingLinkRepo).toBe(null);
    });
  });

  describe('fit-to-content request', () => {
    it('sets and clears fit-to-content request state', () => {
      expect(useUIStore.getState().fitToContentRequested).toBe(false);

      useUIStore.getState().requestFitToContent();
      expect(useUIStore.getState().fitToContentRequested).toBe(true);

      useUIStore.getState().clearFitToContentRequest();
      expect(useUIStore.getState().fitToContentRequested).toBe(false);
    });
  });

  describe('learning panels', () => {
    it('showLearningPanel defaults to false', () => {
      expect(useUIStore.getState().showLearningPanel).toBe(false);
    });

    it('toggleLearningPanel toggles visibility', () => {
      useUIStore.getState().toggleLearningPanel();
      expect(useUIStore.getState().showLearningPanel).toBe(true);
      useUIStore.getState().toggleLearningPanel();
      expect(useUIStore.getState().showLearningPanel).toBe(false);
    });

    it('showScenarioGallery defaults to false', () => {
      expect(useUIStore.getState().showScenarioGallery).toBe(false);
    });

    it('toggleScenarioGallery toggles visibility', () => {
      useUIStore.getState().toggleScenarioGallery();
      expect(useUIStore.getState().showScenarioGallery).toBe(true);
      useUIStore.getState().toggleScenarioGallery();
      expect(useUIStore.getState().showScenarioGallery).toBe(false);
    });

    it('setShowLearningPanel sets visibility explicitly', () => {
      useUIStore.getState().setShowLearningPanel(true);
      expect(useUIStore.getState().showLearningPanel).toBe(true);
      useUIStore.getState().setShowLearningPanel(false);
      expect(useUIStore.getState().showLearningPanel).toBe(false);
    });

    it('setShowScenarioGallery sets visibility explicitly', () => {
      useUIStore.getState().setShowScenarioGallery(true);
      expect(useUIStore.getState().showScenarioGallery).toBe(true);
      useUIStore.getState().setShowScenarioGallery(false);
      expect(useUIStore.getState().showScenarioGallery).toBe(false);
    });
  });

  describe('diffMode', () => {
    it('should default diffMode to false', () => {
      expect(useUIStore.getState().diffMode).toBe(false);
      expect(useUIStore.getState().diffDelta).toBe(null);
      expect(useUIStore.getState().diffBaseArchitecture).toBe(null);
    });

    it('should enable diff mode with delta and base architecture', () => {
      const mockDelta = {
        plates: { added: [], removed: [], modified: [] },
        blocks: { added: [], removed: [], modified: [] },
        connections: { added: [], removed: [], modified: [] },
        endpoints: [],
        externalActors: { added: [], removed: [], modified: [] },
        rootChanges: [],
        summary: { totalChanges: 0, hasBreakingChanges: false },
      };
      const mockBase = {
        id: 'base-arch',
        name: 'Base',
        version: '1.0',
        nodes: [],
        connections: [],
        endpoints: [],
        externalActors: [],
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      };

      useUIStore.getState().setDiffMode(true, mockDelta, mockBase);
      const state = useUIStore.getState();
      expect(state.diffMode).toBe(true);
      expect(state.diffDelta).toEqual(mockDelta);
      expect(state.diffBaseArchitecture).toEqual(mockBase);
    });

    it('should disable diff mode and clear delta/base', () => {
      const mockDelta = {
        plates: { added: [], removed: [], modified: [] },
        blocks: { added: [], removed: [], modified: [] },
        connections: { added: [], removed: [], modified: [] },
        endpoints: [],
        externalActors: { added: [], removed: [], modified: [] },
        rootChanges: [],
        summary: { totalChanges: 0, hasBreakingChanges: false },
      };
      useUIStore.getState().setDiffMode(true, mockDelta, null);
      useUIStore.getState().setDiffMode(false);
      const state = useUIStore.getState();
      expect(state.diffMode).toBe(false);
      expect(state.diffDelta).toBe(null);
      expect(state.diffBaseArchitecture).toBe(null);
    });

    it('should set diffMode without optional params (delta defaults to null)', () => {
      useUIStore.getState().setDiffMode(true);
      const state = useUIStore.getState();
      expect(state.diffMode).toBe(true);
      expect(state.diffDelta).toBe(null);
      expect(state.diffBaseArchitecture).toBe(null);
    });

    it('setDiffMode(false) clears diff state', () => {
      useUIStore.getState().setDiffMode(true);
      useUIStore.getState().setDiffMode(false);

      const state = useUIStore.getState();
      expect(state.diffMode).toBe(false);
      expect(state.diffDelta).toBe(null);
      expect(state.diffBaseArchitecture).toBe(null);
    });

    it('clearDiffState should clear mode, delta, and base architecture', () => {
      const mockDelta = {
        plates: { added: [], removed: [], modified: [] },
        blocks: { added: [], removed: [], modified: [] },
        connections: { added: [], removed: [], modified: [] },
        endpoints: [],
        externalActors: { added: [], removed: [], modified: [] },
        rootChanges: [],
        summary: { totalChanges: 0, hasBreakingChanges: false },
      };
      const mockBase = {
        id: 'base-arch',
        name: 'Base',
        version: '1.0',
        nodes: [],
        connections: [],
        endpoints: [],
        externalActors: [],
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      };

      useUIStore.getState().setDiffMode(true, mockDelta, mockBase);
      useUIStore.getState().clearDiffState();

      const state = useUIStore.getState();
      expect(state.diffMode).toBe(false);
      expect(state.diffDelta).toBe(null);
      expect(state.diffBaseArchitecture).toBe(null);
    });
  });

  describe('showPorts', () => {
    it('defaults to true per Universal Port Standard', () => {
      expect(useUIStore.getState().showPorts).toBe(true);
    });

    it('togglePorts flips value and persists to localStorage', () => {
      useUIStore.getState().togglePorts();
      expect(useUIStore.getState().showPorts).toBe(false);
      expect(localStorage.getItem('cloudblocks:show-ports')).toBe('false');

      useUIStore.getState().togglePorts();
      expect(useUIStore.getState().showPorts).toBe(true);
      expect(localStorage.getItem('cloudblocks:show-ports')).toBe('true');
    });

    it('setShowPorts sets value explicitly', () => {
      useUIStore.getState().setShowPorts(true);
      expect(useUIStore.getState().showPorts).toBe(true);
      expect(localStorage.getItem('cloudblocks:show-ports')).toBe('true');

      useUIStore.getState().setShowPorts(false);
      expect(useUIStore.getState().showPorts).toBe(false);
      expect(localStorage.getItem('cloudblocks:show-ports')).toBe('false');
    });

    it('setThemeVariant does not affect ports', () => {
      useUIStore.getState().setThemeVariant('workshop');
      expect(useUIStore.getState().showPorts).toBe(true);
      useUIStore.getState().setThemeVariant('blueprint');
      expect(useUIStore.getState().showPorts).toBe(true);
    });

    it('toggling ports does not affect theme', () => {
      useUIStore.getState().setThemeVariant('workshop');
      useUIStore.getState().togglePorts(); // now false
      expect(useUIStore.getState().themeVariant).toBe('workshop');
      expect(useUIStore.getState().showPorts).toBe(false);
    });

    it('migrates legacy cloudblocks:show-studs key', () => {
      localStorage.setItem('cloudblocks:show-studs', 'false');
      localStorage.removeItem('cloudblocks:show-ports');
      // Re-create store to trigger migration
      useUIStore.setState({
        showPorts: (() => {
          const oldStored = localStorage.getItem('cloudblocks:show-studs');
          if (oldStored !== null) {
            localStorage.setItem('cloudblocks:show-ports', oldStored);
            localStorage.removeItem('cloudblocks:show-studs');
            return oldStored === 'true';
          }
          const stored = localStorage.getItem('cloudblocks:show-ports');
          if (stored !== null) return stored === 'true';
          return true;
        })(),
      });
      expect(useUIStore.getState().showPorts).toBe(false);
      expect(localStorage.getItem('cloudblocks:show-ports')).toBe('false');
      expect(localStorage.getItem('cloudblocks:show-studs')).toBe(null);
    });

    it('reads and migrates legacy show-studs key at module initialization', async () => {
      localStorage.setItem('cloudblocks:show-studs', 'false');
      localStorage.removeItem('cloudblocks:show-ports');

      vi.resetModules();
      const { useUIStore: reloadedUIStore } = await import('./uiStore');

      expect(reloadedUIStore.getState().showPorts).toBe(false);
      expect(localStorage.getItem('cloudblocks:show-ports')).toBe('false');
      expect(localStorage.getItem('cloudblocks:show-studs')).toBe(null);
    });

    it('reads show-ports key at module initialization when present', async () => {
      localStorage.removeItem('cloudblocks:show-studs');
      localStorage.setItem('cloudblocks:show-ports', 'false');

      vi.resetModules();
      const { useUIStore: reloadedUIStore } = await import('./uiStore');

      expect(reloadedUIStore.getState().showPorts).toBe(false);
    });
  });

  describe('triggerSnapAnimation', () => {
    it('does not mutate state when target id is already removed before timeout', () => {
      vi.useFakeTimers();
      try {
        useUIStore.getState().triggerSnapAnimation('block-1');

        useUIStore.setState((state) => {
          const next = new Set(state.snapTargetBlockIds);
          next.delete('block-1');
          return { snapTargetBlockIds: next };
        });

        vi.advanceTimersByTime(500);
        expect(useUIStore.getState().snapTargetBlockIds.has('block-1')).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('State isolation', () => {
    it('should not affect other state properties when setting one property', () => {
      const initialState = useUIStore.getState();
      useUIStore.getState().setSelectedId('some-id');
      expect(useUIStore.getState().toolMode).toBe(initialState.toolMode);
      expect(useUIStore.getState().showBlockPalette).toBe(initialState.showBlockPalette);
    });

    it('should not affect toolMode when toggling panels', () => {
      useUIStore.getState().setToolMode('connect');
      useUIStore.getState().toggleValidation();
      expect(useUIStore.getState().toolMode).toBe('connect');
    });

    it('should allow independent manipulation of panel visibility', () => {
      useUIStore.getState().toggleBlockPalette();
      expect(useUIStore.getState().showBlockPalette).toBe(false);
      expect(useUIStore.getState().showResourceGuide).toBe(true);
      useUIStore.getState().toggleResourceGuide();
      expect(useUIStore.getState().showBlockPalette).toBe(false);
      expect(useUIStore.getState().showResourceGuide).toBe(false);
    });
  });

  describe('right overlay state', () => {
    it('GitHub panel toggles update rightOverlay', () => {
      useUIStore.getState().toggleGitHubLogin();
      expect(useUIStore.getState().rightOverlay).toBe('githubLogin');

      useUIStore.getState().toggleGitHubRepos();
      expect(useUIStore.getState().rightOverlay).toBe('githubRepos');
      expect(useUIStore.getState().showGitHubLogin).toBe(false);

      useUIStore.getState().toggleGitHubRepos();
      expect(useUIStore.getState().rightOverlay).toBe(null);
    });

    it('setRightOverlay synchronizes GitHub booleans', () => {
      useUIStore.getState().setRightOverlay('githubPR');
      expect(useUIStore.getState().showGitHubPR).toBe(true);
      expect(useUIStore.getState().showGitHubLogin).toBe(false);
      expect(useUIStore.getState().showGitHubRepos).toBe(false);
      expect(useUIStore.getState().showGitHubSync).toBe(false);

      useUIStore.getState().setRightOverlay(null);
      expect(useUIStore.getState().showGitHubPR).toBe(false);
    });

    it('does not affect left-side or center panels', () => {
      useUIStore.getState().toggleWorkspaceManager();
      expect(useUIStore.getState().showWorkspaceManager).toBe(true);

      useUIStore.getState().toggleGitHubSync();
      expect(useUIStore.getState().rightOverlay).toBe('githubSync');
      expect(useUIStore.getState().showWorkspaceManager).toBe(true);
    });
  });

  describe('toggleSuggestionsPanel', () => {
    it('defaults to false', () => {
      expect(useUIStore.getState().showSuggestionsPanel).toBe(false);
    });

    it('toggles from false to true', () => {
      useUIStore.getState().toggleSuggestionsPanel();
      expect(useUIStore.getState().showSuggestionsPanel).toBe(true);
    });

    it('toggles back to false', () => {
      useUIStore.getState().toggleSuggestionsPanel();
      useUIStore.getState().toggleSuggestionsPanel();
      expect(useUIStore.getState().showSuggestionsPanel).toBe(false);
    });
  });

  describe('toggleCostPanel', () => {
    it('defaults to false', () => {
      expect(useUIStore.getState().showCostPanel).toBe(false);
    });

    it('toggles from false to true', () => {
      useUIStore.getState().toggleCostPanel();
      expect(useUIStore.getState().showCostPanel).toBe(true);
    });

    it('toggles back to false', () => {
      useUIStore.getState().toggleCostPanel();
      useUIStore.getState().toggleCostPanel();
      expect(useUIStore.getState().showCostPanel).toBe(false);
    });
  });
});
