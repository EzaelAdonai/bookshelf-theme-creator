// The Windows app: one window around "Bookshelf Theme Creator.html". Nothing here goes online:
// the only thing it sends is a theme, to a Kindle on the same Wi-Fi, when asked to.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, session, shell } = require("electron");
const fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
const kindle = require("./kindle.js");

const ROOT = path.join(__dirname, ".."), HOME = "app://creator/";
const PAGES = { "/": "Bookshelf Theme Creator.html", "/starter.js": "starter.js" };
const RULES = "default-src 'self' 'unsafe-inline' blob: data:; object-src 'none'; frame-src 'none'; form-action 'none'";

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// "Bookshelf.zip", then "Bookshelf (2).zip", so an earlier zip is never overwritten
function freeName(dir, name) {
  const { name: stem, ext } = path.parse(name);
  let file = path.join(dir, name);
  for (let i = 2; fs.existsSync(file); i++) file = path.join(dir, `${stem} (${i})${ext}`);
  return file;
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle("app", async req => {
    const file = PAGES[decodeURIComponent(new URL(req.url).pathname)];
    if (!file) return new Response("Not found", { status: 404 });
    const res = await net.fetch(pathToFileURL(path.join(ROOT, file)).href);
    return new Response(res.body, { headers: { "content-type": file.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8", "content-security-policy": RULES } });
  });

  // The page may use the theme folder that was picked, and nothing else.
  const ours = (kind, url) => kind === "fileSystem" && String(url || "").startsWith("app://creator");
  session.defaultSession.setPermissionCheckHandler((_, kind, origin) => ours(kind, origin));
  session.defaultSession.setPermissionRequestHandler((_, kind, done, d) => done(ours(kind, d.requestingUrl)));
  // Windows' own folders, and Desktop, Documents or Downloads as a whole, are off limits to the page.
  session.defaultSession.on("file-system-access-restricted", async (_, d, answer) => {
    const { response } = await dialog.showMessageBox(win, {
      type: "info", buttons: ["Choose another folder", "Cancel"], defaultId: 0, cancelId: 1, noLink: true,
      message: "This folder can't be used.", detail: "Windows keeps important files there. Put your theme in a folder of its own, for example inside Documents, and choose that one.",
    });
    answer(response === 0 ? "tryAgain" : "deny");
  });
  session.defaultSession.on("will-download", (_, item) => {
    const file = freeName(app.getPath("downloads"), path.basename(item.getFilename()));
    item.setSavePath(file);
    item.once("done", (_, state) => state === "completed" ? shell.showItemInFolder(file)
      : dialog.showMessageBox(win, { type: "error", message: "The zip could not be saved to your Downloads folder." }));
  });

  let sending = null;
  ipcMain.handle("kindle-send", async (e, job) => {
    if (!e.senderFrame || e.senderFrame.url !== HOME || sending) return { error: "A theme is already on its way." };
    const stop = sending = new AbortController();
    try {
      return await kindle.send({ ...job, signal: stop.signal, onStep: step => { if (!e.sender.isDestroyed()) e.sender.send("kindle-step", step); } });
    } catch (err) {
      if (stop.signal.aborted) return { stopped: true };
      if (err instanceof kindle.Trouble) return { error: err.message, field: err.field };
      return { error: "Something went wrong while sending: " + err.message };
    } finally { sending = null; }
  });
  ipcMain.handle("kindle-near", e => e.senderFrame && e.senderFrame.url === HOME ? kindle.near() : []);
  ipcMain.on("kindle-stop", () => { if (sending) sending.abort(); });

  win = new BrowserWindow({
    width: 1400, height: 960, minWidth: 720, minHeight: 560, show: false, backgroundColor: "#37443a",
    title: "Bookshelf Theme Creator", icon: path.join(__dirname, "icon.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
  });
  win.once("ready-to-show", () => win.show());
  win.on("page-title-updated", e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e, url) => { if (url !== HOME) e.preventDefault(); });
  win.webContents.on("will-prevent-unload", e => { // closing with unsaved changes
    const close = dialog.showMessageBoxSync(win, {
      type: "warning", buttons: ["Keep editing", "Close without saving"], defaultId: 0, cancelId: 0, noLink: true,
      message: "Your changes are not saved.", detail: "If you close now, they will be lost.",
    });
    if (close === 1) e.preventDefault();
  });
  win.loadURL(HOME);
});
app.on("window-all-closed", () => app.quit());
