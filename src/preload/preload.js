'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aqm', {
  getState: () => ipcRenderer.invoke('state:get'),
  onState: (cb) => {
    const h = (_e, st) => cb(st);
    ipcRenderer.on('state', h);
    return () => ipcRenderer.removeListener('state', h);
  },
  onTab: (cb) => ipcRenderer.on('settings:tab', (_e, t) => cb(t)),
  onAuthChanged: (cb) => ipcRenderer.on('auth:changed', () => cb()),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  resetSettings: () => ipcRenderer.invoke('settings:reset'),
  refresh: () => ipcRenderer.invoke('refresh:now'),
  authStatus: () => ipcRenderer.invoke('auth:status'),
  login: (id) => ipcRenderer.invoke('auth:login', id),
  logout: (id) => ipcRenderer.invoke('auth:logout', id),
  importDesktop: () => ipcRenderer.invoke('auth:import-desktop'),
  pasteCookie: (id, value) => ipcRenderer.invoke('auth:paste-cookie', { id, value }),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  testHotkeys: () => ipcRenderer.invoke('hotkeys:test'),
  resize: (width, height) => ipcRenderer.send('widget:resize', { width, height }),
  menu: () => ipcRenderer.send('widget:menu'),
  dragStart: () => ipcRenderer.send('widget:drag-start'),
  dragEnd: () => ipcRenderer.send('widget:drag-end'),
  hide: () => ipcRenderer.send('widget:hide'),
  openSettings: (tab) => ipcRenderer.send('open:settings', tab),
  openExternal: (url) => ipcRenderer.send('open:external', url),
  quit: () => ipcRenderer.send('app:quit'),
});
