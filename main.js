
const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  dialog,
  shell,
  session
} = require('electron');

app.setName('SimpleOS');

const fs = require('node:fs/promises');
const path = require('node:path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { autoUpdater } = require('electron-updater');

const execFileAsync = promisify(execFile);

let win;
let views = new Map();
let securityHidden = new Set();
let active = null;
let next = 1;
let ready = false;

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = false;

const exts = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.heic'];

function bounds() {
  if (!win || win.isDestroyed()) return;

  if (active !== null && views.has(active)) {
    const [w, h] = win.getContentSize();

    views.get(active).setBounds({
      x: 0,
      y: 162,
      width: w,
      height: Math.max(1, h - 162)
    });
  }
}

function sendTabs() {
  if (!win || win.isDestroyed()) return;

  win.webContents.send('tabs', {
    active,
    tabs: [...views].map(([id, v]) => ({
      id,
      title: v.webContents.getTitle() || 'New tab',
      url: v.webContents.getURL()
    }))
  });
}

function showSecurityWarning(address, error) {
  const view = views.get(active);

  if (view && win && !win.isDestroyed()) {
    securityHidden.add(active);
    win.contentView.removeChildView(view);

    win.webContents.send('browser:security-warning', {
      address: String(address || ''),
      error: error || 'This address is not allowed.'
    });
  }
}

function switchTab(id) {
  if (!win || win.isDestroyed()) return;

  if (
    active !== null &&
    views.has(active) &&
    !securityHidden.has(active)
  ) {
    win.contentView.removeChildView(views.get(active));
  }

  active = id;

  if (active !== null && views.has(active)) {
    if (!securityHidden.has(active)) {
      win.contentView.addChildView(views.get(active));
      bounds();
    }
  }

  sendTabs();
}

function url(s) {
  s = String(s || '').trim();

  if (!s) return 'https://www.google.com';

  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    if (/^https?:\/\//i.test(s)) return s;

    throw new Error('SimpleBrowse blocked an unsupported URL scheme.');
  }

  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(s)) {
    return 'https://' + s;
  }

  return 'https://www.google.com/search?q=' + encodeURIComponent(s);
}

function isAllowedWebUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function guardNavigation(event, details) {
  const target = details?.url || details;

  if (!isAllowedWebUrl(target)) {
    event.preventDefault();
    console.warn('SimpleBrowse blocked unsupported navigation:', target);
  }
}

function createTab(initialUrl) {
  if (!win || win.isDestroyed()) return;

  const id = next++;

  const v = new WebContentsView({
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const wc = v.webContents;

  wc.setWindowOpenHandler(() => ({ action: 'deny' }));

  wc.on('will-navigate', guardNavigation);
  wc.on('will-redirect', guardNavigation);

  wc.on('page-title-updated', sendTabs);
  wc.on('did-navigate', sendTabs);
  wc.on('did-navigate-in-page', sendTabs);
  wc.on('did-fail-load', sendTabs);

  // Browser keyboard shortcuts.
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const key = input.key.toLowerCase();
    const control = input.control || input.meta;
    const shift = input.shift;

    if (control && key === 'r') {
      event.preventDefault();
      wc.reload();
      return;
    }

    if (input.key === 'F5') {
      event.preventDefault();
      wc.reload();
      return;
    }

    if (control && key === 't') {
      event.preventDefault();
      createTab();
      return;
    }

    if (control && key === 'w') {
      event.preventDefault();
      closeBrowserTab(id);
      return;
    }

    if (control && key === 'tab') {
      event.preventDefault();
      moveTab(shift ? -1 : 1);
      return;
    }

    if (input.alt && input.key === 'ArrowLeft') {
      event.preventDefault();

      if (wc.navigationHistory.canGoBack()) {
        wc.navigationHistory.goBack();
      }

      return;
    }

    if (input.alt && input.key === 'ArrowRight') {
      event.preventDefault();

      if (wc.navigationHistory.canGoForward()) {
        wc.navigationHistory.goForward();
      }

      return;
    }

    if (control && key === 'l') {
      event.preventDefault();
      win.webContents.send('browser:focus-address');
    }
  });

  views.set(id, v);
  switchTab(id);

const startPage = path.join(
  __dirname,
  'src',
  'browser',
  'start.html'
);

const loading = initialUrl
  ? wc.loadURL(url(initialUrl))
  : wc.loadFile(startPage);

loading.catch(error => {
  console.warn('Browser navigation failed:', error.message);
});

  return id;
}

function moveTab(direction) {
  const ids = [...views.keys()];
  if (!ids.length) return;

  let index = ids.indexOf(active);
  index = (index + direction + ids.length) % ids.length;

  switchTab(ids[index]);
}

