// Sends a theme zip to Bookshelf's "Browse and install theme packs" screen over the home network.
// What that screen accepts is described at the top of Bookshelf's lib/bookshelf_pack_install.lua.
const http = require("http"), os = require("os");

const MB = 1024 * 1024, nap = ms => new Promise(r => setTimeout(r, ms));
class Trouble extends Error { constructor(message, field) { super(message); this.field = field; } }

const GONE = "The Kindle stopped answering. Check that its screen still shows the address, then send again.";
const STALE = "The Kindle didn't accept that code. Check the code on its screen. After five wrong ones it closes, and you open it again for a new code.";

// "http://192.168.1.20:8765/#4821" or "192.168.1.20" -> { host, port }. Only addresses inside a home network.
function readAddress(text) {
  const m = /^\s*(?:http:\/\/)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?(?:[/#?].*)?\s*$/i.exec(String(text));
  const n = m && m.slice(1, 5).map(Number), port = m && Number(m[5] || 8765);
  if (!m || n.some(x => x > 255) || port < 1 || port > 65535) throw new Trouble("That doesn't look like the address on the Kindle. It is numbers with dots, like 192.168.1.20:8765.", "address");
  const [a, b] = n, home = a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b > 15 && b < 32) || (a === 169 && b === 254);
  if (!home) throw new Trouble("That address is not on your home network. Use the one on the Kindle's screen.", "address");
  return { host: n.join("."), port };
}

// How addresses start on the networks this PC is on, like "192.168.1.". Real networks first, virtual ones last.
function near(cards = os.networkInterfaces()) {
  const found = [];
  for (const [name, list] of Object.entries(cards)) for (const c of list) {
    if (c.family !== "IPv4" || c.internal || c.address.startsWith("169.254.")) continue;
    try { readAddress(c.address) } catch { continue }
    const whole = Math.min(3, c.netmask.split(".").filter(x => x === "255").length);
    if (whole) found.push({ start: c.address.split(".").slice(0, whole).join(".") + ".", rank: (/vEthernet|WSL|Hyper-V|Virtual|VMware|VPN|Tailscale|ZeroTier/i.test(name) ? 2 : 0) + (c.address.startsWith("192.168.") ? 0 : 1) });
  }
  return [...new Set(found.sort((a, b) => a.rank - b.rank).map(f => f.start))];
}

// One request. With a body, waits for the Kindle's go-ahead before sending it, and reports how much has gone out.
function ask(to, method, path, { body, type, headers = {}, signal, onSent, quiet = 15000 } = {}) {
  return new Promise((done, fail) => {
    const req = http.request({ host: to.host, port: to.port, method, path, agent: false, signal, headers: {
      Host: `${to.host}:${to.port}`, "X-Bookshelf-Code": to.code, Connection: "close", ...headers,
      ...(body ? { "Content-Length": body.length, "Content-Type": type } : {}),
      ...(onSent ? { Expect: "100-continue" } : {}),
    } });
    let answered = false, started = false;
    req.setTimeout(quiet, () => req.destroy(Object.assign(new Error("quiet"), { code: "ETIMEDOUT" })));
    req.on("response", res => {
      answered = true;
      const parts = [];
      res.on("data", d => parts.push(d)).on("error", fail).on("end", () => {
        let data = null;
        try { data = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { /* an empty or plain answer */ }
        done({ status: res.statusCode, data });
      });
    });
    req.on("error", e => { if (!answered) fail(e); });
    if (!onSent) return req.end(body);
    const pour = async () => {
      if (started || answered) return;
      started = true;
      for (let at = 0; at < body.length && !answered && !req.destroyed; at += 65536) {
        await new Promise(next => req.write(body.subarray(at, at + 65536), next));
        onSent(Math.min(at + 65536, body.length));
      }
      if (!req.destroyed) req.end();
    };
    req.on("continue", pour);
    setTimeout(pour, 3000).unref();
    req.flushHeaders();
  });
}

async function send({ address, code, name, zip, use, signal, onStep }) {
  const to = { ...readAddress(address), code: String(code).trim() };
  if (!/^\d{4}$/.test(to.code)) throw new Trouble("The code is the 4 numbers under the address on the Kindle.", "code");
  const body = Buffer.from(zip.buffer || zip), status = (o = {}) => ask(to, "GET", "/status", { signal, ...o });
  const refused = r => { if (r.status === 403) throw new Trouble(STALE, "code"); return r; };

  // Is it there, is the code right, and will the theme fit?
  onStep({ step: "find" });
  let r;
  try { r = refused(await status({ quiet: 8000 })); } catch (e) {
    if (e instanceof Trouble || signal.aborted) throw e;
    throw new Trouble("Couldn't reach the Kindle. Check the address, and that the Kindle and this PC are on the same Wi-Fi. The Kindle has to stay on the screen with the address.", "address");
  }
  const at = r.data;
  if (r.status !== 200 || !at || !at.state) throw new Trouble("Something answered at that address, but it isn't Bookshelf.", "address");
  if (at.state === "unpacking" || at.state === "receiving") throw new Trouble("The Kindle is still busy with another theme. Try again in a moment.");
  if (at.max && body.length > at.max) throw new Trouble(`This theme is too big: ${Math.ceil(body.length / MB)} MB. The Kindle takes up to ${Math.floor(at.max / MB)} MB.`);
  const need = body.length * 2.2;
  if (typeof at.free === "number" && at.free < need) throw new Trouble(`The Kindle needs about ${Math.ceil(need / MB)} MB free, and has ${Math.floor(at.free / MB)} MB.`);

  onStep({ step: "send", sent: 0, total: body.length });
  try {
    r = refused(await ask(to, "PUT", "/upload", { body, type: "application/zip", signal, quiet: 30000,
      headers: { "X-File-Name": encodeURIComponent(name + ".zip") }, onSent: sent => onStep({ step: "send", sent, total: body.length }) }));
  } catch (e) { if (e instanceof Trouble || signal.aborted) throw e; throw new Trouble(GONE); }
  if (r.status !== 202) throw new Trouble(r.data && r.data.error || GONE);

  // Unpacking on a Kindle can take a while, and it may miss a question or two meanwhile.
  onStep({ step: "unpack" });
  let s, missed = 0;
  do {
    await nap(700);
    try { r = refused(await status()); s = r.data; missed = 0; } catch (e) {
      if (e instanceof Trouble || signal.aborted) throw e;
      if (++missed > 8) throw new Trouble(GONE);
      s = null;
    }
  } while (!s || s.state === "unpacking" || s.state === "receiving");
  const got = s.result || {}, pack = (got.installed || []).find(n => n === name) || (got.installed || [])[0];
  if (s.state !== "done" || !pack) throw new Trouble(s.error || (got.bad && got.bad[0] && "The Kindle couldn't install this theme: " + got.bad[0].reason) || "The Kindle couldn't install this theme.");

  let used = false;
  if (use) {
    onStep({ step: "use" });
    try {
      r = await ask(to, "POST", "/apply", { body: Buffer.from(JSON.stringify({ pack, mode: "default" })), type: "application/json", signal, quiet: 30000 });
      used = r.status === 200 && !!r.data && r.data.ok === true;
    } catch { /* the theme is there either way: the person is told to choose it on the Kindle */ }
  }
  return { pack, used };
}

module.exports = { near, send, readAddress, Trouble };
