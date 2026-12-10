import type { StateCreator } from "zustand";
import type { RecentRepo, RepoInfo, RepoTab } from "../../lib/git-types";
import {
  readPreference,
  STORAGE_KEYS,
  writePreference,
} from "../../lib/persistence";
import * as commands from "../../lib/tauri-commands";
import { beginLoading, resetRepoLoading } from "../store-helpers";
import { PER_TAB_RESET_STATE, type RepoState } from "../types";

import { useUIStore } from "../ui-store";

export interface TabsSlice {
  tabs: RepoTab[];
  activeTabId: string | null;
  hasRestored: boolean;
  recentRepos: RecentRepo[];
  openRepository: (path: string) => Promise<void>;
  cloneRepository: (url: string, path: string) => Promise<void>;
  initializeRepository: (path: string) => Promise<void>;
  closeTab: (tabId: string) => void;
  switchTab: (tabId: string) => void;
  restoreRepositories: (
    paths: string[],
    activePath: string | null,
  ) => Promise<void>;
  pinRecentRepo: (path: string, isPinned: boolean) => void;
  removeRecentRepo: (path: string) => void;
  loadRecentRepos: () => void;
}

/** Recent repositories order: pinned first, then most recently opened. */
function byPinnedThenRecent(a: RecentRepo, b: RecentRepo): number {
  if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
  return b.lastOpened - a.lastOpened;
}

function isRecentRepo(value: unknown): value is RecentRepo {
  return (
    typeof value === "object" &&
    value !== null &&
    "path" in value &&
    typeof value.path === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "lastOpened" in value &&
    typeof value.lastOpened === "number"
  );
}

/** Tracks in-flight openRepository calls to prevent duplicate concurrent opens */
const pendingOpens = new Set<string>();

/**
 * The state transition every tab activation shares.
 *
 * Making a tab active is three things at once: flipping the `isActive` flags,
 * clearing the per-tab data the previous repository left behind, and bumping
 * `refreshGeneration` so in-flight responses for that repository are discarded
 * rather than written into the new one. `switchTab` did all three;
 * `openRepository` did none of them, so opening a repository that was already
 * in a tab — clicking it in the recent list, the commonest way to reach it —
 * left repo A's commits, diffs and rebase plan on screen under repo B's name,
 * and let a slow request started against A land in B. `commitDiff`, `localDiff`
 * and `rebaseTodoItems` are not written by `refreshAll`, so they never
 * corrected themselves.
 *
 * `extra` is applied last, so a caller that already has fresh data for the new
 * tab (an `openRepo` result, say) can keep it rather than have the reset null
 * it out.
 */
function activateTab(
  state: RepoState,
  tabId: string,
  extra?: Partial<RepoState>,
): Partial<RepoState> {
  // Keep the tab being left, and bring back what the target tab last showed.
  if (state.activeTabId && state.activeTabId !== tabId) {
    tabSnapshots.set(state.activeTabId, snapshotOf(state));
  }
  const restored = tabSnapshots.get(tabId);
  tabSnapshots.delete(tabId);

  return {
    tabs: state.tabs.map((t) => ({ ...t, isActive: t.id === tabId })),
    activeTabId: tabId,
    ...PER_TAB_RESET_STATE,
    ...restored,
    ...resetRepoLoading(state),
    refreshGeneration: state.refreshGeneration + 1,
    ...extra,
  };
}

/**
 * Per-tab state saved when a tab is left, restored when it is activated again.
 *
 * Switching tabs used to clear everything and refetch it — the full commit
 * log included — so returning to a large repository meant an empty view and
 * a multi-second wait every time. The snapshot is shown immediately, and the
 * refresh that follows a switch reuses the restored log whenever its ref
 * fingerprint is unchanged. It is always the tab's *own* data: nothing of the
 * tab being left can carry over, which is what the reset exists to prevent.
 */
const tabSnapshots = new Map<string, Partial<RepoState>>();

function snapshotOf(state: RepoState): Partial<RepoState> {
  const snapshot: Record<string, unknown> = {};
  for (const key of Object.keys(PER_TAB_RESET_STATE)) {
    snapshot[key] = state[key as keyof RepoState];
  }
  if (state.commits.length > 1_000) {
    snapshot.commits = state.commits.slice(0, 1_000);
    snapshot.hasMoreCommits = true;
  }
  return snapshot as Partial<RepoState>;
}

