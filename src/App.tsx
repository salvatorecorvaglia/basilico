/* ═══════════════════════════════════════════════════════
   Basilico — App Root Component
   Layout assembly with tab management
   ═══════════════════════════════════════════════════════ */

import React, { lazy, Suspense, useEffect } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { CommandPalette } from "./components/command-palette/CommandPalette";
import { CommitDetail } from "./components/graph/CommitDetail";
import { CommitList } from "./components/graph/CommitList";
import { ResetModal } from "./components/graph/ResetModal";
import { ConflictBanner } from "./components/layout/ConflictBanner";
import { PanelErrorBoundary } from "./components/layout/PanelErrorBoundary";
import { Sidebar } from "./components/layout/Sidebar";
import { StatusBar } from "./components/layout/StatusBar";
import { TabBar } from "./components/layout/TabBar";
import { Toolbar } from "./components/layout/Toolbar";
import { StagingArea } from "./components/staging/StagingArea";
import { WelcomeScreen } from "./components/WelcomeScreen";

// Lazy load Monaco Editor components to reduce initial bundle footprint
const DiffView = lazy(() =>
  import("./components/diff/DiffView").then((m) => ({ default: m.DiffView })),
);
const BlameView = lazy(() =>
  import("./components/blame/BlameView").then((m) => ({
    default: m.BlameView,
  })),
);
const FileHistory = lazy(() =>
  import("./components/history/FileHistory").then((m) => ({
    default: m.FileHistory,
  })),
);
const CompareView = lazy(() =>
  import("./components/compare/CompareView").then((m) => ({
    default: m.CompareView,
  })),
);
const FileViewerModal = lazy(() =>
  import("./components/graph/FileViewerModal").then((m) => ({
    default: m.FileViewerModal,
  })),
);
const MergeEditor = lazy(() =>
  import("./components/staging/MergeEditor").then((m) => ({
    default: m.MergeEditor,
  })),
);
const StashInspector = lazy(() =>
  import("./components/staging/StashInspector").then((m) => ({
    default: m.StashInspector,
  })),
);

// Rarely-opened screens, each reached only by an explicit user action, so
// they do not belong in the startup chunk. ViewRouter already sits inside a
// Suspense boundary; SettingsModal gets its own below.
const BisectWizard = lazy(() =>
  import("./components/bisect/BisectWizard").then((m) => ({
    default: m.BisectWizard,
  })),
);
const RebaseEditor = lazy(() =>
  import("./components/rebase/RebaseEditor").then((m) => ({
    default: m.RebaseEditor,
  })),
);
const ReflogInspector = lazy(() =>
  import("./components/reflog/ReflogInspector").then((m) => ({
    default: m.ReflogInspector,
  })),
);
const RepoSearch = lazy(() =>
  import("./components/search/RepoSearch").then((m) => ({
    default: m.RepoSearch,
  })),
);
const SettingsModal = lazy(() =>
  import("./components/settings/SettingsModal").then((m) => ({
    default: m.SettingsModal,
  })),
);

import { useShallow } from "zustand/react/shallow";
import { ConfirmModal } from "./components/layout/ConfirmModal";
import { GitPromptHost } from "./components/layout/GitPromptHost";
import { NetworkProgress } from "./components/layout/NetworkProgress";
import { NotificationToast } from "./components/layout/NotificationToast";
import { PromptModal } from "./components/layout/PromptModal";
import { UpdaterToast } from "./components/layout/UpdaterToast";
import { useOpenRepositoryDialog } from "./hooks/use-open-repository-dialog";
import { useRepositorySession } from "./hooks/use-repository-session";
import { useUpdater } from "./hooks/use-updater";
import { matchesShortcut } from "./lib/shortcuts";
import { useRepoStore } from "./store/repo-store";
import { useUIStore } from "./store/ui-store";
import "./App.css";
import { reportError } from "./lib/git-error";
import type { ActiveView } from "./lib/git-types";

interface ViewRouterProps {
  activeView: ActiveView;
}

