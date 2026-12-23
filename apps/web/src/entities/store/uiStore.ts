import { create } from 'zustand';
import type { ProviderType, ResourceCategory } from '@cloudblocks/schema';
import type { EditorMode } from '../../shared/types/learning';
import type { DiffDelta } from '../../shared/types/diff';
import type { ArchitectureModel } from '@cloudblocks/schema';
import type { ComplexityLevel } from '../../shared/types';
import type { ThemeVariant } from '../../shared/tokens/themeTokens';
import type {
  PromotionChecklist,
  PromotionRecord,
  RollbackRecord,
  DeploymentVersion,
} from '../../shared/types/ops';
import type { DrawerPanelId } from '../../shared/types/drawer';
import { loadWorkspaces } from '../../shared/utils/storage';
import { CREATION_BURST_DURATION_MS } from '../connection/packetFlowTokens';

export type ToolMode = 'select' | 'connect' | 'delete';
export type InteractionState = 'idle' | 'selecting' | 'dragging' | 'placing' | 'connecting';
export type BackendStatus = 'unknown' | 'not_configured' | 'available' | 'unavailable';
export type PendingGitHubAction = 'sync' | 'pr' | 'repos' | null;
export type AppView = 'landing' | 'builder';
export type InspectorTabId = 'properties' | 'code' | 'connections';
export type LabelMode = 'compact' | 'learning' | 'inspect';
export type RightOverlayId =
  'githubLogin' | 'githubRepos' | 'githubSync' | 'githubPR' | 'diff' | null;
export interface ActivityLogEntry {
  id: string;
  ts: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}
export type { EditorMode } from '../../shared/types/learning';
export type { ComplexityLevel } from '../../shared/types';
export type { DrawerPanelId } from '../../shared/types/drawer';

/** Runtime health/status for a block — not persisted in architecture model. */
export type BlockHealthStatus = 'ok' | 'warn' | 'error';

/**
 * Block-level operational status overlay.
 * These are runtime states (not persisted in the architecture model).
 * Priority: disabled > error > warning > health > default.
 */
export interface BlockStatus {
  disabled?: boolean;
  error?: boolean;
  healthStatus?: BlockHealthStatus;
}

const PENDING_GITHUB_ACTION_KEY = 'cloudblocks_pending_github_action';
const DEFAULT_PROMOTION_CHECKLIST: PromotionChecklist = {
  stagingHealthy: false,
  ciPassed: false,
  noActiveIncidents: false,
  manualApproval: false,
};

function generatePromotionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function computeAutoLabelMode(zoom: number, currentMode: LabelMode): LabelMode {
  if (zoom < 0.55) {
    return 'compact';
  }

  if (zoom <= 0.65) {
    return currentMode === 'compact' ? 'compact' : 'learning';
  }

  if (zoom < 1.4) {
    return 'learning';
  }

  if (zoom <= 1.6) {
    return currentMode === 'inspect' ? 'inspect' : 'learning';
  }

  return 'inspect';
}

function computeEffectiveLabelMode(
  override: LabelMode | 'auto',
  zoom: number,
  currentMode: LabelMode,
): LabelMode {
  if (override !== 'auto') {
    return override;
  }

  return computeAutoLabelMode(zoom, currentMode);
}

function readPendingGitHubAction(): PendingGitHubAction {
  if (typeof window === 'undefined') {
    return null;
  }

  const raw = window.sessionStorage.getItem(PENDING_GITHUB_ACTION_KEY);
  if (raw === 'sync' || raw === 'pr' || raw === 'repos') {
    return raw;
  }

  return null;
}

function writePendingGitHubAction(action: PendingGitHubAction): void {
  if (typeof window === 'undefined') {
    return;
  }

  if (action === null) {
    window.sessionStorage.removeItem(PENDING_GITHUB_ACTION_KEY);
    return;
  }

  window.sessionStorage.setItem(PENDING_GITHUB_ACTION_KEY, action);
}

interface UIState {
  // ── App view ──
  appView: AppView;
  setAppView: (view: AppView) => void;
  goToLanding: () => void;
  goToBuilder: () => void;

  // ── Selection ──
  /** Primary selection set — supports multi-select (shift-click, lasso). */
  selectedIds: Set<string>;
  /** Backward-compat getter: returns first selected id or null. */
  selectedId: string | null;
  /** Replace entire selection with a single id (or null to clear). */
  setSelectedId: (id: string | null) => void;
  /** Add id to selection set (shift-click additive). */
  addToSelection: (id: string) => void;
  /** Remove id from selection set. */
  removeFromSelection: (id: string) => void;
  /** Toggle id in/out of selection set (shift-click toggle). */
  toggleSelection: (id: string) => void;
  /** Replace entire selection set (lasso result). */
  setSelectedIds: (ids: ReadonlySet<string> | readonly string[]) => void;
  /** Clear all selections. */
  clearSelection: () => void;

