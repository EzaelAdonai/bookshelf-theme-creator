// What the page can ask of Windows: send a zip to the Kindle, and how addresses start on this network.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("kindle", {
  send: (job, onStep) => {
    const hear = (_, step) => onStep(step);
    ipcRenderer.on("kindle-step", hear);
    return ipcRenderer.invoke("kindle-send", job).finally(() => ipcRenderer.off("kindle-step", hear));
  },
  near: () => ipcRenderer.invoke("kindle-near"),
  stop: () => ipcRenderer.send("kindle-stop"),
});
