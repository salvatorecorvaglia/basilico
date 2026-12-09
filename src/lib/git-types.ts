/* ═══════════════════════════════════════════════════════
   Basilico — Git Type Definitions
   Mirrors Rust serde types for full type safety
   ═══════════════════════════════════════════════════════ */

// ── Repository ──

/** The operation a repository is in the middle of (Rust `RepoState`). */
export type RepoState =
  | "Clean"
  | "Merge"
  | "Revert"
  | "RevertSequence"
  | "CherryPick"
  | "CherryPickSequence"
  | "Bisect"
  | "Rebase"
  | "RebaseInteractive"
  | "RebaseMerge"
  | "ApplyMailbox"
  | "ApplyMailboxOrRebase";

export interface RepoInfo {
  path: string;
  name: string;
  headBranch: string | null;
  isBare: boolean;
  isEmpty: boolean;
  state: RepoState;
}

export interface RepoStatus {
  branch: string | null;
  ahead: number;
  behind: number;
  staged: FileStatus[];
  unstaged: FileStatus[];
  untracked: string[];
  conflicted: string[];
  state: RepoState;
}

export interface FileStatus {
  path: string;
  status: "added" | "modified" | "deleted" | "renamed" | "typechange";
  /** For a staged rename, the path it was renamed from. */
  oldPath?: string | null;
  isStaged: boolean;
}

// ── Branches ──

export interface BranchInfo {
  name: string;
  isHead: boolean;
  isRemote: boolean;
  upstream: string | null;
  ahead: number;
  behind: number;
  oid: string;
}

// ── Remotes ──

export interface RemoteInfo {
  name: string;
  url: string | null;
  pushUrl: string | null;
}

// ── Tags ──

export interface TagInfo {
  name: string;
  oid: string;
  message: string | null;
  tagger: string | null;
  isAnnotated: boolean;
}

// ── Commit Graph ──

export interface GraphCommit {
  oid: string;
  shortOid: string;
  message: string;
  authorName: string;
  authorEmail: string;
  authorDate: number;
  committerName: string;
  committerDate: number;
  parentOids: string[];
  refs: RefLabel[];
  lane: number;
  edges: GraphEdge[];
}

export interface RefLabel {
  name: string;
  kind: "LocalBranch" | "RemoteBranch" | "Tag" | "Head";
}

export interface GraphEdge {
  fromLane: number;
  toLane: number;
  toOid: string;
  isMerge: boolean;
}

// ── Diffs ──

export interface FileDiff {
  oldPath: string | null;
  newPath: string | null;
  status: string;
  hunks: DiffHunkInfo[];
  stats: DiffStats;
  isBinary: boolean;
  truncated?: boolean;
}

export interface DiffHunkInfo {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLineInfo[];
}

export interface DiffLineInfo {
  origin: "+" | "-" | " " | string;
  content: string;
  oldLineno: number | null;
  newLineno: number | null;
}

export interface DiffStats {
  additions: number;
  deletions: number;
}

// ── Tab ──

export interface RepoTab {
  id: string;
  path: string;
  name: string;
  isActive: boolean;
}

export type ActiveView =
  | "graph"
  | "staging"
  | "blame"
  | "history"
  | "search"
  | "rebase"
  | "bisect"
  | "compare"
  | "conflict-resolver"
  | "stash-inspector"
  | "reflog";

// ── Phase 3: Blame, History, Stash Types ──

export interface BlameLine {
  lineNo: number;
  commitOid: string;
  shortOid: string;
  authorName: string;
  authorEmail: string;
  commitSummary: string;
  lineContent: string;
}

export interface FileHistoryEntry {
  commitOid: string;
  shortOid: string;
  authorName: string;
  authorEmail: string;
  authorDate: number;
  commitSummary: string;
  filePath: string;
}

export interface StashInfo {
  index: number;
  name: string;
  oid: string;
  message: string;
}