  // ── Tool mode ──
  toolMode: ToolMode;
  setToolMode: (mode: ToolMode) => void;

  activeProvider: ProviderType;
  setActiveProvider: (provider: ProviderType) => void;

  // ── Connection mode ──
  connectionSource: string | null;
  setConnectionSource: (id: string | null) => void;

  // ── Interaction state machine ──
  interactionState: InteractionState;
  startPlacing: (
    category: ResourceCategory,
    resourceName: string,
    resourceType?: string,
    subtype?: string,
  ) => void;
  startConnecting: (sourceId: string) => void;
  startDragging: () => void;
  startSelecting: () => void;
  cancelInteraction: () => void;
  completeInteraction: () => void;

  // ── Drag state ──
  draggedBlockCategory: ResourceCategory | null;
  setDraggedBlockCategory: (category: ResourceCategory | null) => void;
  draggedResourceName: string | null;
  setDraggedResourceName: (name: string | null) => void;
  draggedResourceType: string | null;
  draggedSubtype: string | null;
  cancelDrag: () => void;

  // ── Panel visibility ──
  showBlockPalette: boolean;
  toggleBlockPalette: () => void;
  showResourceGuide: boolean;
  toggleResourceGuide: () => void;
  showValidation: boolean;
  toggleValidation: () => void;
  toggleCodePreview: () => void;
  showAdvancedGeneration: boolean;
  toggleAdvancedGeneration: () => void;
  showWorkspaceManager: boolean;
  toggleWorkspaceManager: () => void;

  showGitHubLogin: boolean;
  toggleGitHubLogin: () => void;
  showGitHubRepos: boolean;
  toggleGitHubRepos: () => void;
  showGitHubSync: boolean;
  toggleGitHubSync: () => void;
  showGitHubPR: boolean;
  toggleGitHubPR: () => void;
  showSuggestionsPanel: boolean;
  toggleSuggestionsPanel: () => void;
  showCostPanel: boolean;
  toggleCostPanel: () => void;

  // ── Layout panels ──
  sidebar: { isOpen: boolean };
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  inspector: { isOpen: boolean; activeTab: InspectorTabId };
  toggleInspector: () => void;
  setInspectorOpen: (open: boolean) => void;
  setInspectorTab: (tab: InspectorTabId) => void;
  openInspectorTab: (tab: InspectorTabId) => void;

  rightOverlay: RightOverlayId;
  setRightOverlay: (overlay: RightOverlayId) => void;

  // ── Right drawer ──
  drawer: { isOpen: boolean; activePanel: DrawerPanelId | null };
  openDrawer: (panel: DrawerPanelId) => void;
  closeDrawer: () => void;
  toggleDrawer: (panel: DrawerPanelId) => void;

  // ── Activity log ──
  activityLog: ActivityLogEntry[];
  appendLog: (entry: Omit<ActivityLogEntry, 'id' | 'ts'>) => void;
  clearLog: () => void;

  backendStatus: BackendStatus;
  setBackendStatus: (status: BackendStatus) => void;

  // ── Editor mode ──
  editorMode: EditorMode;
  setEditorMode: (mode: EditorMode) => void;

  // ── Learning panels ──
  showLearningPanel: boolean;
  toggleLearningPanel: () => void;
  setShowLearningPanel: (show: boolean) => void;
  showScenarioGallery: boolean;
  toggleScenarioGallery: () => void;
  setShowScenarioGallery: (show: boolean) => void;

  // ── Diff mode ──
  diffMode: boolean;
  diffDelta: DiffDelta | null;
  diffVersion: number;
  diffBaseArchitecture: ArchitectureModel | null;
  setDiffMode: (mode: boolean, delta?: DiffDelta | null, base?: ArchitectureModel | null) => void;
  clearDiffState: () => void;

  // ── Onboarding ──
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;

  // ── Complexity ──
  complexityLevel: ComplexityLevel;

  // ── Sound preference ──
  isSoundMuted: boolean;
  toggleSound: () => void;

  themeVariant: ThemeVariant;
  setThemeVariant: (variant: ThemeVariant) => void;

  showPorts: boolean;
  togglePorts: () => void;
  setShowPorts: (show: boolean) => void;
  showMiniMap: boolean;
  toggleMiniMap: () => void;

  gridStyle: 'paper' | 'dot' | 'none';
  setGridStyle: (style: 'paper' | 'dot' | 'none') => void;

