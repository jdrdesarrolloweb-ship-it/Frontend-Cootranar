# Cootranar Desktop (Tauri 2 + Rust + SQLite)

Empaquetador de escritorio **Offline-First** para Cootranar. Reutiliza directamente el código React de `../Cootranarfront2` (una sola base de código para Web y Desktop, sin duplicar pantallas).

## Cómo funciona
- **Web (`../Cootranarfront2`):** se sigue desplegando en Vercel con total normalidad. Cuando corre en navegador web con internet, el puente Tauri no se activa y la interfaz luce idéntica.
- **Desktop (`CootranarDesktop`):** `src-tauri/` compila el binario nativo en Rust + SQLite (`cootranar_offline.db` en `AppData`) y empaqueta el `dist/` generado por `../Cootranarfront2`.

## Comandos (dentro de `Frontends\CootranarDesktop`)
```powershell
pnpm install
pnpm tauri:dev     # Levanta ../Cootranarfront2 y abre la ventana nativa
pnpm tauri:build   # Compila ../Cootranarfront2 y genera el instalador .msi / .exe
```
