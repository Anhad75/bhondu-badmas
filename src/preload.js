const { contextBridge, ipcRenderer: ipc } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  ready: () => ipc.send('ready'),
  onWorld: f => ipc.on('world', (_, s) => f(s)),
  onRunning: f => ipc.on('running', (_, on) => f(on)),
  onCursor: f => ipc.on('cursor', (_, x, y) => f(x, y)),
  onAsk: f => ipc.on('ask', (_, what) => f(what)),
});
