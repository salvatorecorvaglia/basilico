import type {
  BlameLine,
  FileDiff,
  FileHistoryEntry,
  GraphCommit,
  GrepMatch,
  ReflogEntry,
  TreeEntryInfo,
} from "../git-types";
import { type InvokeOptions, invokeCommand } from "./invoke";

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
      cursor:
        skip === undefined && expectedFingerprint === undefined
          ? undefined
          : { skip, expectedFingerprint },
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
