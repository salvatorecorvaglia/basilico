/* ═══════════════════════════════════════════════════════
   Basilico — Typed Tauri Command Wrappers
   ═══════════════════════════════════════════════════════ */

import { invoke } from "@tauri-apps/api/core";
import { useUIStore } from "../store/ui-store";
import { friendlyErrorMessage } from "./error-messages";
import type { CiStatusResult } from "./forge-links";
import { GitCommandError } from "./git-error";
import type {
  AppError,
  BisectState,
  BlameLine,
  BranchInfo,
  ConflictStages,
  DanglingCommitInfo,
  DoctorReport,
  FileDiff,
  FileHistoryEntry,
  GraphCommit,
  GrepMatch,
  RebaseRevision,
  RebaseStatus,
  RebaseTodoItem,
  ReflogEntry,
  RemoteInfo,
  RepoInfo,
  RepoStatus,
  SignatureInfo,
  StashInfo,
  SubmoduleInfo,
  TagInfo,
  TreeEntryInfo,
  UserSettings,
  WorktreeInfo,
} from "./git-types";

export interface InvokeOptions {
  silent?: boolean;
  errorPrefix?: string;
}

export function parseAppError(err: unknown): AppError {
  if (err && typeof err === "object" && "message" in err && "kind" in err) {
    return err as AppError;
  }

  let message = "Unknown error";
  if (typeof err === "string") {
    message = err;
  } else if (err && typeof err === "object") {
    if ("message" in err) {
      message = String((err as { message: unknown }).message);
    } else {
      try {
        message = JSON.stringify(err);
      } catch {
        message = String(err);
      }
    }
  } else {
    message = String(err);
  }

  return {
    message,
    kind: "Unknown",
  };
}

async function invokeCommand<T>(
  cmd: string,
  args?: Record<string, unknown>,
  options?: InvokeOptions,
): Promise<T> {
  try {
    return await invoke<T>(cmd, args);
  } catch (err: unknown) {
    const appError = parseAppError(err);
    console.error(`[Tauri Command Error] ${cmd}:`, appError);

    // Convert raw git errors to user-friendly messages. Computed whether or not
    // a toast is raised here, because it also becomes the thrown error's
    // message — a caller that catches and reports it should show the same text
    // this would have.
    const friendly = friendlyErrorMessage(appError.message);

    if (!options?.silent) {
      const prefix = options?.errorPrefix ? `${options.errorPrefix}: ` : "";
      useUIStore.getState().addNotification({
        type: "error",
        message: `${prefix}${friendly}`,
      });
    }

    throw new GitCommandError(
      friendly,
      appError.kind,
      appError.message,
      !options?.silent,
    );
  }
}

/** How a merge, pull, cherry-pick or revert ended (Rust `MergeOutcome`). */
export type MergeOutcome = "success" | "conflicts";

// ── Repository Commands ──

export const openRepo = (path: string, options?: InvokeOptions) =>
  invokeCommand<RepoInfo>("open_repo", { path }, options);

export const closeRepo = (path: string, options?: InvokeOptions) =>
  invokeCommand<void>("close_repo", { path }, options);

export const getStatus = (path: string, options?: InvokeOptions) =>
  invokeCommand<RepoStatus>("get_status", { path }, options);

export const listRemotes = (path: string, options?: InvokeOptions) =>
  invokeCommand<RemoteInfo[]>("list_remotes", { path }, options);

export const getRepoInfo = (path: string, options?: InvokeOptions) =>
  invokeCommand<RepoInfo>("get_repo_info", { path }, options);

export const cloneRepo = (url: string, path: string, options?: InvokeOptions) =>
  invokeCommand<RepoInfo>("clone_repo", { url, path }, options);

export const initRepo = (path: string, options?: InvokeOptions) =>
  invokeCommand<void>("init_repo", { path }, options);

export const openExternalTool = (
  path: string,
  tool: string,
  options?: InvokeOptions,
) => invokeCommand<void>("open_external_tool", { path, tool }, options);

// ── Log Commands ──

// `skip` requests a page: the backend still walks the earlier commits to keep
// graph lanes aligned, but only serialises the ones being asked for.
export const getLog = (
  path: string,
  maxCommits?: number,
  firstParent?: boolean,
  hideRemotes?: boolean,
  pathFilter?: string,
  options?: InvokeOptions,
  skip?: number,
  expectedFingerprint?: string,
) =>
  invokeCommand<GraphCommit[]>(
    "get_log",
    {
      path,
      maxCommits,
      firstParent,
      hideRemotes,
      pathFilter,
      skip,
      expectedFingerprint,
    },
    options,
  );

