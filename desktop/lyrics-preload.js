const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ttLyrics', {
  onLine: cb => ipcRenderer.on('tt:lyric', (e, d) => cb(d || {})),
  close: () => ipcRenderer.send('tt:lyrics-close'),
  media: a => ipcRenderer.send('tt:lyrics-media', String(a)),
});
