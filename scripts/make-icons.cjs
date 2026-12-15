// Erzeugt build/icon.png (1024 px) aus dem SVG-Logo.
// electron-builder wandelt die PNG beim Windows-Build automatisch in eine .ico um.
// Aufruf: npm run icons
const { app, BrowserWindow } = require('electron')
const { writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')

const SIZE = 1024
const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#a855f7"/>
    </linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#g)"/>
  <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#shine)"/>
  <path d="M21 14h22a3 3 0 0 1 3 3v31l-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3V17a3 3 0 0 1 3-3Z" fill="#fff"/>
  <rect x="25" y="22.5" width="14" height="3.6" rx="1.8" fill="#6366f1"/>
  <rect x="25" y="30" width="9" height="3.6" rx="1.8" fill="#a5b4fc"/>
  <rect x="25" y="37.5" width="11" height="3.6" rx="1.8" fill="#c7d2fe"/>
</svg>`

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    width: SIZE,
    height: SIZE,
    frame: false,
    transparent: true,
    webPreferences: { offscreen: true }
  })
  win.webContents.setFrameRate(1)
  const html = `<html><body style="margin:0;background:transparent;overflow:hidden">${svg}</body></html>`
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  await new Promise((r) => setTimeout(r, 400))
  const image = await win.webContents.capturePage({ x: 0, y: 0, width: SIZE, height: SIZE })
  const out = join(__dirname, '..', 'build')
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'icon.png'), image.resize({ width: SIZE, height: SIZE, quality: 'best' }).toPNG())
  writeFileSync(join(__dirname, '..', 'resources', 'icon.png'), image.resize({ width: 256, height: 256, quality: 'best' }).toPNG())
  console.log('Icons geschrieben:', join(out, 'icon.png'))
  app.quit()
})
