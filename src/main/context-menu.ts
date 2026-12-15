import { Menu, type BrowserWindow, type ContextMenuParams, type MenuItemConstructorOptions, type WebContents } from 'electron'

/**
 * Rechtsklick-Menü (Ausschneiden, Kopieren, Einfügen …).
 *
 * Electron bringt von sich aus kein Kontextmenü mit – ohne dieses Menü passiert bei einem
 * Rechtsklick in ein Eingabefeld nichts, und Einfügen per Maus ist nicht möglich.
 */
export function buildContextMenuTemplate(params: ContextMenuParams, wc: WebContents): MenuItemConstructorOptions[] {
  const flags = params.editFlags
  const items: MenuItemConstructorOptions[] = []

  // Rechtschreibung: Vorschläge für ein rot unterstrichenes Wort
  if (params.isEditable && params.misspelledWord) {
    const suggestions = params.dictionarySuggestions.slice(0, 5)
    if (suggestions.length) {
      for (const word of suggestions) items.push({ label: word, click: () => wc.replaceMisspelling(word) })
    } else {
      items.push({ label: 'Keine Vorschläge', enabled: false })
    }
    items.push(
      { label: 'Zum Wörterbuch hinzufügen', click: () => wc.session.addWordToSpellCheckerDictionary(params.misspelledWord) },
      { type: 'separator' }
    )
  }

  if (params.isEditable) {
    items.push(
      { id: 'undo', label: 'Rückgängig', accelerator: 'CmdOrCtrl+Z', enabled: flags.canUndo, click: () => wc.undo() },
      { id: 'redo', label: 'Wiederholen', accelerator: 'CmdOrCtrl+Y', enabled: flags.canRedo, click: () => wc.redo() },
      { type: 'separator' },
      { id: 'cut', label: 'Ausschneiden', accelerator: 'CmdOrCtrl+X', enabled: flags.canCut, click: () => wc.cut() },
      { id: 'copy', label: 'Kopieren', accelerator: 'CmdOrCtrl+C', enabled: flags.canCopy, click: () => wc.copy() },
      { id: 'paste', label: 'Einfügen', accelerator: 'CmdOrCtrl+V', enabled: flags.canPaste, click: () => wc.paste() },
      { type: 'separator' },
      { id: 'selectAll', label: 'Alles auswählen', accelerator: 'CmdOrCtrl+A', enabled: flags.canSelectAll, click: () => wc.selectAll() }
    )
  } else if (params.selectionText.trim()) {
    // Markierter Text außerhalb von Eingabefeldern (z. B. Speicherort)
    items.push({ id: 'copy', label: 'Kopieren', accelerator: 'CmdOrCtrl+C', click: () => wc.copy() })
  }

  return items
}

export function setupContextMenu(win: BrowserWindow): void {
  win.webContents.on('context-menu', (_event, params) => {
    const template = buildContextMenuTemplate(params, win.webContents)
    if (!template.length) return
    const menu = Menu.buildFromTemplate(template)
    // Für den automatischen Test: zuletzt geöffnetes Menü merken
    if (process.env.FAKTURO_TEST === '1') (globalThis as Record<string, unknown>).__fakturoContextMenu = menu
    menu.popup({ window: win })
  })
}
