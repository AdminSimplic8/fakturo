import { app, BrowserWindow, Menu, shell } from 'electron'
import { join } from 'node:path'
import { setupPaths } from './paths'
import { Database } from './store'
import { registerIpc } from './ipc'
import { setupContextMenu } from './context-menu'

// Ordnerstruktur muss vor "ready" feststehen
const paths = setupPaths()

// Oberfläche immer auf Deutsch (z. B. Datumsfelder als TT.MM.JJJJ – auch bei englischem Windows)
app.commandLine.appendSwitch('lang', 'de')

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let mainWindow: BrowserWindow | null = null
  const isWin = process.platform === 'win32'
  const isMac = process.platform === 'darwin'

  function createWindow(): void {
    mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1100,
      minHeight: 700,
      show: false,
      title: 'Fakturo',
      backgroundColor: '#f6f7fb',
      titleBarStyle: 'hidden',
      // Windows: native Fensterknöpfe (Minimieren/Maximieren/Schließen) über dem eigenen Design
      ...(isWin ? { titleBarOverlay: { color: '#f6f7fb', symbolColor: '#475569', height: 44 } } : {}),
      ...(isMac ? { trafficLightPosition: { x: 18, y: 16 } } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: true
      }
    })

    // Rechtsklick-Menü mit Ausschneiden/Kopieren/Einfügen für alle Eingabefelder
    setupContextMenu(mainWindow)

    mainWindow.once('ready-to-show', () => {
      if (process.env.FAKTURO_HIDDEN !== '1') mainWindow?.show()
    })

    // Externe Links im Standardbrowser öffnen, niemals in der App
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
      return { action: 'deny' }
    })
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (url !== mainWindow?.webContents.getURL()) event.preventDefault()
    })

    if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
      void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
      void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
    }
  }

  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    if (isWin) app.setAppUserModelId('de.fakturo.app')
    // Unter Windows kein klassisches Menü – unter macOS ein Minimalmenü (Kopieren/Einfügen)
    Menu.setApplicationMenu(isMac ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null)

    const db = new Database(paths.data)
    registerIpc(db, paths)
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (!isMac) app.quit()
  })
}
