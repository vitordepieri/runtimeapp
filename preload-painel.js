const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rt', {
  estado: () => ipcRenderer.invoke('estado'),
  salvar: cfg => ipcRenderer.invoke('salvar', cfg),
  abrir: id => ipcRenderer.invoke('abrir', id),
  fechar: id => ipcRenderer.invoke('fechar', id),
  recarregar: () => ipcRenderer.invoke('recarregar'),
  identificar: () => ipcRenderer.invoke('identificar'),
  abrirSite: () => ipcRenderer.invoke('abrirSite'),
  aoMudar: fn => ipcRenderer.on('estado', (e, s) => fn(s))
});
