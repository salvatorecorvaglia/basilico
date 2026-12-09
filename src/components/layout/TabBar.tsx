/* ═══════════════════════════════════════════════════════
   Basilico — TabBar Component
   Repository tabs with close buttons
   ═══════════════════════════════════════════════════════ */

import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen, Plus, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useRepoStore } from "../../store/repo-store";
import "./TabBar.css";
import { reportError } from "../../lib/git-error";

export function TabBar() {
  const { tabs, activeTabId, switchTab, closeTab, openRepository } =
    useRepoStore(
      useShallow((s) => ({
        tabs: s.tabs,
        activeTabId: s.activeTabId,
        switchTab: s.switchTab,
        closeTab: s.closeTab,
        openRepository: s.openRepository,
      })),
    );

  const handleOpenRepo = async () => {
    // `openRepository` raises its own toast and then rethrows; this handler
    // cannot await it, so an unguarded call leaves an unhandled rejection.
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Open Repository",
      });

      if (selected) {
        await openRepository(selected as string);
      }
    } catch (err) {
      reportError(err, "Failed to open repository");
    }
  };

  return (
    <div className="tabbar">
      <div className="tabbar-tabs" role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;

          return (
            // The wrapper is pure layout. It previously carried its own
            // onClick, which duplicated the tab button's — every child either
            // handled the event or stopped it, so the only clickable area it
            // added was the padding between the two buttons.
            <div
              key={tab.id}
              className={`tabbar-tab ${isActive ? "active" : ""}`}
              title={tab.path}
            >
              <button
                type="button"
                role="tab"
                id={isActive ? "selected-repository-tab" : undefined}
                aria-selected={isActive}
                aria-controls="repository-panel"
                tabIndex={isActive ? 0 : -1}
                onKeyDown={(event) => {
                  const index = tabs.findIndex((entry) => entry.id === tab.id);
                  const last = tabs.length - 1;
                  let next: number;
                  switch (event.key) {
                    case "ArrowLeft":
                      next = index === 0 ? last : index - 1;
                      break;
                    case "ArrowRight":
                      next = index === last ? 0 : index + 1;
                      break;
                    case "Home":
                      next = 0;
                      break;
                    case "End":
                      next = last;
                      break;
                    default:
                      return;
                  }
                  event.preventDefault();
                  const tablist =
                    event.currentTarget.closest('[role="tablist"]');
                  switchTab(tabs[next].id);
                  tablist
                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                    [next]?.focus();
                }}
                className="tabbar-tab-button"
                onClick={() => switchTab(tab.id)}
                aria-label={tab.name}
              >
                <FolderOpen size={14} className="tabbar-tab-icon" />
                <span className="tabbar-tab-name truncate">{tab.name}</span>
              </button>
              <button
                type="button"
                className="tabbar-tab-close"
                onClick={(event) => {
                  const root = event.currentTarget.closest(".tabbar");
                  closeTab(tab.id);
                  requestAnimationFrame(() => {
                    const next = root?.querySelector<HTMLButtonElement>(
                      '[role="tab"][aria-selected="true"]',
                    );
                    (
                      next ??
                      root?.querySelector<HTMLButtonElement>(".tabbar-add")
                    )?.focus();
                  });
                }}
                aria-label={`Close tab for ${tab.name}`}
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="tabbar-add"
        onClick={handleOpenRepo}
        aria-label="Open Repository"
        title="Open Repository"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
