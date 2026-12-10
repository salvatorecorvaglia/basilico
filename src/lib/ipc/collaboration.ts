import type {
  BisectState,
  BranchInfo,
  RebaseRevision,
  RebaseStatus,
  RebaseTodoItem,
  TagInfo,
} from "../git-types";
import { type InvokeOptions, invokeCommand } from "./invoke";

/** How a merge, pull, cherry-pick or revert ended (Rust `MergeOutcome`). */
export type MergeOutcome = "success" | "conflicts";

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

export const listTags = (path: string, options?: InvokeOptions) =>
  invokeCommand<TagInfo[]>("list_tags", { path }, options);

export const deleteTag = (
  path: string,
  name: string,
  options?: InvokeOptions,
) => invokeCommand<void>("delete_tag", { path, name }, options);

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

export const mergeBranch = (
  path: string,
  branchName: string,
  options?: InvokeOptions,
) => invokeCommand<MergeOutcome>("merge_branch", { path, branchName }, options);

export const abortMerge = (path: string, options?: InvokeOptions) =>
  invokeCommand<void>("abort_merge", { path }, options);

export const resolveConflict = (
  path: string,
  filePath: string,
  options?: InvokeOptions,
) => invokeCommand<void>("resolve_conflict", { path, filePath }, options);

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