const ViewRouter = React.memo(function ViewRouter({
  activeView,
}: ViewRouterProps) {
  switch (activeView) {
    case "graph":
      return (
        <Group orientation="vertical">
          {/* Commit List */}
          <Panel id="graph" defaultSize="60%" minSize="30%">
            <CommitList />
          </Panel>

          <Separator className="resize-handle resize-handle-vertical" />

          {/* Commit Detail */}
          <Panel id="detail" defaultSize="40%" minSize="15%">
            <CommitDetail />
          </Panel>
        </Group>
      );
    case "staging":
      return (
        <Group orientation="horizontal">
          {/* Staging area */}
          <Panel id="staging-panel" defaultSize="320px" minSize="280px">
            <StagingArea />
          </Panel>

          <Separator className="resize-handle resize-handle-horizontal" />

          {/* Diff viewer */}
          <Panel id="diff-panel" defaultSize="70%" minSize="240px">
            <PanelErrorBoundary>
              <DiffView />
            </PanelErrorBoundary>
          </Panel>
        </Group>
      );
    case "blame":
      return (
        <PanelErrorBoundary>
          <BlameView />
        </PanelErrorBoundary>
      );
    case "history":
      return (
        <PanelErrorBoundary>
          <FileHistory />
        </PanelErrorBoundary>
      );
    case "search":
      return <RepoSearch />;
    case "rebase":
      return <RebaseEditor />;
    case "bisect":
      return <BisectWizard />;
    case "compare":
      return (
        <PanelErrorBoundary>
          <CompareView />
        </PanelErrorBoundary>
      );
    case "conflict-resolver":
      return (
        <PanelErrorBoundary>
          <MergeEditor />
        </PanelErrorBoundary>
      );
    case "stash-inspector":
      return (
        <PanelErrorBoundary>
          <StashInspector />
        </PanelErrorBoundary>
      );
    case "reflog":
      return (
        <PanelErrorBoundary>
          <ReflogInspector />
        </PanelErrorBoundary>
      );
    default: {
      // Every view is handled above. Assigning to `never` makes adding a
      // view to `ActiveView` without a case here a compile error, rather than
      // the "under construction" screen this used to render for it.
      const unhandled: never = activeView;
      void unhandled;
      return null;
    }
  }
});

