# Cootranar Desktop (Tauri 2 + Rust + SQLite Offline-First)

Aplicación de escritorio nativa para **Cootranar**, construida sobre la interfaz React + Tailwind de `Cootranarfront2` empaquetada con **Tauri 2 (Rust)** y **SQLite embebido** para operar sin conexión a internet.

## Arquitectura Offline-First
- **Frontend (React 19 + Vite + Tailwind):** fuentes (`@fontsource/*`) e íconos (`material-symbols`) empaquetados localmente (cero dependencias de CDN al iniciar sin internet).
- **Backend nativo en Rust (`src-tauri/`):**
  - `src-tauri/src/db.rs`: base de datos **SQLite** local en modo WAL (`cootranar_offline.db` dentro de `AppData`) con dos tablas:
    - `http_cache`: guarda respuestas `GET` descifradas para consultar módulos sin internet.
    - `offline_queue`: cola FIFO (*Outbox*) para operaciones `POST`/`PUT`/`PATCH`/`DELETE` realizadas sin conexión.
  - `src-tauri/src/lib.rs`: expone comandos Tauri (`offline_save_cache`, `offline_get_cache`, `offline_enqueue`, `offline_list_queue`, `offline_mark_synced`, `offline_mark_failed`, `offline_stats`, etc.).
- **Sincronización automática (`src/infrastructure/offline/`):**
  - `httpClient.ts` intercepta errores de red, sirve consultas desde SQLite y encola escrituras offline.
  - `syncEngine.ts` reenvía la cola automáticamente en orden FIFO al recuperar conexión.
  - `OfflineStatusWidget.tsx` muestra el estado de red y el panel de sincronización en vivo.

## Requisitos en Windows (una sola vez)
1. **Rust (rustup + cargo):**
   ```powershell
   winget install Rustlang.Rustup
   ```
2. **Visual Studio C++ Build Tools (MSVC):**
   ```powershell
   winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```
3. **WebView2:** ya incluido en Windows 10/11.

## Comandos
```powershell
pnpm install
pnpm tauri:dev     # Ejecuta ventana nativa Tauri + Vite en modo desarrollo
pnpm tauri:build   # Genera el instalador nativo .msi / .exe en src-tauri/target/release/bundle/
```
