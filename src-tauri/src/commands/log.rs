use crate::error::AppError;
use crate::git::graph;
use crate::state::AppState;
use tauri::Manager;

/// A digest of the refs the commit log is built from; unchanged means the log
/// the frontend already holds is still current. See [`graph::graph_fingerprint`].
#[tauri::command]
pub async fn get_log_fingerprint(
    path: String,
    hide_remotes: Option<bool>,
) -> Result<String, AppError> {
    crate::state::ensure_open_repo(&path)?;
    tokio::task::spawn_blocking(move || {
        graph::graph_fingerprint(&path, hide_remotes.unwrap_or(false))
    })
    .await?
}

#[derive(Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogCursor {
    #[serde(default)]
    skip: usize,
    expected_fingerprint: Option<String>,
}

#[tauri::command]
pub async fn get_log<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    path: String,
    max_commits: Option<usize>,
    first_parent: Option<bool>,
    hide_remotes: Option<bool>,
    path_filter: Option<String>,
    cursor: Option<LogCursor>,
) -> Result<Vec<graph::GraphCommit>, AppError> {
    crate::state::ensure_open_repo(&path)?;
    tokio::task::spawn_blocking(move || {
        let max = max_commits.unwrap_or(1000).min(1000);
        let fp = first_parent.unwrap_or(false);
        let hr = hide_remotes.unwrap_or(false);
        let state = app.state::<AppState>();
        let cursor = cursor.unwrap_or_default();
        let check_fingerprint = || -> Result<(), AppError> {
            if let Some(expected) = &cursor.expected_fingerprint {
                if graph::graph_fingerprint(&path, hr)? != *expected {
                    return Err(AppError::invalid_state(
                        "Repository history changed. Refresh and retry.",
                    ));
                }
            }
            Ok(())
        };
        check_fingerprint()?;
        let page = graph::build_graph_page_cached(
            &path,
            cursor.skip,
            max,
            fp,
            hr,
            path_filter.as_deref(),
            &state.graph_lane_cache,
        )?;
        check_fingerprint()?;
        Ok(page)
    })
    .await?
}
