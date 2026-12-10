import Editor from "@monaco-editor/react";
import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { conflictSideLabels } from "../../lib/repo-state";
import * as commands from "../../lib/tauri-commands";
import { useDarkMode } from "../../lib/use-dark-mode";
import { getLanguageFromPath } from "../../lib/utils";
import { useRepoStore } from "../../store/repo-store";
import { useUIStore } from "../../store/ui-store";
import "./MergeEditor.css";
import {
  hasConflictMarkers,
  parseConflictBlocks,
} from "../../lib/conflict-blocks";
import { GitCommandError, reportError } from "../../lib/git-error";
// Registers the bundled Monaco + workers; keeps it off the startup chunk.
import { disposeModelsOnUnmount } from "../../lib/monaco-setup";

export function MergeEditor() {
  const isDark = useDarkMode();
  const sides = conflictSideLabels(
    useRepoStore((state) => state.status?.state),
  );
  const {
    activeConflictedPath,
    conflictStages,
    loadConflictStages,
    resolveConflictStages,
    activeTabId,
    refreshAll,
    settings,
  } = useRepoStore(
    useShallow((s) => ({
      activeConflictedPath: s.activeConflictedPath,
      conflictStages: s.conflictStages,
      loadConflictStages: s.loadConflictStages,
      resolveConflictStages: s.resolveConflictStages,
      activeTabId: s.activeTabId,
      refreshAll: s.refreshAll,
      settings: s.settings,
    })),
  );
  const { setActiveView, addNotification } = useUIStore(
    useShallow((s) => ({
      setActiveView: s.setActiveView,
      addNotification: s.addNotification,
    })),
  );

  const [launchingExternal, setLaunchingExternal] = useState(false);

  const [mergedValue, setMergedValue] = useState<string>("");
  const [oursValue, setOursValue] = useState<string>("");
  const [theirsValue, setTheirsValue] = useState<string>("");
  const [needsReload, setNeedsReload] = useState(false);
  const [reloadGeneration, setReloadGeneration] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeBlockIndex, setActiveBlockIndex] = useState<number>(0);

  // Load conflict content
  useEffect(() => {
    if (!activeTabId || !activeConflictedPath) return;

    // Guard against an older request resolving after a newer one: switching
    // conflicted files mid-flight would otherwise load the previous file's
    // markers into the editor for the newly-selected path — and this editor's
    // content is what gets written back to disk.
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    setNeedsReload(false);
    const fetchStages = async (generation: number) => {
      try {
        const preview = await loadConflictStages(activeConflictedPath);
        if (!cancelled && preview) {
          if (generation > 0) setActiveBlockIndex(0);
          setMergedValue(preview.workingContent);
        }
      } catch (err) {
        if (cancelled) return;
        setLoadFailed(true);
        reportError(err, "Failed to load conflict files");
        setActiveView("staging");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchStages(reloadGeneration);
    return () => {
      cancelled = true;
    };
  }, [
    activeTabId,
    activeConflictedPath,
    loadConflictStages,
    setActiveView,
    reloadGeneration,
  ]);

  // Sync ours and theirs from store
  useEffect(() => {
    if (conflictStages) {
      setOursValue(conflictStages.ours || "");
      setTheirsValue(conflictStages.theirs || "");
    }
  }, [conflictStages]);

  const conflictBlocks = useMemo(
    () => parseConflictBlocks(mergedValue, conflictStages?.markerSize),
    [mergedValue, conflictStages?.markerSize],
  );
  const unresolved = hasConflictMarkers(
    mergedValue,
    conflictStages?.markerSize,
  );

  // Adjust active block index if out of range
  useEffect(() => {
    if (
      conflictBlocks.length > 0 &&
      activeBlockIndex >= conflictBlocks.length
    ) {
      setActiveBlockIndex(conflictBlocks.length - 1);
    }
  }, [conflictBlocks, activeBlockIndex]);

  const handleResolveBlock = (choice: "ours" | "theirs" | "both") => {
    if (conflictBlocks.length === 0) return;
    const block = conflictBlocks[activeBlockIndex];

    const lines = mergedValue.split("\n");
    let replacement = "";
    if (choice === "ours") {
      replacement = block.ours;
    } else if (choice === "theirs") {
      replacement = block.theirs;
    } else {
      replacement =
        block.ours + (block.ours && block.theirs ? "\n" : "") + block.theirs;
    }

    const newLines = [
      ...lines.slice(0, block.start),
      ...(replacement ? [replacement] : []),
      ...lines.slice(block.end + 1),
    ];

    setMergedValue(newLines.join("\n"));

    // Move to next block if available
    if (activeBlockIndex < conflictBlocks.length - 1) {
      setActiveBlockIndex((prev) => prev + 1);
    }
  };

  const doSave = async () => {
    if (!activeConflictedPath || loading || loadFailed || unresolved) return;
    try {
      await resolveConflictStages(activeConflictedPath, mergedValue);
      addNotification({
        type: "success",
        message: `Resolved conflict in ${activeConflictedPath.split("/").pop()}`,
      });
      setActiveView("staging");
    } catch (err) {
      if (
        err instanceof GitCommandError &&
        err.rawMessage.startsWith("The conflict changed.")
      ) {
        setNeedsReload(true);
      }
      reportError(err, "Failed to save resolution");
    }
  };

  const handleSave = () => {
    if (!activeConflictedPath) return;

    if (loading || loadFailed || unresolved) {
      addNotification({
        type: "warning",
        message: "Resolve all conflict markers before saving.",
      });
      return;
    }
    doSave();
  };

  const handleLaunchExternalTool = async () => {
    if (!activeTabId || !activeConflictedPath) return;
    const configuredTool = settings?.mergeTool;
    if (!configuredTool) {
      addNotification({
        type: "info",
        message: "No external merge tool configured",
        description:
          "Configure your preferred tool (e.g. meld, kdiff3, code) in Settings -> Git tab.",
      });
      return;
    }

    setLaunchingExternal(true);
    try {
      await commands.launchExternalMergeTool(
        activeTabId,
        activeConflictedPath,
        configuredTool,
      );
      addNotification({
        type: "success",
        message: "Merge tool completed successfully",
        description: "Conflict resolution applied and changes staged.",
      });
      // Refresh git status and redirect to staging view
      await refreshAll();
      setActiveView("staging");
    } catch (err) {
      reportError(err, "Merge tool execution failed");
    } finally {
      setLaunchingExternal(false);
    }
  };

  if (!activeConflictedPath) return null;

  return (
    <div className="merge-editor-view">
      {/* Header */}
      <div className="merge-header">
        <div className="merge-header-title">
          <AlertTriangle size={18} className="text-warning animate-pulse" />
          <div className="merge-header-info">
            <h2>Conflict Resolution Tool</h2>
            <span className="text-mono text-secondary truncate">
              {activeConflictedPath}
            </span>
          </div>
        </div>

        <div className="merge-header-actions">
          {conflictBlocks.length > 0 ? (
            <span className="conflict-badge warning">
              {conflictBlocks.length} conflict
              {conflictBlocks.length > 1 ? "s" : ""} remaining
            </span>
          ) : unresolved ? (
            <span className="conflict-badge warning">
              Incomplete conflict markers
            </span>
          ) : (
            <span className="conflict-badge success">
              <Check size={12} /> All markers cleared
            </span>
          )}

          <button
            type="button"
            className="merge-btn merge-btn-outline"
            onClick={handleLaunchExternalTool}
            disabled={launchingExternal}
          >
            <ExternalLink size={14} />
            {launchingExternal ? "Running..." : "Resolve in External Tool"}
          </button>

          <button
            type="button"
            className="merge-btn merge-btn-outline"
            onClick={() => setActiveView("staging")}
          >
            <X size={14} /> Cancel
          </button>
          {needsReload && (
            <button
              type="button"
              className="merge-btn merge-btn-outline"
              onClick={() => setReloadGeneration((value) => value + 1)}
            >
              Reload conflict
            </button>
          )}
          <button
            type="button"
            className="merge-btn"
            onClick={handleSave}
            disabled={loading || loadFailed || unresolved || needsReload}
          >
            <CheckSquare size={14} /> Save Resolution
          </button>
        </div>
      </div>

      {/* Main workspace */}
      {loading ? (
        <div className="merge-loader">
          <span className="spinner-large" />
          <p>Loading conflict stages...</p>
        </div>
      ) : (
        <div className="merge-workspace">
          {/* Top Panel: Side-by-Side Ours vs Theirs */}
          <div className="merge-stages-group">
            <div className="merge-stage-panel ours">
              <div className="merge-panel-title">{sides.ours}</div>
              <div className="merge-panel-editor-container">
                <Editor
                  onMount={disposeModelsOnUnmount}
                  value={oursValue}
                  language={getLanguageFromPath(activeConflictedPath)}
                  theme={isDark ? "basilico-dark" : "basilico-light"}
                  height="100%"
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    fontSize: 12,
                    fontFamily:
                      "JetBrains Mono, Fira Code, Menlo, Monaco, Consolas, monospace",
                    scrollBeyondLastLine: false,
                    lineNumbers: "on",
                    folding: true,
                  }}
                />
              </div>
            </div>

            <div className="merge-stage-panel theirs">
              <div className="merge-panel-title">{sides.theirs}</div>
              <div className="merge-panel-editor-container">
                <Editor
                  onMount={disposeModelsOnUnmount}
                  value={theirsValue}
                  language={getLanguageFromPath(activeConflictedPath)}
                  theme={isDark ? "basilico-dark" : "basilico-light"}
                  height="100%"
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    fontSize: 12,
                    fontFamily:
                      "JetBrains Mono, Fira Code, Menlo, Monaco, Consolas, monospace",
                    scrollBeyondLastLine: false,
                    lineNumbers: "on",
                    folding: true,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Conflict resolver bar */}
          {conflictBlocks.length > 0 && (
            <div className="conflict-control-bar">
              <span className="conflict-index">
                Conflict {activeBlockIndex + 1} of {conflictBlocks.length}
              </span>
              <div className="conflict-nav-buttons">
                <button
                  type="button"
                  disabled={activeBlockIndex === 0}
                  onClick={() => setActiveBlockIndex((prev) => prev - 1)}
                  className="nav-arrow-btn"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  disabled={activeBlockIndex === conflictBlocks.length - 1}
                  onClick={() => setActiveBlockIndex((prev) => prev + 1)}
                  className="nav-arrow-btn"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="conflict-resolutions">
                <button
                  type="button"
                  className="resolve-btn resolve-ours"
                  onClick={() => handleResolveBlock("ours")}
                >
                  Accept Ours
                </button>
                <button
                  type="button"
                  className="resolve-btn resolve-theirs"
                  onClick={() => handleResolveBlock("theirs")}
                >
                  Accept Theirs
                </button>
                <button
                  type="button"
                  className="resolve-btn resolve-both"
                  onClick={() => handleResolveBlock("both")}
                >
                  Accept Both
                </button>
              </div>
            </div>
          )}

          {/* Bottom Panel: Merged result editor */}
          <div className="merge-result-panel">
            <div className="merge-panel-title">Merged Result (Editable)</div>
            <div className="merge-panel-editor-container">
              <Editor
                onMount={disposeModelsOnUnmount}
                value={mergedValue}
                onChange={(val) => setMergedValue(val || "")}
                language={getLanguageFromPath(activeConflictedPath)}
                theme={isDark ? "basilico-dark" : "basilico-light"}
                height="100%"
                options={{
                  readOnly: false,
                  minimap: { enabled: false },
                  fontSize: 12,
                  fontFamily:
                    "JetBrains Mono, Fira Code, Menlo, Monaco, Consolas, monospace",
                  scrollBeyondLastLine: false,
                  lineNumbers: "on",
                  folding: true,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
