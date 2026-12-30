const { contextBridge, ipcRenderer } = require('electron');

const call = (n, ...a) => ipcRenderer.invoke(n, ...a);

contextBridge.exposeInMainWorld('so', {
  newTab: u => call('tab:new', u),
  connectWifi: (ssid, password) =>
  call('wifi:connect', ssid, password),
  switchTab: id => call('tab:switch', id),
  disconnectWifi: () => call('wifi:disconnect'),
  closeTab: id => call('tab:close', id),
  nav: (a, s) => call('tab:nav', a, s),
  hide: () => call('tab:hide'),
  onTabs: f => ipcRenderer.on('tabs', (_, s) => f(s)),
  recommended: () => call('files:recommended'),
  preview: p => call('files:preview', p),
  places: () => call('files:places'),
  list: p => call('files:list', p),
  open: p => call('files:open', p),
  pick: () => call('files:pick'),
  destination: () => call('files:destination'),
  copy: (f, d) => call('files:copy', f, d),
  wall: () => call('wall:pick'),
  startup: () => call('startup:get'),
  setStartup: v => call('startup:set', v),
  updates: () => call('update:check'),
  onUpdate: f => ipcRenderer.on('update:ready', f),
  install: () => call('update:install'),
  getWifiStatus: () =>
  ipcRenderer.invoke("wifi:get-status"),
  scanWifi: () =>
  ipcRenderer.invoke("wifi:scan"),
  onSecurityWarning: f =>
  ipcRenderer.on('browser:security-warning', (_, details) => f(details)),
  onSecurityClear: f =>
  ipcRenderer.on('browser:security-clear', f),
  quit: () => call('app:quit')
});