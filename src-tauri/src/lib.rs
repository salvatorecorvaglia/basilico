pub mod commands;
pub mod error;
pub mod git;
pub mod secrets;
pub mod state;
pub mod watcher;

#[cfg(any(test, feature = "test-utils"))]
pub mod test_utils;

use state::AppState;

#[cfg(all(debug_assertions, not(feature = "desktop-tests")))]
use tauri::Manager;

#[cfg(all(feature = "desktop-tests", not(debug_assertions)))]
compile_error!(
    "desktop-tests exposes native automation and must never be compiled into release builds"
);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::init();

    let builder = tauri::Builder::default();
    #[cfg(all(target_os = "macos", feature = "desktop-tests"))]
    let builder = builder.plugin(tauri_plugin_wdio_webdriver::init());

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            // Repo commands
            commands::repo::open_repo,
            commands::repo::close_repo,
            commands::repo::get_status,
            commands::repo::list_remotes,
            commands::repo::get_repo_info,
            commands::repo::clone_repo,
            commands::repo::init_repo,
            commands::repo::open_external_tool,
            // Log commands
            commands::log::get_log,
            commands::log::get_log_fingerprint,
            // Diff commands
            commands::diff::get_workdir_diff,
            commands::diff::get_staged_diff,
            commands::diff::get_commit_diff,
            commands::diff::get_file_diff,
            commands::diff::get_file_content_pair,
            commands::diff::get_file_content_at_revision,
            commands::diff::get_compare_diff,
            commands::diff::get_file_content_pair_revisions,
            // Branch commands
            commands::branch::list_branches,
            commands::branch::scan_merged_branches,
            commands::branch::delete_merged_branches,
            commands::branch::create_branch,
            commands::branch::delete_branch,
            commands::branch::checkout_branch,
            commands::branch::rename_branch,
            commands::branch::list_merged_branches,
            // Tag commands
            commands::tag::list_tags,
            commands::tag::delete_tag,
            commands::tag::create_tag,
            commands::tag::push_tag,
            // Blame commands
            commands::blame::get_file_blame,
            // History commands
            commands::history::get_file_history,
            // Stash commands
            commands::stash::list_stashes,
            commands::stash::save_stash,
            commands::stash::branch_from_stash,
            commands::stash::apply_stash,
            commands::stash::pop_stash,
            commands::stash::drop_stash,
            // Staging commands
            commands::staging::stage_files,
            commands::staging::unstage_files,
            commands::staging::apply_patch,
            commands::staging::discard_changes,
            // Commit commands
            commands::commit::create_commit,
            commands::commit::get_amend_commit,
            commands::commit::amend_commit,
            commands::commit::cherry_pick_commit,
            commands::commit::cherry_pick_abort,
            commands::commit::revert_commit,
            commands::commit::revert_abort,
            commands::commit::reset_to_commit,
            commands::commit::get_commit_tree,
            commands::commit::get_commit_message,
            // Merge commands
            commands::merge::merge_branch,
            commands::merge::abort_merge,
            commands::merge::get_conflicts,
            commands::merge::resolve_conflict,
            // Remote commands
            commands::remote::fetch,
            commands::remote::push,
            commands::remote::pull,
            commands::remote::cancel_network_operation,
            commands::remote::answer_git_prompt,
            // Rebase commands
            commands::rebase::preview_rebase,
            commands::rebase::start_rebase_preview,
            commands::rebase::rebase_step,
            // Bisect commands
            commands::bisect::bisect_start,
            commands::bisect::bisect_mark,
            commands::bisect::bisect_reset,
            // Search commands
            commands::search::search_commits,
            commands::search::grep_code,
            // Worktree commands
            commands::worktree::list_worktrees,
            commands::worktree::add_worktree,
            commands::worktree::remove_worktree,
            commands::worktree::prune_worktrees,
            commands::worktree::lock_worktree,
            commands::worktree::unlock_worktree,
            // Reflog commands
            commands::reflog::get_reflog,
            commands::reflog::restore_reflog_entry,
            // Patch commands
            commands::patch::create_commit_patch,
            commands::patch::create_range_patch,
            // Submodule commands
            commands::submodule::list_submodules,
            commands::submodule::init_submodules,
            commands::submodule::update_submodules,
            commands::submodule::sync_submodules,
            commands::submodule::add_submodule,
            // Settings commands
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::github_ci_status,
            commands::settings::generate_ssh_key,
            commands::settings::list_ssh_keys,
            // Conflict resolver commands
            commands::conflict_resolver::get_conflict_stages,
            commands::conflict_resolver::save_merge_preview,
            commands::conflict_resolver::resolve_conflict_side,
            commands::conflict_resolver::launch_external_merge_tool,
            // GPG commands
            commands::gpg::get_commit_signature,
            // Stash inspector commands
            commands::stash_inspector::get_stash_diff,
            // IDE commands
            commands::ide::open_in_ide,
            // Doctor & Lost Work Recovery commands
            commands::doctor::get_repo_health,
            commands::doctor::run_git_gc,
            commands::doctor::run_git_fsck,
            commands::doctor::find_dangling_commits,
        ])
        .setup(|_app| {
            log::info!("Basilico starting...");

            // Set up window
            #[cfg(all(debug_assertions, not(feature = "desktop-tests")))]
            {
                let window = _app.get_webview_window("main").unwrap();
                window.open_devtools();
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Basilico");
}
