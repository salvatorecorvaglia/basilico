import type {
  DanglingCommitInfo,
  DoctorReport,
  RemoteInfo,
  RepoInfo,
  RepoStatus,
  SubmoduleInfo,
  WorktreeInfo,
} from "../git-types";
import { type InvokeOptions, invokeCommand } from "./invoke";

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
