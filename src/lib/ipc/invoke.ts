import { invoke } from "@tauri-apps/api/core";
import { useUIStore } from "../../store/ui-store";
import { friendlyErrorMessage } from "../error-messages";
import { GitCommandError } from "../git-error";
import type { AppError } from "../git-types";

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

export async function invokeCommand<T>(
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