  // ── Label presentation mode ──
  labelModeOverride: LabelMode | 'auto';
  setLabelModeOverride: (mode: LabelMode | 'auto') => void;
  /** Zoom level reported by SceneCanvas, used for auto label density */
  canvasZoom: number;
  setCanvasZoom: (zoom: number) => void;
  flowFocusMode: boolean;
  toggleFlowFocusMode: () => void;
  setFlowFocusMode: (on: boolean) => void;
  fitToContentRequested: boolean;
  requestFitToContent: () => void;
  clearFitToContentRequest: () => void;
  /** Computed: the label mode that should be used for rendering */
  effectiveLabelMode: LabelMode;
  labelMode: LabelMode;
  setLabelMode: (mode: LabelMode) => void;
  cycleLabelMode: () => void;
  cycleGridStyle: () => void;
  pendingGitHubAction: PendingGitHubAction;
  setPendingGitHubAction: (action: PendingGitHubAction) => void;
  pendingLinkRepo: string | null;
  setPendingLinkRepo: (fullName: string | null) => void;

  // ── Compare review prefill ──
  compareReviewPrefill: string | null;
  setCompareReviewPrefill: (prefill: string | null) => void;
  // ── Resource self-animation ──
  upgradingBlockId: string | null;
  triggerUpgradeAnimation: (blockId: string) => void;
  // ── Connection snap animation ──
  snapTargetBlockIds: Set<string>;
  triggerSnapAnimation: (blockId: string) => void;
  connectionCreationBursts: Map<string, number>;
  triggerConnectionCreationBurst: (connectionId: string) => void;
  clearConnectionCreationBurst: (connectionId: string) => void;

  // ── Magnetic snap (connection preview proximity) ──
  magneticSnapTargetId: string | null;
  setMagneticSnapTarget: (id: string | null) => void;

  // ── Block status overlay (#1591) ──
  blockStatuses: Map<string, BlockStatus>;
  setBlockStatus: (blockId: string, status: BlockStatus) => void;
  clearBlockStatus: (blockId: string) => void;

  showPromoteDialog: boolean;
  promotionChecklist: PromotionChecklist;
  promoting: boolean;
  promotionError: string | null;
  showRollbackDialog: boolean;
  availableVersions: DeploymentVersion[];
  selectedRollbackVersion: DeploymentVersion | null;
  rollingBack: boolean;
  rollbackError: string | null;
  promotionHistory: PromotionRecord[];
  rollbackHistory: RollbackRecord[];
  showPromoteHistory: boolean;
  loadingHistory: boolean;
  togglePromoteDialog: () => void;
  setShowPromoteDialog: (show: boolean) => void;
  updateChecklist: (key: keyof PromotionChecklist, value: boolean) => void;
  resetChecklist: () => void;
  promote: (imageTag: string) => Promise<void>;
  toggleRollbackDialog: () => void;
  setShowRollbackDialog: (show: boolean) => void;
  selectRollbackVersion: (version: DeploymentVersion | null) => void;
  loadAvailableVersions: () => Promise<void>;
  rollback: (version: DeploymentVersion, reason: string) => Promise<void>;
  togglePromoteHistory: () => void;
  loadHistory: () => Promise<void>;
}

/** Keys that occupy the right-side panel slot — only one may be open. */
const RIGHT_PANEL_KEYS = [
  'showGitHubLogin',
  'showGitHubRepos',
  'showGitHubSync',
  'showGitHubPR',
  'showSuggestionsPanel',
  'showCostPanel',
] as const;

type RightPanelKey = (typeof RIGHT_PANEL_KEYS)[number];

function getDrawerState(panel: DrawerPanelId | null): UIState['drawer'] {
  return panel === null
    ? { isOpen: false, activePanel: null }
    : { isOpen: true, activePanel: panel };
}

function getInspectorDrawerPatch(
  drawer: UIState['drawer'],
  tab: InspectorTabId,
): Pick<UIState, 'drawer'> | Record<string, never> {
  if (tab === 'code') {
    return { drawer: getDrawerState('code') };
  }

  if (drawer.activePanel === 'code') {
    return { drawer: getDrawerState(null) };
  }

  return {};
}

/** Returns a partial state that closes every right panel except the given key. */
function closeOtherRightPanels(except: RightPanelKey): Partial<UIState> {
  const patch: Record<string, boolean> = {};
  for (const key of RIGHT_PANEL_KEYS) {
    if (key !== except) patch[key] = false;
  }
  return patch as Partial<UIState>;
}