function App() {
  // Check for updates (production only)
  useUpdater();

  const { tabs, activeTabId, settings, refreshAll } = useRepoStore(
    useShallow((s) => ({
      tabs: s.tabs,
      activeTabId: s.activeTabId,
      settings: s.settings,
      refreshAll: s.refreshAll,
    })),
  );
  const {
    sidebarVisible,
    activeView,
    fileViewerOpen,
    settingsOpen,
    toggleSettings,
    toggleCommandPalette,
    setActiveView,
    addNotification,
  } = useUIStore(
    useShallow((s) => ({
      sidebarVisible: s.sidebarVisible,
      activeView: s.activeView,
      fileViewerOpen: s.fileViewerOpen,
      settingsOpen: s.settingsOpen,
      toggleSettings: s.toggleSettings,
      toggleCommandPalette: s.toggleCommandPalette,
      setActiveView: s.setActiveView,
      addNotification: s.addNotification,
    })),
  );

  const [compact, setCompact] = React.useState(
    () => window.matchMedia("(max-width: 900px)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 900px)");
    const update = () => setCompact(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useRepositorySession();

  // Open repository via file dialog (the Cmd/Ctrl+O shortcut)
  const handleOpenRepo = useOpenRepositoryDialog();

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInputFocused =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest(".monaco-editor"));

      const shortcuts = settings?.keyboardShortcuts;

      // Command palette — always global (works even in input fields)
      const cmdPaletteShortcut =
        shortcuts?.commandPalette || "CmdOrCtrl+Shift+P";
      if (matchesShortcut(e, cmdPaletteShortcut)) {
        e.preventDefault();
        toggleCommandPalette();
        return;
      }

      // Open repo — always global
      if (matchesShortcut(e, "CmdOrCtrl+o")) {
        e.preventDefault();
        handleOpenRepo();
        return;
      }

      // All remaining shortcuts respect input focus
      if (isInputFocused) return;

      const openSettingsShortcut = shortcuts?.openSettings || "CmdOrCtrl+,";
      if (matchesShortcut(e, openSettingsShortcut)) {
        e.preventDefault();
        toggleSettings();
      } else if (matchesShortcut(e, shortcuts?.search || "CmdOrCtrl+F")) {
        e.preventDefault();
        setActiveView("search");
      } else if (
        matchesShortcut(e, shortcuts?.staging || "CmdOrCtrl+Shift+S")
      ) {
        e.preventDefault();
        setActiveView("staging");
      } else if (matchesShortcut(e, shortcuts?.refresh || "CmdOrCtrl+R")) {
        e.preventDefault();
        refreshAll()
          .then(() =>
            addNotification({
              type: "success",
              message: "Repository refreshed successfully",
            }),
          )
          .catch((err) => reportError(err, "Refresh failed"));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    settings,
    toggleSettings,
    toggleCommandPalette,
    setActiveView,
    refreshAll,
    addNotification,
    handleOpenRepo,
  ]);

  const hasOpenRepo = tabs.length > 0 && activeTabId;

  return (
    <div className="app">
      {/* Notifications */}
      <NotificationToast />
      <NetworkProgress />
      <GitPromptHost />
      <UpdaterToast />

      {/* Global prompts/confirms */}
      <PromptModal />
      <ConfirmModal />

      {/* Tab Bar */}
      <TabBar />

      {/* Command Palette Overlay */}
      <CommandPalette />

      {/* Settings Modal — gated on `settingsOpen` for the same reason as the
          file viewer below: a lazy component is loaded when it is rendered,
          so rendering it unconditionally fetched its chunk at startup. */}
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal />
        </Suspense>
      )}

      {/* Reset Modal */}
      <ResetModal />

      {/* File Viewer Modal
          Gated on `fileViewerOpen` rather than rendered unconditionally.
          React.lazy fires its import when the component is *rendered*, not when
          it becomes visible, and FileViewerModal's own `return null` guard is
          inside the component — so rendering it always meant its chunk, and the
          2.6 MB monaco-setup chunk it imports, were fetched on first paint.
          That silently defeated every React.lazy boundary below, and the work
          documented in main.tsx and monaco-setup.ts. */}
      {fileViewerOpen && (
        <Suspense fallback={null}>
          <PanelErrorBoundary>
            <FileViewerModal />
          </PanelErrorBoundary>
        </Suspense>
      )}

      {hasOpenRepo ? (
        <>
          {/* Toolbar */}
          <Toolbar />

          {/* Conflict Alert Banner */}
          <ConflictBanner />

          {/* Main Content */}
          <div
            className="app-content"
            id="repository-panel"
            role="tabpanel"
            aria-labelledby="selected-repository-tab"
          >
            {compact && sidebarVisible && (
              <details className="compact-repository-sidebar">
                <summary>Repository navigation</summary>
                <Sidebar />
              </details>
            )}
            <Group orientation="horizontal">
              {/* Sidebar */}
              {sidebarVisible && !compact && (
                <>
                  <Panel
                    id="sidebar"
                    defaultSize="240px"
                    minSize="180px"
                    maxSize="360px"
                  >
                    <Sidebar />
                  </Panel>
                  <Separator className="resize-handle resize-handle-horizontal" />
                </>
              )}

              {/* Center Panel (depends on activeView) */}
              <Panel id="center" minSize="540px">
                <Suspense
                  fallback={<div className="view-loading">Loading view...</div>}
                >
                  <ViewRouter activeView={activeView} />
                </Suspense>
              </Panel>
            </Group>
          </div>

          {/* Status Bar */}
          <StatusBar />
        </>
      ) : (
        <WelcomeScreen />
      )}
    </div>
  );
}

export default App;