// A digest of the refs the log is built from: unchanged means a log fetched
// earlier is still current, so the expensive `get_log` can be skipped.
export const getLogFingerprint = (
  path: string,
  hideRemotes?: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<string>("get_log_fingerprint", { path, hideRemotes }, options);

// ── Diff Commands ──

export const getWorkdirDiff = (path: string, options?: InvokeOptions) =>
  invokeCommand<FileDiff[]>("get_workdir_diff", { path }, options);

export const getStagedDiff = (path: string, options?: InvokeOptions) =>
  invokeCommand<FileDiff[]>("get_staged_diff", { path }, options);

export const getCommitDiff = (
  path: string,
  oid: string,
  options?: InvokeOptions,
) => invokeCommand<FileDiff[]>("get_commit_diff", { path, oid }, options);

export const getFileDiff = (
  path: string,
  filePath: string,
  isStaged: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<FileDiff>(
    "get_file_diff",
    { path, filePath, isStaged },
    options,
  );

export interface FileContentPair {
  original: string;
  modified: string;
  /** Either side is binary; both strings are empty. */
  isBinary?: boolean;
  /** Either side is too large for the editor; both strings are empty. */
  tooLarge?: boolean;
}

/** `originalPath`: where a staged rename came from, read for the HEAD side. */
export const getFileContentPair = (
  path: string,
  filePath: string,
  isStaged: boolean,
  originalPath?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<FileContentPair>(
    "get_file_content_pair",
    { path, filePath, isStaged, originalPath: originalPath ?? null },
    options,
  );

export const getFileContentAtRevision = (
  path: string,
  filePath: string,
  revision: string,
  options?: InvokeOptions,
) =>
  invokeCommand<string>(
    "get_file_content_at_revision",
    { path, filePath, revision },
    options,
  );

// ── Branch Commands ──

export const listBranches = (path: string, options?: InvokeOptions) =>
  invokeCommand<BranchInfo[]>("list_branches", { path }, options);

export const listMergedBranches = (
  path: string,
  targetBranch?: string,
  options?: InvokeOptions,
) =>
  invokeCommand<BranchInfo[]>(
    "list_merged_branches",
    { path, targetBranch },
    options,
  );

// ── Tag Commands ──

export const listTags = (path: string, options?: InvokeOptions) =>
  invokeCommand<TagInfo[]>("list_tags", { path }, options);

export const deleteTag = (
  path: string,
  name: string,
  options?: InvokeOptions,
) => invokeCommand<void>("delete_tag", { path, name }, options);

// ── Phase 2: Staging Commands ──

export const stageFiles = (
  path: string,
  files: string[],
  options?: InvokeOptions,
) => invokeCommand<void>("stage_files", { path, files }, options);

export const unstageFiles = (
  path: string,
  files: string[],
  options?: InvokeOptions,
) => invokeCommand<void>("unstage_files", { path, files }, options);

export const applyPatch = (
  path: string,
  patch: string,
  location: "index" | "workdir" | "both",
  options?: InvokeOptions,
) => invokeCommand<void>("apply_patch", { path, patch, location }, options);

export const discardChanges = (
  path: string,
  files: string[],
  options?: InvokeOptions,
) => invokeCommand<void>("discard_changes", { path, files }, options);

// ── Phase 2: Commit Commands ──

export const getAmendCommit = (path: string, options?: InvokeOptions) =>
  invokeCommand<{ oid: string; message: string }>(
    "get_amend_commit",
    { path },
    options,
  );

export const amendCommit = (
  path: string,
  message: string,
  authorName: string | null,
  authorEmail: string | null,
  bypassHooks: boolean,
  expectedHeadOid: string,
  options?: InvokeOptions,
) =>
  invokeCommand<string>(
    "amend_commit",
    { path, message, authorName, authorEmail, bypassHooks, expectedHeadOid },
    options,
  );

export const createCommit = (
  path: string,
  message: string,
  authorName?: string | null,
  authorEmail?: string | null,
  amend?: boolean,
  bypassHooks?: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<string>(
    "create_commit",
    { path, message, authorName, authorEmail, amend, bypassHooks },
    options,
  );

// ── Phase 2: Branch Write Commands ──

export const createBranch = (
  path: string,
  name: string,
  startPoint?: string | null,
  options?: InvokeOptions,
) => invokeCommand<void>("create_branch", { path, name, startPoint }, options);

export interface MergedBranchScan {
  targetRef: string;
  targetOid: string;
  branches: BranchInfo[];
}

export const scanMergedBranches = (
  path: string,
  targetBranch: string,
  options?: InvokeOptions,
) =>
  invokeCommand<MergedBranchScan>(
    "scan_merged_branches",
    { path, targetBranch },
    options,
  );

export const deleteMergedBranches = (
  path: string,
  scan: MergedBranchScan,
  branches: BranchInfo[],
  options?: InvokeOptions,
) =>
  invokeCommand<{ name: string; error: string | null }[]>(
    "delete_merged_branches",
    {
      path,
      targetRef: scan.targetRef,
      targetOid: scan.targetOid,
      branches: branches.map(({ name, isRemote, oid }) => ({
        name,
        isRemote,
        oid,
      })),
    },
    options,
  );

export const branchFromStash = (
  path: string,
  branchName: string,
  expectedOid: string,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "branch_from_stash",
    { path, branchName, expectedOid },
    options,
  );

export const deleteBranch = (
  path: string,
  name: string,
  isRemote: boolean,
  options?: InvokeOptions,
) => invokeCommand<void>("delete_branch", { path, name, isRemote }, options);

export const checkoutBranch = (
  path: string,
  name: string,
  options?: InvokeOptions,
) => invokeCommand<void>("checkout_branch", { path, name }, options);

export const renameBranch = (
  path: string,
  currentName: string,
  newName: string,
  options?: InvokeOptions,
) =>
  invokeCommand<void>("rename_branch", { path, currentName, newName }, options);

// ── Phase 2: Merge Commands ──

export const mergeBranch = (
  path: string,
  branchName: string,
  options?: InvokeOptions,
) => invokeCommand<MergeOutcome>("merge_branch", { path, branchName }, options);

export const abortMerge = (path: string, options?: InvokeOptions) =>
  invokeCommand<void>("abort_merge", { path }, options);

export const getConflicts = (path: string, options?: InvokeOptions) =>
  invokeCommand<string[]>("get_conflicts", { path }, options);

export const resolveConflict = (
  path: string,
  filePath: string,
  options?: InvokeOptions,
) => invokeCommand<void>("resolve_conflict", { path, filePath }, options);

// ── Phase 2: Remote Commands ──

export const fetch = (path: string, remote: string, options?: InvokeOptions) =>
  invokeCommand<void>("fetch", { path, remote }, options);

// `expectedRemoteOid` is the remote-tracking tip the UI last showed. On a force
// push the backend refuses if the real remote has moved past it — the
// equivalent of git's --force-with-lease.
export const push = (
  path: string,
  remote: string,
  branch: string,
  force: boolean,
  expectedRemoteOid: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "push",
    { path, remote, branch, force, expectedRemoteOid },
    options,
  );

/** How a pull integrates the fetched branch; omitted = the repository's own
 *  `pull.rebase` / `pull.ff` settings. */
export type PullMode = "merge" | "rebase" | "ff-only";

export const pull = (
  path: string,
  remote: string,
  branch: string,
  mode?: PullMode | null,
  options?: InvokeOptions,
) =>
  invokeCommand<MergeOutcome>(
    "pull",
    { path, remote, branch, mode: mode ?? null },
    options,
  );

// Stop the clone, fetch, pull or push running for `key` (a repository path,
// or a clone's destination). Resolves to whether one was running.
export const cancelNetworkOperation = (
  operationId: string,
  options?: InvokeOptions,
) =>
  invokeCommand<boolean>("cancel_network_operation", { operationId }, options);

/** A question a network operation is waiting on (see `git/prompts.rs`). */
export type GitPromptRequest =
  | {
      kind: "credentials";
      id: string;
      url: string;
      username: string | null;
      retry: boolean;
    }
  | {
      kind: "hostKey";
      id: string;
      host: string;
      keyType: string;
      fingerprint: string;
    };

export interface GitPromptAnswer {
  username?: string;
  password?: string;
  accept?: boolean;
}

// Answer a `git:prompt` question; `null` declines it.
export const answerGitPrompt = (
  id: string,
  answer: GitPromptAnswer | null,
  options?: InvokeOptions,
) => invokeCommand<boolean>("answer_git_prompt", { id, answer }, options);

// ── Phase 3: Blame Commands ──

export const getFileBlame = (
  path: string,
  filePath: string,
  commitOid?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<BlameLine[]>(
    "get_file_blame",
    { path, filePath, commitOid },
    options,
  );

// ── Phase 3: History Commands ──

export const getFileHistory = (
  path: string,
  filePath: string,
  maxCommits?: number | null,
  options?: InvokeOptions,
) =>
  invokeCommand<FileHistoryEntry[]>(
    "get_file_history",
    { path, filePath, maxCommits },
    options,
  );

// ── Phase 3: Stash Commands ──

export const listStashes = (path: string, options?: InvokeOptions) =>
  invokeCommand<StashInfo[]>("list_stashes", { path }, options);

export const saveStash = (
  path: string,
  message: string,
  includeUntracked: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "save_stash",
    { path, message, includeUntracked },
    options,
  );

// `expectedOid` guards against the stash list shifting between render and
// action (a CLI stash, a watcher refresh). The backend re-resolves the index
// from the OID and refuses to act if that stash is gone.
export const applyStash = (
  path: string,
  index: number,
  expectedOid: string | null,
  options?: InvokeOptions,
) => invokeCommand<void>("apply_stash", { path, index, expectedOid }, options);

export const popStash = (
  path: string,
  index: number,
  expectedOid: string | null,
  options?: InvokeOptions,
) => invokeCommand<void>("pop_stash", { path, index, expectedOid }, options);

export const dropStash = (
  path: string,
  index: number,
  expectedOid: string | null,
  options?: InvokeOptions,
) => invokeCommand<void>("drop_stash", { path, index, expectedOid }, options);

// ── Phase 3: Tag Creation & Push Commands ──

export const createTag = (
  path: string,
  name: string,
  targetOid: string,
  message?: string | null,
  force?: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "create_tag",
    { path, name, targetOid, message, force: !!force },
    options,
  );

export const pushTag = (
  path: string,
  remote: string,
  tagName: string,
  options?: InvokeOptions,
) => invokeCommand<void>("push_tag", { path, remote, tagName }, options);

// ── Phase 4: Rebase Commands ──

export const rebaseInit = (
  repoPath: string,
  upstream: string,
  options?: InvokeOptions,
) =>
  invokeCommand<{ items: RebaseTodoItem[]; revision: RebaseRevision }>(
    "preview_rebase",
    { repoPath, upstream },
    options,
  );

/** Hands the assembled plan to git. Nothing is rewritten until this runs. */
export const rebaseStart = (
  repoPath: string,
  upstream: string,
  items: RebaseTodoItem[],
  revision: RebaseRevision,
  options?: InvokeOptions,
) =>
  invokeCommand<RebaseStatus>(
    "start_rebase_preview",
    { repoPath, upstream, items, revision },
    options,
  );

export const rebaseStep = (
  repoPath: string,
  action: string,
  commitMessage?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<RebaseStatus>(
    "rebase_step",
    { repoPath, action, commitMessage },
    options,
  );

// ── Phase 4: Bisect Commands ──

export const bisectStart = (
  repoPath: string,
  bad: string,
  good: string,
  options?: InvokeOptions,
) =>
  invokeCommand<BisectState>("bisect_start", { repoPath, bad, good }, options);

export const bisectMark = (
  repoPath: string,
  status: string,
  options?: InvokeOptions,
) => invokeCommand<BisectState>("bisect_mark", { repoPath, status }, options);

export const bisectReset = (repoPath: string, options?: InvokeOptions) =>
  invokeCommand<void>("bisect_reset", { repoPath }, options);

// ── Phase 4: Search Commands ──

export const searchCommits = (
  repoPath: string,
  query: string,
  options?: InvokeOptions,
) =>
  invokeCommand<GraphCommit[]>("search_commits", { repoPath, query }, options);

export const grepCode = (
  repoPath: string,
  query: string,
  options?: InvokeOptions,
) => invokeCommand<GrepMatch[]>("grep_code", { repoPath, query }, options);

// ── Phase 5: Worktree Commands ──

export const listWorktrees = (repoPath: string, options?: InvokeOptions) =>
  invokeCommand<WorktreeInfo[]>("list_worktrees", { repoPath }, options);

export const addWorktree = (
  repoPath: string,
  path: string,
  branch?: string | null,
  newBranch?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "add_worktree",
    { repoPath, path, branch, newBranch },
    options,
  );

export const removeWorktree = (
  repoPath: string,
  worktreePath: string,
  force: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "remove_worktree",
    { repoPath, worktreePath, force },
    options,
  );

export const pruneWorktrees = (repoPath: string, options?: InvokeOptions) =>
  invokeCommand<void>("prune_worktrees", { repoPath }, options);

// ── Phase 5: Submodule Commands ──

export const listSubmodules = (repoPath: string, options?: InvokeOptions) =>
  invokeCommand<SubmoduleInfo[]>("list_submodules", { repoPath }, options);

export const initSubmodules = (
  repoPath: string,
  paths: string[],
  options?: InvokeOptions,
) => invokeCommand<void>("init_submodules", { repoPath, paths }, options);

export const updateSubmodules = (
  repoPath: string,
  paths: string[],
  recursive: boolean,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "update_submodules",
    { repoPath, paths, recursive },
    options,
  );

export const syncSubmodules = (
  repoPath: string,
  paths: string[],
  options?: InvokeOptions,
) => invokeCommand<void>("sync_submodules", { repoPath, paths }, options);

export const addSubmodule = (
  repoPath: string,
  url: string,
  path: string,
  options?: InvokeOptions,
) => invokeCommand<void>("add_submodule", { repoPath, url, path }, options);

// ── Phase 5: Settings Commands ──

export const getSettings = (options?: InvokeOptions) =>
  invokeCommand<UserSettings>("get_settings", undefined, options);

export const saveSettings = (settings: UserSettings, options?: InvokeOptions) =>
  invokeCommand<void>("save_settings", { settings }, options);

// The stored GitHub token, fetched only when a feature needs to send it.
export const getGithubCiStatus = (
  owner: string,
  repo: string,
  branch: string,
  options?: InvokeOptions,
) =>
  invokeCommand<CiStatusResult>(
    "github_ci_status",
    { owner, repo, branch },
    options,
  );

// An empty or missing passphrase generates an unencrypted key.
export const generateSshKey = (
  comment: string,
  passphrase?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<string>(
    "generate_ssh_key",
    { comment, passphrase: passphrase || null },
    options,
  );

export const listSshKeys = (options?: InvokeOptions) =>
  invokeCommand<string[]>("list_ssh_keys", undefined, options);

// ── Phase 6: Commit & Repo Operations Commands ──

export const cherryPickCommit = (
  path: string,
  oid: string,
  options?: InvokeOptions,
) => invokeCommand<MergeOutcome>("cherry_pick_commit", { path, oid }, options);

export const cherryPickAbort = (path: string, options?: InvokeOptions) =>
  invokeCommand<void>("cherry_pick_abort", { path }, options);

export const revertCommit = (
  path: string,
  oid: string,
  options?: InvokeOptions,
) => invokeCommand<MergeOutcome>("revert_commit", { path, oid }, options);

export const revertAbort = (path: string, options?: InvokeOptions) =>
  invokeCommand<void>("revert_abort", { path }, options);

export const resetToCommit = (
  path: string,
  oid: string,
  mode: "soft" | "mixed" | "hard",
  options?: InvokeOptions,
) => invokeCommand<void>("reset_to_commit", { path, oid, mode }, options);

// ── Phase 7: Compare & Commit Tree Viewers Commands ──

/** One folder of a commit's tree ("" is the root), folders first. */
export const getCommitTree = (
  path: string,
  oid: string,
  dir: string,
  options?: InvokeOptions,
) =>
  invokeCommand<TreeEntryInfo[]>(
    "get_commit_tree",
    { path, oid, dir },
    options,
  );

/** A commit's full message — the graph only carries subject lines. */
export const getCommitMessage = (
  path: string,
  oid: string,
  options?: InvokeOptions,
) => invokeCommand<string>("get_commit_message", { path, oid }, options);

export const getCompareDiff = (
  path: string,
  base: string,
  target: string,
  options?: InvokeOptions,
) =>
  invokeCommand<FileDiff[]>(
    "get_compare_diff",
    { path, base, target },
    options,
  );

/** `basePath`: the file's path at `base` when it was renamed in between. */
export const getFileContentPairRevisions = (
  path: string,
  filePath: string,
  base: string,
  target: string,
  basePath?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<FileContentPair>(
    "get_file_content_pair_revisions",
    { path, filePath, base, target, basePath: basePath ?? null },
    options,
  );

// ── Phase 9: Conflict Resolver Commands ──

export const getConflictStages = (
  repoPath: string,
  filePath: string,
  options?: InvokeOptions,
) =>
  invokeCommand<ConflictStages>(
    "get_conflict_stages",
    { repoPath, filePath },
    options,
  );

export const saveMergedResolution = (
  repoPath: string,
  filePath: string,
  mergedContent: string,
  revision: string,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "save_merge_preview",
    { repoPath, filePath, mergedContent, revision },
    options,
  );

// Takes one side of a conflict wholesale in the backend, so binary files keep
// their exact bytes and a side that deleted the file resolves to a deletion.
export const resolveConflictSide = (
  repoPath: string,
  filePath: string,
  side: "ours" | "theirs",
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "resolve_conflict_side",
    { repoPath, filePath, side },
    options,
  );

export const launchExternalMergeTool = (
  repoPath: string,
  filePath: string,
  toolName: string,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "launch_external_merge_tool",
    { repoPath, filePath, toolName },
    options,
  );

// ── Phase 10: GPG & Stash Inspector Commands ──

export const getCommitSignature = (
  repoPath: string,
  oidStr: string,
  options?: InvokeOptions,
) =>
  invokeCommand<SignatureInfo | null>(
    "get_commit_signature",
    { repoPath, oidStr },
    options,
  );

export const getStashDiff = (
  repoPath: string,
  stashOid: string,
  options?: InvokeOptions,
) =>
  invokeCommand<FileDiff[]>("get_stash_diff", { repoPath, stashOid }, options);

// `repoPath` is optional; when given, `path` is treated as relative to it and
// the two are joined in Rust with the platform separator.
export const openInIde = (
  path: string,
  line?: number | null,
  editor?: string | null,
  repoPath?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<void>("open_in_ide", { path, line, editor, repoPath }, options);

// ── Git Doctor & Lost Work Recovery Commands ──

export const getRepoHealth = (path: string, options?: InvokeOptions) =>
  invokeCommand<DoctorReport>("get_repo_health", { path }, options);

export const runGitGc = (path: string, options?: InvokeOptions) =>
  invokeCommand<string>("run_git_gc", { path }, options);

export const runGitFsck = (path: string, options?: InvokeOptions) =>
  invokeCommand<string>("run_git_fsck", { path }, options);

export const findDanglingCommits = (path: string, options?: InvokeOptions) =>
  invokeCommand<DanglingCommitInfo[]>(
    "find_dangling_commits",
    { path },
    options,
  );

// ── Reflog Commands ──

export const getReflog = (
  repoPath: string,
  refName?: string | null,
  maxCount?: number | null,
  options?: InvokeOptions,
) =>
  invokeCommand<ReflogEntry[]>(
    "get_reflog",
    { repoPath, refName, maxCount },
    options,
  );

export const restoreReflogEntry = (
  repoPath: string,
  oid: string,
  mode: string,
  expectedHeadOid: string,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "restore_reflog_entry",
    { repoPath, oid, mode, expectedHeadOid },
    options,
  );

// ── Patch Commands ──

export const createCommitPatch = (
  repoPath: string,
  commitOid: string,
  options?: InvokeOptions,
) =>
  invokeCommand<string>(
    "create_commit_patch",
    { repoPath, commitOid },
    options,
  );

export const createRangePatch = (
  repoPath: string,
  fromOid: string,
  toOid: string,
  options?: InvokeOptions,
) =>
  invokeCommand<string>(
    "create_range_patch",
    { repoPath, fromOid, toOid },
    options,
  );

// ── Extended Worktree Commands ──

export const lockWorktree = (
  repoPath: string,
  worktreeName: string,
  reason?: string | null,
  options?: InvokeOptions,
) =>
  invokeCommand<void>(
    "lock_worktree",
    { repoPath, worktreeName, reason },
    options,
  );

export const unlockWorktree = (
  repoPath: string,
  worktreeName: string,
  options?: InvokeOptions,
) =>
  invokeCommand<void>("unlock_worktree", { repoPath, worktreeName }, options);
