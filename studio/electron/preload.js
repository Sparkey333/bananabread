const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studioAPI', {
  loadProjects: () => ipcRenderer.invoke('studio:loadProjects'),
  saveState: (state) => ipcRenderer.invoke('studio:saveState', state),
  runAutomation: () => ipcRenderer.invoke('studio:runAutomation'),
  paths: () => ipcRenderer.invoke('studio:paths'),
});