export const useUIStore = create<UIState>((set, get) => {
  const _setActivePanel = (panel: DrawerPanelId | null) => {
    set({ drawer: getDrawerState(panel) });
  };

  /** Reveal properties for a new selection, unless a lesson is on screen. */
  const _showProperties = () => {
    const { drawer } = get();
    if (drawer.isOpen && drawer.activePanel === 'learning') return;
    get().openDrawer('properties');
  };

  return {
    appView: (loadWorkspaces().length > 0 ? 'builder' : 'landing') as AppView,
    setAppView: (view) => {
      set({ appView: view });
    },
    goToLanding: () => {
      set({ appView: 'landing' });
    },
    goToBuilder: () => {
      set({ appView: 'builder' });
    },

    selectedIds: new Set<string>(),
    selectedId: null,
    setSelectedId: (id) => {
      const selectedIds = id !== null ? new Set([id]) : new Set<string>();
      set({ selectedIds, selectedId: id });
      if (id !== null) {
        _showProperties();
      }
    },
    addToSelection: (id) => {
      const next = new Set(get().selectedIds);
      next.add(id);
      const selectedId = next.size > 0 ? (next.values().next().value ?? null) : null;
      set({ selectedIds: next, selectedId });
      if (next.size === 1) {
        _showProperties();
      }
    },
    removeFromSelection: (id) => {
      const next = new Set(get().selectedIds);
      next.delete(id);
      const selectedId = next.size > 0 ? (next.values().next().value ?? null) : null;
      set({ selectedIds: next, selectedId });
    },
    toggleSelection: (id) => {
      const prev = get().selectedIds;
      const next = new Set(prev);
      if (prev.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      const selectedId = next.size > 0 ? (next.values().next().value ?? null) : null;
      set({ selectedIds: next, selectedId });
      if (next.size === 1) {
        _showProperties();
      }
    },
    setSelectedIds: (ids) => {
      const next = ids instanceof Set ? new Set(ids) : new Set(ids);
      const selectedId = next.size > 0 ? (next.values().next().value ?? null) : null;
      set({ selectedIds: next, selectedId });
      if (next.size === 1) {
        _showProperties();
      }
    },
    clearSelection: () => {
      set({ selectedIds: new Set(), selectedId: null });
    },

    toolMode: 'select',
    setToolMode: (mode) =>
      set((s) => ({
        toolMode: mode,
        connectionSource: null,
        magneticSnapTargetId: null,
        interactionState: s.interactionState === 'connecting' ? 'idle' : s.interactionState,
      })),

    activeProvider: 'azure',
    setActiveProvider: (provider) => set({ activeProvider: provider }),

    connectionSource: null,
    setConnectionSource: (id) => set({ connectionSource: id }),

    interactionState: 'idle',

    startPlacing: (category, resourceName, resourceType, subtype) =>
      set({
        interactionState: 'placing',
        draggedBlockCategory: category,
        draggedResourceName: resourceName,
        draggedResourceType: resourceType ?? null,
        draggedSubtype: subtype ?? null,
        toolMode: 'select',
        connectionSource: null,
      }),

    startConnecting: (sourceId) =>
      set({
        interactionState: 'connecting',
        connectionSource: sourceId,
        toolMode: 'connect',
        draggedBlockCategory: null,
        draggedResourceName: null,
      }),

    startDragging: () =>
      set({
        interactionState: 'dragging',
      }),

    startSelecting: () =>
      set({
        interactionState: 'selecting',
      }),

    cancelInteraction: () =>
      set({
        interactionState: 'idle',
        connectionSource: null,
        draggedBlockCategory: null,
        draggedResourceName: null,
        draggedResourceType: null,
        draggedSubtype: null,
        magneticSnapTargetId: null,
      }),

    completeInteraction: () =>
      set({
        interactionState: 'idle',
        connectionSource: null,
        draggedBlockCategory: null,
        draggedResourceName: null,
        draggedResourceType: null,
        draggedSubtype: null,
        magneticSnapTargetId: null,
      }),

    draggedBlockCategory: null,
    setDraggedBlockCategory: (category) => set({ draggedBlockCategory: category }),
    draggedResourceName: null,
    setDraggedResourceName: (name) => set({ draggedResourceName: name }),
    draggedResourceType: null,
    draggedSubtype: null,
    cancelDrag: () =>
      set({
        draggedBlockCategory: null,
        draggedResourceName: null,
        draggedResourceType: null,
        draggedSubtype: null,
      }),

    showBlockPalette: true,
    toggleBlockPalette: () => set((s) => ({ showBlockPalette: !s.showBlockPalette })),

    showResourceGuide: true,
    toggleResourceGuide: () => set((s) => ({ showResourceGuide: !s.showResourceGuide })),

    showValidation: false,
    toggleValidation: () =>
      set((s) => ({
        showValidation: !s.showValidation,
        ...(!s.showValidation ? { drawer: getDrawerState('validation') } : {}),
      })),

    toggleCodePreview: () => {
      const isCodePanelActive = get().drawer.activePanel === 'code';

      set((s) => ({
        inspector: isCodePanelActive
          ? { ...s.inspector, activeTab: 'properties' }
          : { isOpen: true, activeTab: 'code' },
        drawer: getDrawerState(isCodePanelActive ? null : 'code'),
      }));
    },

    showAdvancedGeneration: false,
    toggleAdvancedGeneration: () =>
      set((s) => ({ showAdvancedGeneration: !s.showAdvancedGeneration })),

    rightOverlay: null,
    setRightOverlay: (overlay) =>
      set({
        rightOverlay: overlay,
        showGitHubLogin: overlay === 'githubLogin',
        showGitHubRepos: overlay === 'githubRepos',
        showGitHubSync: overlay === 'githubSync',
        showGitHubPR: overlay === 'githubPR',
      }),

    showWorkspaceManager: false,
    toggleWorkspaceManager: () => set((s) => ({ showWorkspaceManager: !s.showWorkspaceManager })),

    showGitHubLogin: false,
    toggleGitHubLogin: () =>
      set((s) => ({
        showGitHubLogin: !s.showGitHubLogin,
        showGitHubRepos: false,
        showGitHubSync: false,
        showGitHubPR: false,
        rightOverlay: s.showGitHubLogin ? null : 'githubLogin',
      })),

    showGitHubRepos: false,
    toggleGitHubRepos: () =>
      set((s) => ({
        showGitHubRepos: !s.showGitHubRepos,
        showGitHubLogin: false,
        showGitHubSync: false,
        showGitHubPR: false,
        rightOverlay: s.showGitHubRepos ? null : 'githubRepos',
      })),

    showGitHubSync: false,
    toggleGitHubSync: () =>
      set((s) => ({
        showGitHubSync: !s.showGitHubSync,
        showGitHubLogin: false,
        showGitHubRepos: false,
        showGitHubPR: false,
        rightOverlay: s.showGitHubSync ? null : 'githubSync',
      })),

    showGitHubPR: false,
    toggleGitHubPR: () =>
      set((s) => ({
        showGitHubPR: !s.showGitHubPR,
        showGitHubLogin: false,
        showGitHubRepos: false,
        showGitHubSync: false,
        rightOverlay: s.showGitHubPR ? null : 'githubPR',
      })),

    showSuggestionsPanel: false,
    toggleSuggestionsPanel: () =>
      set((s) => ({
        showSuggestionsPanel: !s.showSuggestionsPanel,
        ...(!s.showSuggestionsPanel ? closeOtherRightPanels('showSuggestionsPanel') : {}),
        ...(!s.showSuggestionsPanel ? { rightOverlay: null } : {}),
      })),

    showCostPanel: false,
    toggleCostPanel: () =>
      set((s) => ({
        showCostPanel: !s.showCostPanel,
        ...(!s.showCostPanel ? closeOtherRightPanels('showCostPanel') : {}),
        ...(!s.showCostPanel ? { rightOverlay: null } : {}),
      })),

    sidebar: { isOpen: true },
    toggleSidebar: () => set((s) => ({ sidebar: { isOpen: !s.sidebar.isOpen } })),
    setSidebarOpen: (open) => set({ sidebar: { isOpen: open } }),

    inspector: { isOpen: true, activeTab: 'properties' },
    toggleInspector: () =>
      set((s) => ({ inspector: { ...s.inspector, isOpen: !s.inspector.isOpen } })),
    setInspectorOpen: (open) => set((s) => ({ inspector: { ...s.inspector, isOpen: open } })),
    setInspectorTab: (tab) =>
      set((s) => ({
        inspector: { ...s.inspector, activeTab: tab },
        ...getInspectorDrawerPatch(s.drawer, tab),
      })),
    openInspectorTab: (tab) =>
      set((s) => ({
        inspector: { isOpen: true, activeTab: tab },
        ...getInspectorDrawerPatch(s.drawer, tab),
      })),

    // ── Right drawer ──
    drawer: { isOpen: false, activePanel: null },
    openDrawer: (panel) => _setActivePanel(panel),
    closeDrawer: () => _setActivePanel(null),
    toggleDrawer: (panel) => {
      const { drawer } = get();
      _setActivePanel(drawer.isOpen && drawer.activePanel === panel ? null : panel);
    },

    activityLog: [],
    appendLog: (entry) =>
      set((s) => {
        const newEntry: ActivityLogEntry = {
          id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
          ts: new Date().toISOString(),
          ...entry,
        };
        const log = [...s.activityLog, newEntry];
        return { activityLog: log.length > 200 ? log.slice(-200) : log };
      }),
    clearLog: () => set({ activityLog: [] }),

    backendStatus: 'unknown',
    setBackendStatus: (status) => set({ backendStatus: status }),

    editorMode: 'build',
    setEditorMode: (mode) => set({ editorMode: mode }),

    showLearningPanel: false,
    toggleLearningPanel: () => set((s) => ({ showLearningPanel: !s.showLearningPanel })),
    setShowLearningPanel: (show) => set({ showLearningPanel: show }),
    showScenarioGallery: false,
    toggleScenarioGallery: () => set((s) => ({ showScenarioGallery: !s.showScenarioGallery })),
    setShowScenarioGallery: (show) => set({ showScenarioGallery: show }),

    diffMode: false,
    diffDelta: null,
    diffVersion: 0,
    diffBaseArchitecture: null,
    setDiffMode: (mode, delta, base) =>
      set((s) => ({
        diffMode: mode,
        diffDelta: delta ?? null,
        diffBaseArchitecture: base ?? null,
        diffVersion: s.diffVersion + 1,
      })),
    clearDiffState: () =>
      set({
        diffMode: false,
        diffDelta: null,
        diffBaseArchitecture: null,
      }),

    isSoundMuted: true,
    toggleSound: () => set((s) => ({ isSoundMuted: !s.isSoundMuted })),

    themeVariant: (localStorage.getItem('cloudblocks:theme-variant') as ThemeVariant) || 'workshop',
    setThemeVariant: (variant) => {
      localStorage.setItem('cloudblocks:theme-variant', variant);
      // Ports are always shown — theme does not affect port visibility
      set({ themeVariant: variant });
    },

    showPorts: (() => {
      // Migration: support old localStorage key 'cloudblocks:show-studs'
      const oldStored = localStorage.getItem('cloudblocks:show-studs');
      if (oldStored !== null) {
        localStorage.setItem('cloudblocks:show-ports', oldStored);
        localStorage.removeItem('cloudblocks:show-studs');
        return oldStored === 'true';
      }
      const stored = localStorage.getItem('cloudblocks:show-ports');
      if (stored !== null) return stored === 'true';
      // Default to true: all blocks render port grids
      return true;
    })(),
    togglePorts: () =>
      set((s) => {
        const next = !s.showPorts;
        localStorage.setItem('cloudblocks:show-ports', String(next));
        return { showPorts: next };
      }),
    setShowPorts: (show) => {
      localStorage.setItem('cloudblocks:show-ports', String(show));
      set({ showPorts: show });
    },
    showMiniMap: (() => {
      const stored = localStorage.getItem('cloudblocks:show-minimap');
      if (stored !== null) return stored === 'true';
      return false;
    })(),
    toggleMiniMap: () =>
      set((s) => {
        const next = !s.showMiniMap;
        localStorage.setItem('cloudblocks:show-minimap', String(next));
        return { showMiniMap: next };
      }),

    gridStyle:
      (localStorage.getItem('cloudblocks:grid-style') as 'paper' | 'dot' | 'none') || 'paper',
    setGridStyle: (style) => {
      localStorage.setItem('cloudblocks:grid-style', style);
      set({ gridStyle: style });
    },
    cycleGridStyle: () =>
      set((s) => {
        const order: Array<'paper' | 'dot' | 'none'> = ['paper', 'dot', 'none'];
        const next = order[(order.indexOf(s.gridStyle) + 1) % order.length];
        localStorage.setItem('cloudblocks:grid-style', next);
        return { gridStyle: next };
      }),

    pendingGitHubAction: readPendingGitHubAction(),
    setPendingGitHubAction: (action) => {
      writePendingGitHubAction(action);
      set({ pendingGitHubAction: action });
    },
    pendingLinkRepo: null,
    setPendingLinkRepo: (fullName) => set({ pendingLinkRepo: fullName }),

    compareReviewPrefill: null,
    setCompareReviewPrefill: (prefill) => set({ compareReviewPrefill: prefill }),

    showOnboarding: !localStorage.getItem('cloudblocks:onboarding-completed'),
    setShowOnboarding: (show) => set({ showOnboarding: show }),

    complexityLevel: 'beginner',

    upgradingBlockId: null,
    triggerUpgradeAnimation: (blockId) => {
      set({ upgradingBlockId: blockId });
      setTimeout(() => {
        set((s) => (s.upgradingBlockId === blockId ? { upgradingBlockId: null } : s));
      }, 1600);
    },

    snapTargetBlockIds: new Set<string>(),
    triggerSnapAnimation: (blockId) => {
      set((s) => {
        const next = new Set(s.snapTargetBlockIds);
        next.add(blockId);
        return { snapTargetBlockIds: next };
      });
      setTimeout(() => {
        set((s) => {
          if (!s.snapTargetBlockIds.has(blockId)) return s;
          const next = new Set(s.snapTargetBlockIds);
          next.delete(blockId);
          return { snapTargetBlockIds: next };
        });
      }, 500);
    },

    connectionCreationBursts: new Map<string, number>(),
    triggerConnectionCreationBurst: (connectionId) => {
      set((s) => {
        const next = new Map(s.connectionCreationBursts);
        next.set(connectionId, Date.now() + CREATION_BURST_DURATION_MS);
        return { connectionCreationBursts: next };
      });
    },
    clearConnectionCreationBurst: (connectionId) => {
      set((s) => {
        if (!s.connectionCreationBursts.has(connectionId)) {
          return s;
        }

        const next = new Map(s.connectionCreationBursts);
        next.delete(connectionId);
        return { connectionCreationBursts: next };
      });
    },

    magneticSnapTargetId: null,
    setMagneticSnapTarget: (id) => set({ magneticSnapTargetId: id }),

    labelModeOverride: 'auto',
    canvasZoom: 0.85,
    effectiveLabelMode: computeAutoLabelMode(0.85, 'learning'),
    labelMode: computeAutoLabelMode(0.85, 'learning'),
    setLabelModeOverride: (mode) =>
      set((s) => {
        const effectiveLabelMode = computeEffectiveLabelMode(
          mode,
          s.canvasZoom,
          s.effectiveLabelMode,
        );
        return {
          labelModeOverride: mode,
          effectiveLabelMode,
          labelMode: effectiveLabelMode,
        };
      }),
    setCanvasZoom: (zoom) =>
      set((s) => {
        const effectiveLabelMode = computeEffectiveLabelMode(
          s.labelModeOverride,
          zoom,
          s.effectiveLabelMode,
        );
        return {
          canvasZoom: zoom,
          effectiveLabelMode,
          labelMode: effectiveLabelMode,
        };
      }),
    flowFocusMode: false,
    toggleFlowFocusMode: () => set((s) => ({ flowFocusMode: !s.flowFocusMode })),
    setFlowFocusMode: (on) => set({ flowFocusMode: on }),
    fitToContentRequested: false,
    requestFitToContent: () => set({ fitToContentRequested: true }),
    clearFitToContentRequest: () => set({ fitToContentRequested: false }),
    setLabelMode: (mode) =>
      set({
        labelModeOverride: mode,
        effectiveLabelMode: mode,
        labelMode: mode,
      }),
    cycleLabelMode: () => {
      const order: Array<LabelMode | 'auto'> = ['auto', 'compact', 'learning', 'inspect'];
      const current = get().labelModeOverride;
      const next = order[(order.indexOf(current) + 1) % order.length];
      set((s) => {
        const effectiveLabelMode = computeEffectiveLabelMode(
          next,
          s.canvasZoom,
          s.effectiveLabelMode,
        );
        return {
          labelModeOverride: next,
          effectiveLabelMode,
          labelMode: effectiveLabelMode,
        };
      });
    },

    // ── Block status overlay (#1591) ──
    blockStatuses: new Map<string, BlockStatus>(),
    setBlockStatus: (blockId, status) => {
      set((s) => {
        const next = new Map(s.blockStatuses);
        next.set(blockId, { ...next.get(blockId), ...status });
        return { blockStatuses: next };
      });
    },
    clearBlockStatus: (blockId) => {
      set((s) => {
        const next = new Map(s.blockStatuses);
        next.delete(blockId);
        return { blockStatuses: next };
      });
    },

    showPromoteDialog: false,
    promotionChecklist: { ...DEFAULT_PROMOTION_CHECKLIST },
    promoting: false,
    promotionError: null,
    showRollbackDialog: false,
    availableVersions: [],
    selectedRollbackVersion: null,
    rollingBack: false,
    rollbackError: null,
    promotionHistory: [],
    rollbackHistory: [],
    showPromoteHistory: false,
    loadingHistory: false,
    togglePromoteDialog: () => set((s) => ({ showPromoteDialog: !s.showPromoteDialog })),
    setShowPromoteDialog: (show) => set({ showPromoteDialog: show }),
    updateChecklist: (key, value) =>
      set((s) => ({
        promotionChecklist: { ...s.promotionChecklist, [key]: value },
      })),
    resetChecklist: () => set({ promotionChecklist: { ...DEFAULT_PROMOTION_CHECKLIST } }),
    promote: async (imageTag) => {
      set({ promoting: true, promotionError: null });
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const record: PromotionRecord = {
          id: generatePromotionId(),
          fromEnvironment: 'staging',
          toEnvironment: 'production',
          imageTag,
          commitSha: 'abc1234',
          commitMessage: `Promote ${imageTag} to production`,
          promotedBy: 'current-user',
          promotedAt: new Date().toISOString(),
          status: 'success',
        };
        set((s) => ({
          promoting: false,
          promotionHistory: [record, ...s.promotionHistory],
          promotionChecklist: { ...DEFAULT_PROMOTION_CHECKLIST },
          showPromoteDialog: false,
        }));
      } catch {
        set({ promoting: false, promotionError: 'Promotion failed. Please try again.' });
      }
    },
    toggleRollbackDialog: () => set((s) => ({ showRollbackDialog: !s.showRollbackDialog })),
    setShowRollbackDialog: (show) => set({ showRollbackDialog: show }),
    selectRollbackVersion: (version) => set({ selectedRollbackVersion: version }),
    loadAvailableVersions: async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const versions: DeploymentVersion[] = [
          {
            imageTag: 'v1.4.2-sha-e3f9a01',
            commitSha: 'e3f9a01',
            commitMessage: 'fix: resolve memory leak in worker pool',
            deployedAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
            environment: 'production',
          },
          {
            imageTag: 'v1.4.1-sha-b7c2d44',
            commitSha: 'b7c2d44',
            commitMessage: 'feat: add rate limiting to API gateway',
            deployedAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
            environment: 'production',
          },
          {
            imageTag: 'v1.4.0-sha-91a8f33',
            commitSha: '91a8f33',
            commitMessage: 'feat: implement batch processing endpoint',
            deployedAt: new Date(Date.now() - 72 * 3600_000).toISOString(),
            environment: 'production',
          },
          {
            imageTag: 'v1.3.9-sha-4de56cc',
            commitSha: '4de56cc',
            commitMessage: 'fix: correct timezone handling in scheduler',
            deployedAt: new Date(Date.now() - 168 * 3600_000).toISOString(),
            environment: 'production',
          },
          {
            imageTag: 'v1.3.8-sha-f0a12bb',
            commitSha: 'f0a12bb',
            commitMessage: 'chore: upgrade database driver to v3.2',
            deployedAt: new Date(Date.now() - 336 * 3600_000).toISOString(),
            environment: 'production',
          },
        ];
        set({ availableVersions: versions });
      } catch {
        set({ rollbackError: 'Failed to load available versions.' });
      }
    },
    rollback: async (version, reason) => {
      set({ rollingBack: true, rollbackError: null });
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const record: RollbackRecord = {
          id: generatePromotionId(),
          environment: 'production',
          fromImageTag: 'v1.4.3-sha-abc1234',
          toImageTag: version.imageTag,
          reason,
          rolledBackBy: 'current-user',
          rolledBackAt: new Date().toISOString(),
          status: 'success',
        };
        set((s) => ({
          rollingBack: false,
          rollbackHistory: [record, ...s.rollbackHistory],
          selectedRollbackVersion: null,
          showRollbackDialog: false,
        }));
      } catch {
        set({ rollingBack: false, rollbackError: 'Rollback failed. Please try again.' });
      }
    },
    togglePromoteHistory: () => set((s) => ({ showPromoteHistory: !s.showPromoteHistory })),
    loadHistory: async () => {
      set({ loadingHistory: true });
      try {
        await new Promise((resolve) => setTimeout(resolve, 500));
        const promotions: PromotionRecord[] = [
          {
            id: 'hist-p1',
            fromEnvironment: 'staging',
            toEnvironment: 'production',
            imageTag: 'v1.4.3-sha-abc1234',
            commitSha: 'abc1234',
            commitMessage: 'feat: add dashboard widgets',
            promotedBy: 'alice',
            promotedAt: new Date(Date.now() - 3600_000).toISOString(),
            status: 'success',
          },
          {
            id: 'hist-p2',
            fromEnvironment: 'staging',
            toEnvironment: 'production',
            imageTag: 'v1.4.2-sha-e3f9a01',
            commitSha: 'e3f9a01',
            commitMessage: 'fix: resolve memory leak in worker pool',
            promotedBy: 'bob',
            promotedAt: new Date(Date.now() - 86400_000).toISOString(),
            status: 'success',
          },
          {
            id: 'hist-p3',
            fromEnvironment: 'staging',
            toEnvironment: 'production',
            imageTag: 'v1.4.1-sha-b7c2d44',
            commitSha: 'b7c2d44',
            commitMessage: 'feat: add rate limiting to API gateway',
            promotedBy: 'alice',
            promotedAt: new Date(Date.now() - 172800_000).toISOString(),
            status: 'failed',
          },
        ];
        const rollbacks: RollbackRecord[] = [
          {
            id: 'hist-r1',
            environment: 'production',
            fromImageTag: 'v1.4.1-sha-b7c2d44',
            toImageTag: 'v1.4.0-sha-91a8f33',
            reason: 'Rate limiter caused 502 errors under load',
            rolledBackBy: 'bob',
            rolledBackAt: new Date(Date.now() - 162000_000).toISOString(),
            status: 'success',
          },
          {
            id: 'hist-r2',
            environment: 'production',
            fromImageTag: 'v1.3.5-sha-dd00ee1',
            toImageTag: 'v1.3.4-sha-cc99ff2',
            reason: 'Database migration timeout in production',
            rolledBackBy: 'alice',
            rolledBackAt: new Date(Date.now() - 604800_000).toISOString(),
            status: 'success',
          },
        ];
        set({ promotionHistory: promotions, rollbackHistory: rollbacks, loadingHistory: false });
      } catch {
        set({ loadingHistory: false });
      }
    },
  };
});

// One-time cleanup of legacy persona localStorage key
if (typeof window !== 'undefined') {
  localStorage.removeItem('cloudblocks:persona');
}
