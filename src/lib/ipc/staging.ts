import type {
  ConflictStages,
  FileDiff,
  SignatureInfo,
  StashInfo,
} from "../git-types";
import { type InvokeOptions, invokeCommand } from "./invoke";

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