function closeBrowserTab(id) {
  if (!views.has(id)) return;

  const view = views.get(id);

  if (active === id) {
    switchTab(null);
  }

  securityHidden.delete(id);
  views.delete(id);

  if (!view.webContents.isDestroyed()) {
    view.webContents.close();
  }

  if (views.size) {
    if (active === null || !views.has(active)) {
      switchTab(views.keys().next().value);
    }
  } else {
    createTab();
  }

  sendTabs();
}

app.whenReady().then(() => {
  // Websites cannot request permissions without our approval.
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      console.log('SimpleBrowse denied permission:', permission);
      callback(false);
    }
  );

  session.defaultSession.setPermissionCheckHandler(() => false);

  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  win.setFullScreen(true);

  win.on('resize', bounds);

  // Prevent Ctrl+R/F5 from reloading the SimpleOS interface.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;

    const key = input.key.toLowerCase();
    const control = input.control || input.meta;

    if ((control && key === 'r') || input.key === 'F5') {
      event.preventDefault();

      const wc = views.get(active)?.webContents;

      if (wc && !wc.isDestroyed()) {
        wc.reload();
      }

      return;
    }

    if (control && key === 't') {
      event.preventDefault();
      createTab();
      return;
    }

    if (control && key === 'w') {
      event.preventDefault();

      if (active !== null) {
        closeBrowserTab(active);
      }

      return;
    }

    if (control && key === 'tab') {
      event.preventDefault();
      moveTab(input.shift ? -1 : 1);
      return;
    }

    if (control && key === 'l') {
      event.preventDefault();
      win.webContents.send('browser:focus-address');
    }
  });

  if (app.isPackaged && process.platform === 'win32') {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(
        e => console.warn('Update check:', e.message)
      );
    }, 12000);
  }
});

app.on('window-all-closed', () => app.quit());

// Browser tab handlers
ipcMain.handle('tab:new', (_, u) => createTab(u));

ipcMain.handle('tab:switch', (_, id) => {
  if (views.has(id)) switchTab(id);
});

ipcMain.handle('tab:close', (_, id) => closeBrowserTab(id));

ipcMain.handle('tab:nav', async (_, action, value) => {
  const view = views.get(active);
  const wc = view?.webContents;

  if (!wc || wc.isDestroyed()) {
    return { ok: false, error: 'No active tab.' };
  }

  // Restore the exact browser view hidden by the security warning.
  if (action === 'security:return') {
    if (securityHidden.has(active)) {
      securityHidden.delete(active);
      win.contentView.addChildView(view);
      bounds();
    }

    win.webContents.send('browser:security-clear');

    return { ok: true };
  }

  if (action === 'go') {
    let destination;

    try {
      destination = url(value);
    } catch (error) {
      showSecurityWarning(value, error.message);

      return {
        ok: false,
        blocked: true,
        error: error.message
      };
    }

    // Restore the view if a warning was previously showing.
    if (securityHidden.has(active)) {
      securityHidden.delete(active);
      win.contentView.addChildView(view);
      bounds();
    }

    win.webContents.send('browser:security-clear');

    try {
      await wc.loadURL(destination);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: 'This website could not be loaded.'
      };
    }
  }

  if (action === 'back') {
    if (securityHidden.has(active)) {
      return { ok: false, error: 'Return to the page first.' };
    }

    if (wc.navigationHistory.canGoBack()) {
      wc.navigationHistory.goBack();
    }

    return { ok: true };
  }

  if (action === 'forward') {
    if (securityHidden.has(active)) {
      return { ok: false, error: 'Return to the page first.' };
    }

    if (wc.navigationHistory.canGoForward()) {
      wc.navigationHistory.goForward();
    }

    return { ok: true };
  }

  if (action === 'refresh') {
    if (securityHidden.has(active)) {
      return { ok: false, error: 'Return to the page first.' };
    }

    wc.reload();
    return { ok: true };
  }

  return { ok: true };
});

ipcMain.handle('tab:hide', () => switchTab(null));

// Files
ipcMain.handle('files:places', () => ({
  Home: app.getPath('home'),
  Pictures: app.getPath('pictures'),
  Documents: app.getPath('documents'),
  Downloads: app.getPath('downloads')
}));

async function valid(p) {
  const real = await fs.realpath(p);
  const home = await fs.realpath(app.getPath('home'));

  if (real !== home && !real.startsWith(home + path.sep)) {
    throw Error('Outside your home folder');
  }

  return real;
}

