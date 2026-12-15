import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export interface AppPaths {
  /** %APPDATA%\Fakturo */
  root: string
  /** %APPDATA%\Fakturo\Daten – Kunden, Produkte, Rechnungen, Einstellungen (JSON) */
  data: string
  /** %APPDATA%\Fakturo\Rechnungen – Archiv der per E-Mail versendeten PDFs */
  archive: string
  /** %APPDATA%\Fakturo\System – interne Dateien von Electron/Chromium (Cache usw.) */
  system: string
}

/**
 * Legt eine übersichtliche Ordnerstruktur an. Muss VOR app.ready aufgerufen werden.
 * Bewusst unter %APPDATA% (nicht "Dokumente"), weil der Dokumente-Ordner unter Windows
 * häufig automatisch mit OneDrive synchronisiert wird – die Daten sollen lokal bleiben.
 */
export function setupPaths(): AppPaths {
  const root =
    process.env.FAKTURO_HOME ||
    join(app.getPath('appData'), app.isPackaged ? 'Fakturo' : 'Fakturo-Dev')

  const paths: AppPaths = {
    root,
    data: join(root, 'Daten'),
    archive: join(root, 'Rechnungen'),
    system: join(root, 'System')
  }
  for (const dir of Object.values(paths)) mkdirSync(dir, { recursive: true })

  app.setPath('userData', root)
  app.setPath('sessionData', paths.system)
  app.setPath('crashDumps', join(paths.system, 'Crashpad'))
  app.setAppLogsPath(join(paths.system, 'Logs'))
  return paths
}
