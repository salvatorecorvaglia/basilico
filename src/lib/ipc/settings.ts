import type { CiStatusResult } from "../forge-links";
import type { UserSettings } from "../git-types";
import { type InvokeOptions, invokeCommand } from "./invoke";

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
