import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  taskDetailId: string | null;
  openTaskDetail: (taskId: string) => void;
  closeTaskDetail: () => void;

  projectDetailId: string | null;
  openProjectDetail: (projectId: string) => void;
  closeProjectDetail: () => void;

  resourceDetailId: string | null;
  openResourceDetail: (resourceId: string) => void;
  closeResourceDetail: () => void;

  quickCaptureOpen: boolean;
  setQuickCaptureOpen: (open: boolean) => void;

  // App-wide create dialogs, opened from the + menus (bottom bar, sidebar, Quick Capture)
  createDialog: "task" | "project" | "resource" | null;
  setCreateDialog: (dialog: "task" | "project" | "resource" | null) => void;

  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;

  processInboxItemId: string | null;
  openProcessModal: (inboxItemId: string) => void;
  closeProcessModal: () => void;

  // Sidebar area sections the user folded away, keyed by lower-cased section name. Persisted.
  collapsedSections: Record<string, boolean>;
  toggleSection: (key: string) => void;

  // Desktop sidebar shrunk to an icon strip. Persisted.
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
  // Mobile nav drawer (below lg). The desktop sidebar has its own `sidebarCollapsed`.
  sidebarOpen: false,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  taskDetailId: null,
  openTaskDetail: (taskId) => set({ taskDetailId: taskId }),
  closeTaskDetail: () => set({ taskDetailId: null }),

  projectDetailId: null,
  openProjectDetail: (projectId) => set({ projectDetailId: projectId }),
  closeProjectDetail: () => set({ projectDetailId: null }),

  resourceDetailId: null,
  openResourceDetail: (resourceId) => set({ resourceDetailId: resourceId }),
  closeResourceDetail: () => set({ resourceDetailId: null }),

  quickCaptureOpen: false,
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),

  createDialog: null,
  setCreateDialog: (dialog) => set({ createDialog: dialog }),

  paletteOpen: false,
  setPaletteOpen: (open) => set({ paletteOpen: open }),

  processInboxItemId: null,
  openProcessModal: (inboxItemId) => set({ processInboxItemId: inboxItemId }),
  closeProcessModal: () => set({ processInboxItemId: null }),

  collapsedSections: {},
  toggleSection: (key) =>
    set((state) => ({ collapsedSections: { ...state.collapsedSections, [key]: !state.collapsedSections[key] } })),

  sidebarCollapsed: false,
  toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    }),
    {
      name: "mogoj.ui",
      // Only the sidebar's shape survives a reload; dialogs and drawers always start closed.
      partialize: (state) => ({ collapsedSections: state.collapsedSections, sidebarCollapsed: state.sidebarCollapsed }),
      // Rehydrated by the (app) layout while auth loads, before the sidebar is on screen, so server and first client render match.
      skipHydration: true,
    },
  ),
);
