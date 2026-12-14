mod db;

use db::{CacheEntry, OfflineDb, OfflineOperation, OfflineStats};
use tauri::{Manager, State};

#[tauri::command]
fn offline_save_cache(
    db: State<'_, OfflineDb>,
    key: String,
    url: String,
    response_json: String,
) -> Result<(), String> {
    db.save_cache(&key, &url, &response_json)
}

#[tauri::command]
fn offline_get_cache(db: State<'_, OfflineDb>, key: String) -> Result<Option<CacheEntry>, String> {
    db.get_cache(&key)
}

#[tauri::command]
fn offline_clear_cache(db: State<'_, OfflineDb>) -> Result<usize, String> {
    db.clear_cache()
}

#[tauri::command]
fn offline_enqueue(
    db: State<'_, OfflineDb>,
    method: String,
    url: String,
    payload_json: Option<String>,
    headers_json: Option<String>,
    description: String,
) -> Result<OfflineOperation, String> {
    db.enqueue(&method, &url, payload_json, headers_json, &description)
}

#[tauri::command]
fn offline_list_queue(db: State<'_, OfflineDb>) -> Result<Vec<OfflineOperation>, String> {
    db.list_queue()
}

#[tauri::command]
fn offline_mark_synced(db: State<'_, OfflineDb>, id: i64) -> Result<(), String> {
    db.mark_synced(id)
}

#[tauri::command]
fn offline_mark_failed(
    db: State<'_, OfflineDb>,
    id: i64,
    error_message: String,
) -> Result<(), String> {
    db.mark_failed(id, &error_message)
}

#[tauri::command]
fn offline_delete_operation(db: State<'_, OfflineDb>, id: i64) -> Result<(), String> {
    db.delete_operation(id)
}

#[tauri::command]
fn offline_stats(db: State<'_, OfflineDb>) -> Result<OfflineStats, String> {
    db.stats()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("No se pudo resolver app_data_dir: {e}"))?;
            let db_path = data_dir.join("cootranar_offline.db");
            let offline_db = OfflineDb::open(&db_path)?;
            app.manage(offline_db);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            offline_save_cache,
            offline_get_cache,
            offline_clear_cache,
            offline_enqueue,
            offline_list_queue,
            offline_mark_synced,
            offline_mark_failed,
            offline_delete_operation,
            offline_stats,
        ])
        .run(tauri::generate_context!())
        .expect("Error ejecutando Cootranar Desktop");
}
