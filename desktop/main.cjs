// The desktop app: the built web app in its own window, served from disk through `app://yearn`.
const { app, BrowserWindow, Menu, net, protocol, session, shell, screen } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const ORIGIN = 'app://yearn'
const DIST = path.join(__dirname, '..', 'dist')
const isMac = process.platform === 'darwin'
let win = null

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
])
app.userAgentFallback = `${app.userAgentFallback} YearnDesktop/${app.getVersion()}`
app.setAppUserModelId('app.yearn.couples')
if (app.isPackaged) app.setAsDefaultProtocolClient('yearn')

/** Files from `dist`, and the app itself for any address that is not a file. */
function serve(request) {
  const { pathname } = new URL(request.url)
  const file = path.normalize(path.join(DIST, decodeURIComponent(pathname)))
  const inside = file.startsWith(DIST + path.sep)
  if (inside && path.extname(file)) {
    if (!fs.existsSync(file)) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  }
  return net.fetch(pathToFileURL(path.join(DIST, 'index.html')).toString())
}

/** `yearn://join/ABCD2345` from an invite opens the matching screen. Nothing else is accepted. */
function linkFrom(args) {
  const link = args.find((arg) => /^yearn:\/\/join\/[A-Za-z0-9-]{4,16}\/?$/.test(arg))
  return link ? `/join/${link.split('/')[3]}` : null
}

const stateFile = () => path.join(app.getPath('userData'), 'window.json')
function savedBounds() {
  try {
    const bounds = JSON.parse(fs.readFileSync(stateFile(), 'utf8'))
    const area = screen.getDisplayMatching(bounds).workArea
    const visible = bounds.x < area.x + area.width - 80 && bounds.x + bounds.width > area.x + 80 && bounds.y >= area.y - 8 && bounds.y < area.y + area.height - 80
    return visible ? bounds : {}
  } catch {
    return {}
  }
}

const go = (to) => win?.webContents.executeJavaScript(`history.pushState(null, '', ${JSON.stringify(to)}); dispatchEvent(new PopStateEvent('popstate'))`)

function open(to = '/') {
  const bounds = savedBounds()
  win = new BrowserWindow({
    width: 1280, height: 820, ...bounds, minWidth: 420, minHeight: 560,
    show: false, title: 'Yearn', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  if (bounds.maximized) win.maximize()
  win.once('ready-to-show', () => win.show())
  win.on('close', () => {
    fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }))
  })
  win.on('closed', () => { win = null })
  // Links to the outside world open in the person's own browser, and the window itself never leaves the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https|mailto):/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${ORIGIN}/`)) {
      event.preventDefault()
      if (url.startsWith('https:')) void shell.openExternal(url)
    }
  })
  void win.loadURL(ORIGIN + to)
}

function menu() {
  const page = (label, to) => ({ label, click: () => go(to) })
  return Menu.buildFromTemplate([
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { label: 'Go', submenu: [page('Today', '/today'), page('Talk', '/talk'), page('Explore', '/explore'), page('Plans', '/plans'), page('Us', '/us'), page('Repair', '/repair'), { type: 'separator' }, page('Settings', '/settings')] },
    { label: 'View', submenu: [{ role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
  ])
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_event, args) => {
    if (!win) return open(linkFrom(args) ?? '/')
    if (win.isMinimized()) win.restore()
    win.focus()
    const to = linkFrom(args)
    if (to) void go(to)
  })
  app.on('open-url', (event, url) => {
    event.preventDefault()
    const to = linkFrom([url])
    if (to) win ? void go(to) : app.whenReady().then(() => open(to))
  })
  void app.whenReady().then(() => {
    protocol.handle('app', serve)
    const allowed = new Set(['media', 'notifications', 'clipboard-sanitized-write'])
    session.defaultSession.setPermissionRequestHandler((contents, permission, done) =>
      done(allowed.has(permission) && contents.getURL().startsWith(`${ORIGIN}/`)))
    Menu.setApplicationMenu(menu())
    if (!win) open(linkFrom(process.argv) ?? '/')
    app.on('activate', () => { if (!win) open() })
  })
  app.on('window-all-closed', () => { if (!isMac) app.quit() })
}
