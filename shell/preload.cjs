// The little the screen may ask of the window, and what the window tells it.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("shell", {
  mac: process.platform === "darwin",
  signIn: (url) => ipcRenderer.invoke("signIn", String(url)),
  on: (fn) => ipcRenderer.on("shell", (e, type, data) => fn(type, data)),
});