// ── Phase 4: Rebase, Bisect, Search Types ──

export interface RebaseRevision {
  headOid: string;
  upstreamOid: string;
}

export interface RebaseTodoItem {
  action: "pick" | "reword" | "edit" | "squash" | "fixup" | "drop";
  oid: string;
  /** The subject line, as shown and edited in the rebase editor. */
  summary: string;
  /**
   * The commit's full original message. Rewording or squashing replaces only
   * the subject; the backend keeps the body from here.
   */
  message?: string;
}

export interface RebaseStatus {
  /**
   * "planning" is frontend-only: a plan is being assembled and nothing has
   * been written to the repository yet. Every other value comes from the
   * backend and reflects real on-disk rebase state.
   */
  status: "planning" | "none" | "conflict" | "finished" | "edit";
  currentOid: string | null;
  message: string | null;
}

export interface BisectState {
  isBisecting: boolean;
  message: string;
  currentOid: string | null;
  stepsRemaining: number | null;
}

export interface GrepMatch {
  truncated?: boolean;
  filePath: string;
  lineNumber: number;
  content: string;
}

// ── Phase 5: Worktree, Submodule, Settings Types ──

export interface WorktreeInfo {
  path: string;
  name: string;
  head: string;
  branch: string | null;
}

export interface SubmoduleInfo {
  name: string;
  path: string;
  url: string | null;
  headOid: string | null;
  status: "initialized" | "uninitialized" | "dirty" | "up-to-date";
}

export interface UserSettings {
  theme: string;
  sshKeyPath: string | null;
  gitAuthorName: string | null;
  gitAuthorEmail: string | null;
  keyboardShortcuts: Record<string, string>;
  diffTool?: string | null;
  mergeTool?: string | null;
  /**
   * Write-only: a new token to store, or "" to remove the stored one. The
   * backend never returns the token; see `hasGithubPat`.
   */
  githubPat?: string | null;
  /** Whether a GitHub token is stored in the system keychain. */
  hasGithubPat?: boolean;
  autolinkPattern?: string | null;
  autolinkUrl?: string | null;
  bypassHooks?: boolean;
  externalEditor?: string | null;
  vimModeEnabled?: boolean;
  checkGithubCiStatus?: boolean;
}

export interface DoctorReport {
  totalSizeBytes: number;
  gitSizeBytes: number;
  looseObjectsCount: number;
  packfilesCount: number;
  lfsObjectsCount: number;
  /** A commit-graph file exists; `git gc` writes one by default. */
  hasCommitGraph: boolean;
}

export interface DanglingCommitInfo {
  oid: string;
  shortOid: string;
  message: string;
  authorName: string;
  date: number;
  actionSubject: string;
}

export interface ReflogEntry {
  expectedHeadOid: string | null;
  index: number;
  oldOid: string;
  newOid: string;
  committerName: string;
  committerEmail: string;
  date: number;
  message: string;
}

export interface TreeEntryInfo {
  path: string;
  name: string;
  isDir: boolean;
  /** Blob size in bytes; `null` for directories. */
  size: number | null;
}

export interface ConflictStages {
  workingContent: string;
  revision: string;
  markerSize?: number;
  base: string | null;
  ours: string | null;
  theirs: string | null;
}

export interface SignatureInfo {
  signature: string;
  payload: string;
  status: string;
  keyId: string;
  signer: string;
}

// ── Central Error Types ──

export type ErrorKind =
  | "GitError"
  | "IoError"
  | "NotFound"
  | "InvalidState"
  | "WatcherError"
  | "GpgError"
  | "SettingsError"
  | "SubmoduleError"
  | "ConflictError"
  | "CommandError"
  | "Unknown";

export interface AppError {
  message: string;
  kind: ErrorKind;
}

export interface RecentRepo {
  path: string;
  name: string;
  lastOpened: number;
  isPinned: boolean;
  headBranch?: string | null;
  state?: string | null;
}
