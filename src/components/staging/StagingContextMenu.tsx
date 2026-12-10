/* ═══════════════════════════════════════════════════════
   Basilico — Staging Row Context Menu
   Stage/unstage/discard actions plus conflict resolution and history
   ═══════════════════════════════════════════════════════ */

import * as ContextMenu from "@radix-ui/react-context-menu";
import { Calendar, Check, Clock, Plus, Trash2, Undo2 } from "lucide-react";
import { reportError } from "../../lib/git-error";
import type { ActiveView } from "../../lib/git-types";
import { conflictSideLabels } from "../../lib/repo-state";
import { getFileName } from "../../lib/utils";
import { useRepoStore } from "../../store/repo-store";
import { useUIStore } from "../../store/ui-store";

export interface StagingContextMenuProps {
  filePath: string;
  isStaged: boolean;
  isUntracked: boolean;
  isConflicted: boolean;
  stageFiles: (files: string[]) => Promise<void>;
  unstageFiles: (files: string[]) => Promise<void>;
  discardChanges: (files: string[]) => Promise<void>;
  selectLocalFile: (path: string, isStaged: boolean) => Promise<void>;
  resolveConflictWithSide: (
    filePath: string,
    side: "ours" | "theirs",
  ) => Promise<void>;
  setActiveView: (view: ActiveView) => void;
  addNotification: (n: {
    type: "success" | "error" | "info" | "warning";
    message: string;
  }) => void;
  openConfirm: (options: {
    title: string;
    message: string;
    confirmLabel?: string;
    isDanger?: boolean;
    onConfirm: () => void | Promise<void>;
  }) => void;
}

/**
 * The context menu shown on every row in the staging list.
 *
 * The four booleans select which items apply: a conflicted row offers
 * "use ours"/"use theirs", an untracked row deletes rather than discards, and
 * a staged row unstages rather than stages. They were previously four
 * positional arguments to a closure inside `StagingArea`, which made every
 * call site a row of bare booleans.
 */
export function StagingContextMenu({
  filePath,
  isStaged,
  isUntracked,
  isConflicted,
  stageFiles,
  unstageFiles,
  discardChanges,
  selectLocalFile,
  resolveConflictWithSide,
  setActiveView,
  addNotification,
  openConfirm,
}: StagingContextMenuProps) {
  const sides = conflictSideLabels(
    useRepoStore((state) => state.status?.state),
  );
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content className="radix-context-menu">
        {isConflicted && (
          <>
            <ContextMenu.Item
              className="context-menu-item"
              onSelect={async () => {
                try {
                  await resolveConflictWithSide(filePath, "ours");
                  addNotification({
                    type: "success",
                    message: `Resolved conflict in ${getFileName(filePath)} using ${sides.ours}`,
                  });
                } catch (err) {
                  reportError(err, "Failed to resolve conflict");
                }
              }}
            >
              <Check size={12} />
              <span>Accept {sides.ours}</span>
            </ContextMenu.Item>
            <ContextMenu.Item
              className="context-menu-item"
              onSelect={async () => {
                try {
                  await resolveConflictWithSide(filePath, "theirs");
                  addNotification({
                    type: "success",
                    message: `Resolved conflict in ${getFileName(filePath)} using ${sides.theirs}`,
                  });
                } catch (err) {
                  reportError(err, "Failed to resolve conflict");
                }
              }}
            >
              <Check size={12} />
              <span>Accept {sides.theirs}</span>
            </ContextMenu.Item>
          </>
        )}
        {!isConflicted && (
          <ContextMenu.Item
            className="context-menu-item"
            onSelect={() => {
              if (isStaged) {
                unstageFiles([filePath]).catch((err) =>
                  reportError(err, "Failed to unstage"),
                );
              } else {
                stageFiles([filePath]).catch((err) =>
                  reportError(err, "Failed to stage"),
                );
              }
            }}
          >
            {isStaged ? <Undo2 size={12} /> : <Plus size={12} />}
            <span>{isStaged ? "Unstage File" : "Stage File"}</span>
          </ContextMenu.Item>
        )}
        {!isStaged && !isConflicted && (
          <ContextMenu.Item
            className="context-menu-item danger"
            onSelect={() => {
              openConfirm({
                title: isUntracked ? "Delete File" : "Discard Changes",
                message: isUntracked
                  ? `Are you sure you want to permanently delete ${getFileName(filePath)}?`
                  : `Are you sure you want to discard all changes in ${getFileName(filePath)}? This action cannot be undone.`,
                confirmLabel: isUntracked ? "Delete" : "Discard",
                isDanger: true,
                onConfirm: () => discardChanges([filePath]),
              });
            }}
          >
            <Trash2 size={12} />
            <span>{isUntracked ? "Delete File" : "Discard Changes"}</span>
          </ContextMenu.Item>
        )}
        <ContextMenu.Separator className="context-menu-divider" />
        <ContextMenu.Item
          className="context-menu-item"
          onSelect={() => {
            useRepoStore.getState().selectFileForBlame(filePath);
            const repoPath = useRepoStore.getState().activeTabId;
            if (repoPath)
              useUIStore.setState({
                blameTarget: { repoPath, filePath, line: 1 },
              });
            setActiveView("blame");
          }}
        >
          <Clock size={12} />
          <span>View Blame</span>
        </ContextMenu.Item>
        <ContextMenu.Item
          className="context-menu-item"
          onSelect={() => {
            selectLocalFile(filePath, isStaged).catch((err) =>
              reportError(err, "Failed to load file"),
            );
            setActiveView("history");
          }}
        >
          <Calendar size={12} />
          <span>View File History</span>
        </ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu.Portal>
  );
}