/** Forget every saved tab snapshot. For tests, which share this module. */
export function resetTabSnapshots() {
  tabSnapshots.clear();
}

export const createTabsSlice: StateCreator<RepoState, [], [], TabsSlice> = (
  set,
  get,
) => {
  let closedWhileRestoring: Set<string> | null = null;

  const addRepoToRecent = (info: RepoInfo) => {
    const recentStr = readPreference(STORAGE_KEYS.recentRepos);
    let currentRecents: RecentRepo[] = [];
    if (recentStr) {
      try {
        const parsed = JSON.parse(recentStr);
        if (Array.isArray(parsed)) {
          currentRecents = parsed.filter(isRecentRepo);
        }
      } catch (e) {
        console.error("Failed to parse recent repos:", e);
      }
    }

    const existing = currentRecents.find((r) => r.path === info.path);
    const isPinned = existing ? existing.isPinned : false;
    const filtered = currentRecents.filter((r) => r.path !== info.path);

    const newRecent: RecentRepo = {
      path: info.path,
      name: info.name,
      lastOpened: Date.now(),
      isPinned,
      headBranch: info.headBranch,
      state: info.state,
    };

    const nextRecents = [newRecent, ...filtered].slice(0, 50);
    nextRecents.sort(byPinnedThenRecent);

    set({ recentRepos: nextRecents });
    writePreference(STORAGE_KEYS.recentRepos, JSON.stringify(nextRecents));
  };

  return {
    tabs: [],
    activeTabId: null,
    hasRestored: false,
    recentRepos: [],

    openRepository: async (path: string) => {
      // Deduplicate concurrent calls for the same path
      if (pendingOpens.has(path)) return;
      pendingOpens.add(path);

      const finishLoading = beginLoading(get, set, "global");

      try {
        const info = await commands.openRepo(path, {
          errorPrefix: "Failed to open repository",
        });
        const tabId = info.path;

        // Add to recent repositories
        addRepoToRecent(info);

        const existingTab = get().tabs.find((t) => t.id === tabId);

        if (existingTab) {
          // Switch to existing tab
          set((state) => activateTab(state, tabId, { repoInfo: info }));
          writePreference(STORAGE_KEYS.activeRepo, tabId);
          await get().refreshAll();
        } else {
          // Create new tab
          const newTab: RepoTab = {
            id: tabId,
            path: info.path,
            name: info.name,
            isActive: true,
          };

          set((state) => ({
            ...activateTab(
              { ...state, tabs: [...state.tabs, newTab] } as RepoState,
              tabId,
              { repoInfo: info },
            ),
          }));

          writePreference(
            STORAGE_KEYS.openRepos,
            JSON.stringify(get().tabs.map((t) => t.path)),
          );
          writePreference(STORAGE_KEYS.activeRepo, tabId);

          // Load all data
          await get().refreshAll();
        }
      } finally {
        finishLoading();
        pendingOpens.delete(path);
      }
    },

    cloneRepository: async (url: string, path: string) => {
      const finishLoading = beginLoading(get, set, "global");
      try {
        const info = await commands.cloneRepo(url, path, {
          errorPrefix: "Failed to clone repository",
        });
        // Automatically open the cloned repo
        await get().openRepository(info.path);
      } finally {
        finishLoading();
      }
    },

    initializeRepository: async (path: string) => {
      const finishLoading = beginLoading(get, set, "global");
      try {
        await commands.initRepo(path, {
          errorPrefix: "Failed to initialize repository",
        });
        // Automatically open the initialized repo
        await get().openRepository(path);
      } finally {
        finishLoading();
      }
    },

    closeTab: (tabId: string) => {
      closedWhileRestoring?.add(tabId);
      const { tabs, activeTabId } = get();
      const filtered = tabs.filter((t) => t.id !== tabId);
      tabSnapshots.delete(tabId);
      useUIStore.setState(({ watcherDegraded }) => {
        if (!(tabId in watcherDegraded)) return {};
        const next = { ...watcherDegraded };
        delete next[tabId];
        return { watcherDegraded: next };
      });

      if (activeTabId === tabId) {
        const newActive =
          filtered.length > 0 ? filtered[filtered.length - 1].id : null;
        const restored = newActive ? tabSnapshots.get(newActive) : undefined;
        if (newActive) tabSnapshots.delete(newActive);
        set({
          tabs: filtered,
          activeTabId: newActive,
          // Reset all per-tab state to prevent stale data, then bring back
          // what the newly active tab last showed.
          ...PER_TAB_RESET_STATE,
          ...restored,
          ...resetRepoLoading(get()),
          // Increment generation to invalidate in-flight async responses from old tab
          refreshGeneration: get().refreshGeneration + 1,
        });

        writePreference(
          STORAGE_KEYS.openRepos,
          JSON.stringify(filtered.map((t) => t.path)),
        );
        if (newActive) {
          writePreference(STORAGE_KEYS.activeRepo, newActive);
        } else {
          writePreference(STORAGE_KEYS.activeRepo, null);
        }

        // If there's a new active tab, reload its data
        // Surface errors to user instead of swallowing them silently
        if (newActive) {
          get()
            .refreshAll()
            .catch((err) => {
              console.error("Failed to refresh after tab close:", err);
            });
        }
      } else {
        set({ tabs: filtered });
        writePreference(
          STORAGE_KEYS.openRepos,
          JSON.stringify(filtered.map((t) => t.path)),
        );
      }

      // Tell Rust to clean up
      commands.closeRepo(tabId, { silent: true }).catch(() => {});
    },

    switchTab: (tabId: string) => {
      set((state) => activateTab(state, tabId));

      writePreference(STORAGE_KEYS.activeRepo, tabId);

      // Reload data for the new active tab
      // Surface errors to user instead of swallowing them silently
      get()
        .refreshAll()
        .catch((err) => {
          console.error("Failed to refresh after tab switch:", err);
        });
    },

    restoreRepositories: async (paths: string[], activePath: string | null) => {
      if (get().hasRestored) return;
      set({ hasRestored: true });

      if (!paths || paths.length === 0) return;

      const closed = new Set<string>();
      closedWhileRestoring = closed;
      const finishLoading = beginLoading(get, set, "global");

      try {
        const openedTabs: RepoTab[] = [];
        const infoByPath = new Map<string, RepoInfo>();
        let finalActiveTabId = activePath;

        // Opens are independent, so they run concurrently: restoring N tabs
        // sequentially made startup grow linearly with tab count, when it need
        // only take as long as the slowest single open. `allSettled` keeps the
        // previous behaviour of skipping repositories that no longer exist.
        const results = await Promise.allSettled(
          paths.map((path) => commands.openRepo(path, { silent: true })),
        );

        results.forEach((result, index) => {
          if (result.status === "rejected") {
            console.error(
              `Failed to restore repository at ${paths[index]}:`,
              result.reason,
            );
            return;
          }
          const info = result.value;
          if (paths[index] === activePath) finalActiveTabId = info.path;
          if (
            closed.has(info.path) &&
            !get().tabs.some((tab) => tab.id === info.path)
          ) {
            void commands
              .closeRepo(info.path, { silent: true })
              .catch(() => {});
            return;
          }
          if (infoByPath.has(info.path)) return;

          // Add to recent repositories
          addRepoToRecent(info);

          openedTabs.push({
            id: info.path,
            path: info.path,
            name: info.name,
            isActive: false,
          });
          infoByPath.set(info.path, info);
        });

        if (openedTabs.length === 0) {
          finishLoading();
          if (get().tabs.length === 0) {
            writePreference(STORAGE_KEYS.openRepos, null);
            writePreference(STORAGE_KEYS.activeRepo, null);
          }
          return;
        }

        // Restoration takes several IPC round-trips, so the user can open a
        // repository manually while it is still running. Merge with whatever is
        // in the store now instead of overwriting it — the previous unconditional
        // `set` was built purely from the local accumulator and silently dropped
        // any tab opened in that window.
        const concurrentTabs = get().tabs.filter(
          (existing) => !openedTabs.some((t) => t.id === existing.id),
        );
        const mergedTabs = [...openedTabs, ...concurrentTabs];

        // A tab the user opened by hand is a deliberate, more recent choice than
        // the persisted one, so let it keep focus.
        const manuallyActivated = get().activeTabId;
        if (
          manuallyActivated &&
          concurrentTabs.some((t) => t.id === manuallyActivated)
        ) {
          finalActiveTabId = manuallyActivated;
        }

        // Determine the active tab
        const hasActive = mergedTabs.some((t) => t.id === finalActiveTabId);
        if (!hasActive) {
          finalActiveTabId = mergedTabs[0].id;
        }

        let finalTabs = mergedTabs.map((t) => ({
          ...t,
          isActive: t.id === finalActiveTabId,
        }));

        // Reuse the info already fetched during restoration when it describes the
        // tab that ended up active; a manually-opened tab can win the race above,
        // in which case its info is not in this map and is fetched below.
        let activeInfo: RepoInfo | null = finalActiveTabId
          ? (infoByPath.get(finalActiveTabId) ?? null)
          : null;
        if (!activeInfo) {
          const activeTab = finalTabs.find((t) => t.isActive);
          if (activeTab) {
            try {
              activeInfo = await commands.getRepoInfo(activeTab.path, {
                silent: true,
              });
            } catch (e) {
              console.error("Failed to get repo info for active tab:", e);
            }
          }
        }

        set((state) => {
          // Recheck user intent after every restoration await, including info reads.
          finalTabs = [
            ...openedTabs.filter(
              (tab) =>
                !closed.has(tab.id) ||
                state.tabs.some((current) => current.id === tab.id),
            ),
            ...state.tabs.filter(
              (tab) => !openedTabs.some((opened) => opened.id === tab.id),
            ),
          ];
          if (
            state.activeTabId &&
            state.tabs.some((tab) => tab.id === state.activeTabId)
          )
            finalActiveTabId = state.activeTabId;
          if (!finalTabs.some((tab) => tab.id === finalActiveTabId)) {
            finalActiveTabId = finalTabs[0]?.id ?? null;
          }
          finalTabs = finalTabs.map((tab) => ({
            ...tab,
            isActive: tab.id === finalActiveTabId,
          }));
          const info =
            state.activeTabId === finalActiveTabId
              ? (state.repoInfo ??
                infoByPath.get(finalActiveTabId ?? "") ??
                activeInfo)
              : (infoByPath.get(finalActiveTabId ?? "") ?? activeInfo);
          if (state.activeTabId === finalActiveTabId || !finalActiveTabId)
            return { tabs: finalTabs, repoInfo: info };
          return activateTab({ ...state, tabs: finalTabs }, finalActiveTabId, {
            repoInfo: info,
          });
        });

        // Save the list of successfully opened tabs back to localStorage (cleaning up any invalid/missing ones)
        writePreference(
          STORAGE_KEYS.openRepos,
          JSON.stringify(finalTabs.map((t) => t.path)),
        );
        if (finalActiveTabId) {
          writePreference(STORAGE_KEYS.activeRepo, finalActiveTabId);
        }

        // Refresh all data
        try {
          await get().refreshAll();
        } catch (err) {
          console.error(
            "Failed to refresh repositories after restoration:",
            err,
          );
        }
      } finally {
        closedWhileRestoring = null;
        finishLoading();
      }
    },

    pinRecentRepo: (path: string, isPinned: boolean) => {
      const updated = get().recentRepos.map((r) =>
        r.path === path ? { ...r, isPinned } : r,
      );
      updated.sort(byPinnedThenRecent);
      set({ recentRepos: updated });
      writePreference(STORAGE_KEYS.recentRepos, JSON.stringify(updated));
    },

    removeRecentRepo: (path: string) => {
      const updated = get().recentRepos.filter((r) => r.path !== path);
      set({ recentRepos: updated });
      writePreference(STORAGE_KEYS.recentRepos, JSON.stringify(updated));
    },

    loadRecentRepos: () => {
      const recentStr = readPreference(STORAGE_KEYS.recentRepos);
      if (recentStr) {
        try {
          const parsed = JSON.parse(recentStr);
          const recents = Array.isArray(parsed)
            ? parsed.filter(isRecentRepo)
            : [];
          recents.sort(byPinnedThenRecent);
          set({ recentRepos: recents });
        } catch (e) {
          console.error("Failed to parse recent repos:", e);
        }
      }
    },
  };
};
