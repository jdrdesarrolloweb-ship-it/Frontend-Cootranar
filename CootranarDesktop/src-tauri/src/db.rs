use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;

/// Operación pendiente o sincronizada almacenada en SQLite local (cola Outbox).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineOperation {
    pub id: i64,
    pub method: String,
    pub url: String,
    pub payload_json: Option<String>,
    pub headers_json: Option<String>,
    pub description: String,
    pub status: String, // PENDING | FAILED | SYNCED
    pub error_message: Option<String>,
    pub attempts: i64,
    pub created_at: String,
    pub synced_at: Option<String>,
}

/// Estadísticas del almacenamiento local SQLite.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineStats {
    pub cached_entries: i64,
    pub pending_operations: i64,
    pub failed_operations: i64,
    pub synced_operations: i64,
    pub db_path: String,
}

/// Entrada de caché HTTP almacenada en SQLite.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheEntry {
    pub cache_key: String,
    pub url: String,
    pub response_json: String,
    pub updated_at: String,
}

pub struct OfflineDb {
    conn: Mutex<Connection>,
    db_path: String,
}

impl OfflineDb {
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("No se pudo crear directorio de datos: {e}"))?;
        }

        let conn = Connection::open(path)
            .map_err(|e| format!("No se pudo abrir SQLite local: {e}"))?;

        // Modo WAL para lecturas/escrituras concurrentes rápidas y seguras ante cortes de luz
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;

            CREATE TABLE IF NOT EXISTS http_cache (
                cache_key     TEXT PRIMARY KEY,
                url           TEXT NOT NULL,
                response_json TEXT NOT NULL,
                updated_at    TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS offline_queue (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                method        TEXT NOT NULL,
                url           TEXT NOT NULL,
                payload_json  TEXT,
                headers_json  TEXT,
                description   TEXT NOT NULL,
                status        TEXT NOT NULL DEFAULT 'PENDING',
                error_message TEXT,
                attempts      INTEGER NOT NULL DEFAULT 0,
                created_at    TEXT NOT NULL,
                synced_at     TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_offline_queue_status
                ON offline_queue(status, id);
            ",
        )
        .map_err(|e| format!("Error inicializando tablas SQLite: {e}"))?;

        Ok(Self {
            conn: Mutex::new(conn),
            db_path: path.to_string_lossy().to_string(),
        })
    }

    pub fn save_cache(&self, key: &str, url: &str, response_json: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO http_cache (cache_key, url, response_json, updated_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(cache_key) DO UPDATE SET
               url = excluded.url,
               response_json = excluded.response_json,
               updated_at = excluded.updated_at",
            params![key, url, response_json, now],
        )
        .map_err(|e| format!("Error guardando caché: {e}"))?;
        Ok(())
    }

    pub fn get_cache(&self, key: &str) -> Result<Option<CacheEntry>, String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        conn.query_row(
            "SELECT cache_key, url, response_json, updated_at FROM http_cache WHERE cache_key = ?1",
            params![key],
            |row| {
                Ok(CacheEntry {
                    cache_key: row.get(0)?,
                    url: row.get(1)?,
                    response_json: row.get(2)?,
                    updated_at: row.get(3)?,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Error consultando caché: {e}"))
    }

    pub fn clear_cache(&self) -> Result<usize, String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        conn.execute("DELETE FROM http_cache", [])
            .map_err(|e| format!("Error limpiando caché: {e}"))
    }

    pub fn enqueue(
        &self,
        method: &str,
        url: &str,
        payload_json: Option<String>,
        headers_json: Option<String>,
        description: &str,
    ) -> Result<OfflineOperation, String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO offline_queue (method, url, payload_json, headers_json, description, status, attempts, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, 'PENDING', 0, ?6)",
            params![method, url, payload_json, headers_json, description, now],
        )
        .map_err(|e| format!("Error encolando operación offline: {e}"))?;

        let id = conn.last_insert_rowid();
        Ok(OfflineOperation {
            id,
            method: method.to_string(),
            url: url.to_string(),
            payload_json,
            headers_json,
            description: description.to_string(),
            status: "PENDING".to_string(),
            error_message: None,
            attempts: 0,
            created_at: now,
            synced_at: None,
        })
    }

    pub fn list_queue(&self) -> Result<Vec<OfflineOperation>, String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, method, url, payload_json, headers_json, description, status, error_message, attempts, created_at, synced_at
                 FROM offline_queue
                 WHERE status != 'SYNCED'
                 ORDER BY id ASC",
            )
            .map_err(|e| format!("Error preparando consulta de cola: {e}"))?;

        let rows = stmt
            .query_map([], |row| {
                Ok(OfflineOperation {
                    id: row.get(0)?,
                    method: row.get(1)?,
                    url: row.get(2)?,
                    payload_json: row.get(3)?,
                    headers_json: row.get(4)?,
                    description: row.get(5)?,
                    status: row.get(6)?,
                    error_message: row.get(7)?,
                    attempts: row.get(8)?,
                    created_at: row.get(9)?,
                    synced_at: row.get(10)?,
                })
            })
            .map_err(|e| format!("Error leyendo cola offline: {e}"))?;

        let mut items = Vec::new();
        for item in rows {
            items.push(item.map_err(|e| format!("Error decodificando fila: {e}"))?);
        }
        Ok(items)
    }

    pub fn mark_synced(&self, id: i64) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "UPDATE offline_queue SET status = 'SYNCED', error_message = NULL, synced_at = ?2 WHERE id = ?1",
            params![id, now],
        )
        .map_err(|e| format!("Error marcando sincronizada: {e}"))?;
        Ok(())
    }

    pub fn mark_failed(&self, id: i64, error_message: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        conn.execute(
            "UPDATE offline_queue SET status = 'FAILED', error_message = ?2, attempts = attempts + 1 WHERE id = ?1",
            params![id, error_message],
        )
        .map_err(|e| format!("Error marcando fallida: {e}"))?;
        Ok(())
    }

    pub fn delete_operation(&self, id: i64) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        conn.execute("DELETE FROM offline_queue WHERE id = ?1", params![id])
            .map_err(|e| format!("Error eliminando operación: {e}"))?;
        Ok(())
    }

    pub fn stats(&self) -> Result<OfflineStats, String> {
        let conn = self.conn.lock().map_err(|_| "Lock SQLite envenenado".to_string())?;
        let cached_entries: i64 = conn
            .query_row("SELECT COUNT(*) FROM http_cache", [], |r| r.get(0))
            .unwrap_or(0);
        let pending_operations: i64 = conn
            .query_row("SELECT COUNT(*) FROM offline_queue WHERE status = 'PENDING'", [], |r| r.get(0))
            .unwrap_or(0);
        let failed_operations: i64 = conn
            .query_row("SELECT COUNT(*) FROM offline_queue WHERE status = 'FAILED'", [], |r| r.get(0))
            .unwrap_or(0);
        let synced_operations: i64 = conn
            .query_row("SELECT COUNT(*) FROM offline_queue WHERE status = 'SYNCED'", [], |r| r.get(0))
            .unwrap_or(0);

        Ok(OfflineStats {
            cached_entries,
            pending_operations,
            failed_operations,
            synced_operations,
            db_path: self.db_path.clone(),
        })
    }
}
