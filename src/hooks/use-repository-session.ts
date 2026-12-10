import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import { reportError } from "../lib/git-error";
import { readPreference, STORAGE_KEYS } from "../lib/persistence";
import { useRepoStore } from "../store/repo-store";
import { useUIStore } from "../store/ui-store";

export function useRepositorySession() {
  const loadSettings = useRepoStore((state) => state.loadSettings);
  const loadRecentRepos = useRepoStore((state) => state.loadRecentRepos);

  // Load settings and restore tabs on mount
  useEffect(() => {
    const init = async () => {
      // `loadSettings` rethrows, and runs silently so nothing surfaces a toast.
      // Letting that reject would abandon the rest of startup — recent repos
      // and saved tabs would never load, with no clue why — so failing to read
      // settings degrades to defaults rather than stopping the sequence.
      try {
        await loadSettings();
      } catch (e) {
        console.error("Failed to load settings; continuing with defaults:", e);
        useUIStore.getState().addNotification({
          type: "warning",
          message:
            "Could not load your settings; using defaults for this session.",
        });
      }
      loadRecentRepos();

      const savedRepos = readPreference(STORAGE_KEYS.openRepos);
      const savedActive = readPreference(STORAGE_KEYS.activeRepo);
      if (savedRepos) {
        try {
          const parsed = JSON.parse(savedRepos);
          if (Array.isArray(parsed)) {
            const validPaths = parsed.filter(
              (p): p is string => typeof p === "string" && p.trim().length > 0,
            );
            if (validPaths.length > 0) {
              const { restoreRepositories } = useRepoStore.getState();
              await restoreRepositories(validPaths, savedActive);
            }
          }
        } catch (e) {
          console.error("Failed to parse saved repositories:", e);
        }
      }
    };
    init().catch((e) => {
      console.error("Startup initialisation failed:", e);
      reportError(e, "Failed to restore your session");
    });
  }, [loadSettings, loadRecentRepos]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    listen<{ repoPath: string; degraded: boolean }>(
      "repo:watcher-status",
      ({ payload }) => {
        if (
          !active ||
          !useRepoStore
            .getState()
            .tabs.some((tab) => tab.id === payload.repoPath)
        )
          return;
        useUIStore.setState((s) => ({
          watcherDegraded: {
            ...s.watcherDegraded,
            [payload.repoPath]: payload.degraded,
          },
        }));
      },
    )
      .then((stop) => {
        if (active) unsubscribe = stop;
        else stop();
      })
      .catch((error) =>
        console.warn("Could not subscribe to watcher status:", error),
      );
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  // Listen to file system changes from Rust watcher
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    // Sticky across the debounce window: if any event in the burst moved a
    // ref, the refresh that finally runs must reload the log.
    let pendingRefsChanged = false;
    let pendingGeneration: number | undefined;

    const setupListener = async () => {
      const unsub = await listen<{ repoPath: string; refsChanged?: boolean }>(
        "repo:changed",
        (event) => {
          if (!active) return;
          const { activeTabId: currentActive, refreshGeneration } =
            useRepoStore.getState();
          if (currentActive === event.payload.repoPath) {
            if (pendingGeneration !== refreshGeneration) {
              pendingRefsChanged = false;
              pendingGeneration = refreshGeneration;
            }
            pendingRefsChanged ||= event.payload.refsChanged === true;
            // Debounce watcher refreshes on the frontend
            if (timeoutId) {
              clearTimeout(timeoutId);
            }
            timeoutId = setTimeout(() => {
              const refsChanged = pendingRefsChanged;
              pendingRefsChanged = false;
              const state = useRepoStore.getState();
              if (state.refreshGeneration === refreshGeneration) {
                void state.refreshOnFileSystemChange(refsChanged);
              }
            }, 300);
          }
        },
      );
      if (!active) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    };

    void setupListener().catch((error) =>
      console.warn("Could not subscribe to repository changes:", error),
    );

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);
}
