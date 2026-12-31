const { contextBridge, ipcRenderer: ipc } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  ready: () => ipc.send('ready'),
  onWorld: f => ipc.on('world', (_, s) => f(s)),
  onRunning: f => ipc.on('running', (_, on) => f(on)),
  onCursor: f => ipc.on('cursor', (_, x, y) => f(x, y)),
  onAsk: f => ipc.on('ask', (_, what) => f(what)),
  state: () => ipc.invoke('state'),
  onState: f => ipc.on('state', (_, s) => f(s)),
  set: change => ipc.send('set', change),
  login: on => ipc.send('login', on),
  show: on => ipc.send('show', on),
  scene: what => ipc.send('scene', what),
  quit: () => ipc.send('quit'),
});