ipcMain.handle('files:list', async (_, p) => {
  const real = await valid(p);
  const entries = await fs.readdir(real, { withFileTypes: true });

  return {
    folder: real,
    items: entries
      .filter(x => !x.isSymbolicLink())
      .slice(0, 400)
      .map(x => ({ name: x.name, dir: x.isDirectory() }))
      .sort((a, b) =>
        Number(b.dir) - Number(a.dir) ||
        a.name.localeCompare(b.name)
      )
  };
});

ipcMain.handle('files:open', async (_, p) => shell.openPath(await valid(p)));

ipcMain.handle('files:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Photos', extensions: exts.map(x => x.slice(1)) }]
  });

  return r.canceled ? [] : r.filePaths;
});

ipcMain.handle('files:destination', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openDirectory', 'createDirectory'],
    defaultPath: app.getPath('pictures')
  });

  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('files:copy', async (_, files, dest) => {
  if (!Array.isArray(files) || files.length > 1000) {
    throw Error('Too many files');
  }

  const d = await fs.realpath(dest);
  let copied = 0;
  let skipped = 0;

  for (const f of files) {
    try {
      if (!exts.includes(path.extname(f).toLowerCase())) {
        throw Error('Unsupported');
      }

      const name = path.basename(f);
      const ext = path.extname(name);
      const base = path.basename(name, ext);
      let n = 0;

      while (n < 1000) {
        try {
          await fs.copyFile(
            f,
            path.join(d, n ? `${base} (${n})${ext}` : name),
            require('node:fs').constants.COPYFILE_EXCL
          );

          copied++;
          break;
        } catch (e) {
          if (e.code !== 'EEXIST') throw e;
          n++;
        }
      }

      if (n === 1000) skipped++;
    } catch {
      skipped++;
    }
  }

  return { copied, skipped };
});

// Wallpaper
ipcMain.handle('wall:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    filters: [{
      name: 'Wallpaper',
      extensions: ['jpg', 'jpeg', 'png', 'webp']
    }]
  });

  if (r.canceled) return null;

  const f = r.filePaths[0];
  const b = await fs.readFile(f);

  if (b.length > 5e6) {
    throw Error('Wallpaper must be under 5 MB');
  }

  return (
    'data:image/' +
    (path.extname(f).toLowerCase() === '.png' ? 'png' : 'jpeg') +
    ';base64,' +
    b.toString('base64')
  );
});

// Startup
ipcMain.handle('startup:get', () =>
  app.isPackaged && process.platform === 'win32'
    ? app.getLoginItemSettings().openAtLogin
    : false
);

ipcMain.handle('startup:set', (_, value) => {
  if (!app.isPackaged || process.platform !== 'win32') {
    throw Error('Install SimpleOS first');
  }

  app.setLoginItemSettings({
    openAtLogin: !!value,
    path: process.execPath
  });

  return app.getLoginItemSettings().openAtLogin;
});

