const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ttDesktop', {
  platform: process.platform,
  server: () => ipcRenderer.invoke('tt:server'),
  setServer: on => ipcRenderer.invoke('tt:server-set', on),
  // music files opened with Tune Tune (double-click, "Open with", default app)
  onOpenFiles: cb => { ipcRenderer.on('tt:open-files', (e, files) => cb(files)); ipcRenderer.send('tt:ready'); },
  used: () => ipcRenderer.send('tt:used'),
  setRemind: d => ipcRenderer.send('tt:remind', typeof d === 'number' ? d : !!d),
  playing: on => ipcRenderer.send('tt:playing', !!on),
  onMedia: cb => ipcRenderer.on('tt:media', (e, a) => cb(a)),
  defaultApp: () => ipcRenderer.invoke('tt:default-app'),
  // floating lyrics window
  lyricsWin: on => ipcRenderer.invoke('tt:lyrics-win', !!on),
  lyric: d => ipcRenderer.send('tt:lyric', d),
  onLyricsClosed: cb => ipcRenderer.on('tt:lyrics-closed', () => cb()),
  // music alarm (rings from the tray)
  setAlarm: at => ipcRenderer.send('tt:alarm-set', +at || 0),
  onAlarm: cb => ipcRenderer.on('tt:alarm', () => cb()),
  // Discord status
  presenceOk: () => ipcRenderer.invoke('tt:presence-ok'),
  presence: d => ipcRenderer.send('tt:presence', d || null),
});
