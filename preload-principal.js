// Janela principal: é o próprio site do Runtime, com um botão a mais para as telas do app
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('runtimeApp', {
  abrirTelas: () => ipcRenderer.invoke('abrirConfigTelas'),
  versao: () => ipcRenderer.invoke('versao'),
  tentar: () => ipcRenderer.invoke('tentarDeNovo')
});