// Updates
ipcMain.handle('update:check', async () => {
  if (!app.isPackaged) {
    throw Error('Only available in installed version');
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;

  return (await autoUpdater.checkForUpdates())?.updateInfo?.version;
});

autoUpdater.on('update-downloaded', () => {
  ready = true;

  if (win && !win.isDestroyed()) {
    win.webContents.send('update:ready');
  }
});

ipcMain.handle('update:install', () => {
  if (ready) autoUpdater.quitAndInstall(false, true);
});

ipcMain.handle('app:quit', () => app.quit());

// Recommended files
ipcMain.handle('files:recommended', async () => {
  const dirs = [
    app.getPath('pictures'),
    app.getPath('documents'),
    app.getPath('downloads')
  ];

  const out = [];

  for (const dir of dirs) {
    try {
      for (const e of (
        await fs.readdir(dir, { withFileTypes: true })
      ).slice(0, 150)) {
        if (!e.isFile() || e.name.startsWith('.')) continue;

        const p = path.join(dir, e.name);
        const s = await fs.stat(p);

        out.push({
          name: e.name,
          path: p,
          modified: s.mtimeMs,
          image: exts.includes(path.extname(e.name).toLowerCase())
        });
      }
    } catch {}
  }

  return out.sort((a, b) => b.modified - a.modified).slice(0, 12);
});

// Photo preview
ipcMain.handle('files:preview', async (_, p) => {
  const real = await valid(p);
  const ext = path.extname(real).toLowerCase();

  if (!['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'].includes(ext)) {
    return null;
  }

  const s = await fs.stat(real);

  if (!s.isFile() || s.size > 5 * 1024 * 1024) return null;

  const b = await fs.readFile(real);

  const mime =
    ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
    ext === '.png' ? 'image/png' :
    ext === '.webp' ? 'image/webp' :
    ext === '.gif' ? 'image/gif' :
    'image/bmp';

  return 'data:' + mime + ';base64,' + b.toString('base64');
});

// SIMPLEOS WI-FI SYSTEM
async function runNetsh(args) {
  const { stdout } = await execFileAsync(
    'netsh',
    args,
    {
      windowsHide: true,
      encoding: 'utf8',
      timeout: 15000
    }
  );

  return stdout;
}

ipcMain.handle('wifi:get-status', async () => {
  try {
    const output = await runNetsh([
      'wlan', 'show', 'interfaces'
    ]);

    const state = output.match(/^\s*State\s*:\s*(.+)$/mi);
    const ssid = output.match(/^\s*SSID\s*:\s*(.+)$/mi);

    return {
      connected: state?.[1].trim().toLowerCase() === 'connected',
      network: ssid?.[1].trim() || null
    };
  } catch (error) {
    return {
      connected: false,
      network: null,
      error: error.message
    };
  }
});

ipcMain.handle('wifi:scan', async () => {
  try {
    const output = await runNetsh([
      'wlan', 'show', 'networks', 'mode=bssid'
    ]);

    const networks = [
      ...output.matchAll(/^\s*SSID\s+\d+\s*:\s*(.+)$/gmi)
    ]
      .map(match => match[1].trim())
      .filter(Boolean);

    return [...new Set(networks)];
  } catch {
    return [];
  }
});

ipcMain.handle('wifi:connect', async (_, ssid, password) => {
  let profilePath;

  try {
    if (typeof ssid !== 'string' || !ssid.trim() || ssid.length > 32) {
      throw new Error('Invalid Wi-Fi network name.');
    }

    if (typeof password !== 'string') {
      throw new Error('Invalid password.');
    }

    if (password.length > 0 && (password.length < 8 || password.length > 63)) {
      throw new Error('Wi-Fi passwords must be 8–63 characters.');
    }

    const xmlEscape = value => value.replace(/[<>&'"]/g, char => ({
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      "'": '&apos;',
      '"': '&quot;'
    })[char]);

    const openNetwork = password.length === 0;

    const security = openNetwork
      ? `
        <authentication>open</authentication>
        <encryption>none</encryption>
        <useOneX>false</useOneX>`
      : `
        <authentication>WPA2PSK</authentication>
        <encryption>AES</encryption>
        <useOneX>false</useOneX>`;

    const sharedKey = openNetwork ? '' : `
      <sharedKey>
        <keyType>passPhrase</keyType>
        <protected>false</protected>
        <keyMaterial>${xmlEscape(password)}</keyMaterial>
      </sharedKey>`;

    const profileName = `SimpleOS-${Date.now()}`;

    const xml = `<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
  <name>${xmlEscape(profileName)}</name>
  <SSIDConfig>
    <SSID>
      <name>${xmlEscape(ssid)}</name>
    </SSID>
  </SSIDConfig>
  <connectionType>ESS</connectionType>
  <connectionMode>manual</connectionMode>
  <MSM>
    <security>
      <authEncryption>
        ${security}
      </authEncryption>
      ${sharedKey}
    </security>
  </MSM>
</WLANProfile>`;

    profilePath = path.join(
      app.getPath('temp'),
      `simpleos-wifi-${process.pid}-${Date.now()}.xml`
    );

    await fs.writeFile(profilePath, xml, 'utf8');

    await runNetsh([
      'wlan', 'add', 'profile',
      `filename=${profilePath}`,
      'user=current'
    ]);

    await runNetsh([
      'wlan', 'connect',
      `name=${profileName}`,
      `ssid=${ssid}`
    ]);

    for (let i = 0; i < 15; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));

      const output = await runNetsh([
        'wlan', 'show', 'interfaces'
      ]);

      const state = output.match(/^\s*State\s*:\s*(.+)$/mi);
      const currentSSID = output.match(/^\s*SSID\s*:\s*(.+)$/mi);

      if (
        state?.[1].trim().toLowerCase() === 'connected' &&
        currentSSID?.[1].trim() === ssid
      ) {
        return { ok: true };
      }
    }

    throw new Error(
      "Windows couldn't connect. Check the password and try again."
    );

  } catch (error) {
    const details = [
      error.stderr?.trim(),
      error.stdout?.trim()
    ].filter(Boolean);

    return {
      ok: false,
      error: details.join('\n') || error.message
    };

  } finally {
    if (profilePath) {
      await fs.rm(profilePath, { force: true }).catch(() => {});
    }
  }
});

ipcMain.handle('wifi:disconnect', async () => {
  try {
    await runNetsh(['wlan', 'disconnect']);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error.stderr?.trim() || error.message
    };
  }
});
