import { useEffect, useState } from "react";
import type { FileDiff } from "../../lib/git-types";
import {
  type FileContentPair,
  getFileContentPair,
} from "../../lib/tauri-commands";

export function useDiffContents(
  activeTabId: string | null,
  selectedFilePath: string | null,
  selectedFileIsStaged: boolean,
  renamedFrom: string | null | undefined,
  localDiff: FileDiff | null,
) {
  const [contents, setContents] = useState<FileContentPair | null>(null);
  const [loadingContents, setLoadingContents] = useState(false);

  // Track checked line indices per hunk: key is hunkIndex, value is Set of lineIndices
  const [selectedLines, setSelectedLines] = useState<
    Record<number, Set<number>>
  >({});

  // Fetch full contents for Monaco editor when selected file changes
  useEffect(() => {
    if (!activeTabId || !selectedFilePath || localDiff?.truncated) {
      setContents(null);
      setLoadingContents(false);
      setSelectedLines({});
      return;
    }

    // Guard against an older request for a previously-selected file resolving
    // after a newer one — without this, rapidly clicking through files could
    // silently overwrite the editor with the wrong file's content while the
    // header still showed the newly-selected path.
    let cancelled = false;
    setLoadingContents(true);
    setSelectedLines({});
    getFileContentPair(
      activeTabId,
      selectedFilePath,
      selectedFileIsStaged,
      renamedFrom,
    )
      .then((data) => {
        if (!cancelled) setContents(data);
      })
      .catch((err) => {
        console.error("Failed to load file contents:", err);
        if (!cancelled) setContents(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingContents(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    activeTabId,
    selectedFilePath,
    selectedFileIsStaged,
    renamedFrom,
    localDiff,
  ]);

  return { contents, loadingContents, selectedLines, setSelectedLines };
}
