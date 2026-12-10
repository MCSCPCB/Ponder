// 启动浏览器预览
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { PNG } = require("pngjs");

const repo = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i < 0 ? fallback : args[i + 1];
};
const assets = path.resolve(option("assets", process.env.PONDER_PREVIEW_ASSETS || "."));
const fonts = path.resolve(option("fonts", process.env.PONDER_PREVIEW_FONTS || "."));
const port = Number(option("port", "8123"));
if (!fs.existsSync(path.join(assets, "vanilla", "textures"))) {
  throw new Error("Pass --assets with the game's data/resource_packs directory.");
}
const packs = ["packs/Vanilla/RP", "src/RP"].map(p => path.join(repo, p));
const versions = fs.readdirSync(assets).filter(p => /^vanilla_\d/.test(p))
  .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
const textureRoots = [...packs, ...versions.map(p => path.join(assets, p)), path.join(assets, "vanilla")];
const vanilla = JSON.parse(fs.readFileSync(path.join(repo, "src/RP/hbui/ponder/blocks/vanilla_blocks.json"), "utf8"));
const fontFiles = fs.readdirSync(fonts);
const fontFace = (family, pattern) => {
  const file = fontFiles.find(f => pattern.test(f));
  return file ? `@font-face{font-family:"${family}";src:url("/__fonts/${file}")}` : "";
};
const fontCSS = fontFace("Minecraft Seven Pixel Perfect", /^Minecraft-Seven-Pixel-Perfect-[a-f0-9]+\.otf$/i) +
  fontFace("Minecraft Seven v4", /^Minecraft-Seven-v4-/) +
  fontFace("Minecraft Seven v2", /^Minecraft-Seven-[a-f0-9]+\.otf$/i) +
  fontFace("Noto Sans", /^NotoSansMerged-Regular-/) +
  ["SC", "TC", "JP", "KR"].map(lang => fontFace("Noto Sans " + lang, new RegExp("^NotoSans" + lang + "-Regular-"))).join("");
const html = fs.readFileSync(path.join(repo, "src/RP/hbui/gameplay.html"), "utf8");
const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]).filter(p => p.startsWith("/hbui/ponder/"));
const language = lang => {
  const values = {};
  for (const pack of packs.slice().reverse()) {
    const file = path.join(pack, "texts", lang + ".lang");
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const at = line.indexOf("=");
      if (at > 0 && !line.startsWith("#")) values[line.slice(0, at)] = line.slice(at + 1);
    }
  }
  return values;
};
function resolve(roots, relative) {
  for (const root of roots) {
    const file = path.resolve(root, relative);
    if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  return null;
}
const missing = new Set();
const tgaCache = new Map();
// 转换 TGA 为 PNG
function tgaPNG(file) {
  const source = fs.readFileSync(file), width = source.readUInt16LE(12), height = source.readUInt16LE(14);
  const bytes = source[16] / 8, type = source[2], flags = source[17];
  if (source[1] || ![2, 10].includes(type) || ![3, 4].includes(bytes)) throw new Error("Unsupported preview TGA: " + file);
  const png = new PNG({ width, height });
  let cursor = 18 + source[0], pixel = 0;
  while (pixel < width * height) {
    const header = type === 10 ? source[cursor++] : 0;
    const count = type === 10 ? (header & 127) + 1 : 1, repeat = !!(header & 128);
    const start = cursor;
    for (let i = 0; i < count; i++, pixel++) {
      const p = repeat ? start : cursor, x = pixel % width, y = Math.floor(pixel / width);
      const out = ((flags & 32 ? y : height - 1 - y) * width + (flags & 16 ? width - 1 - x : x)) * 4;
      png.data[out] = source[p + 2]; png.data[out + 1] = source[p + 1]; png.data[out + 2] = source[p];
      png.data[out + 3] = bytes === 4 ? source[p + 3] : 255;
      if (!repeat) cursor += bytes;
    }
    if (repeat) cursor += bytes;
  }
  return PNG.sync.write(png);
}
const mime = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css",
  ".png": "image/png", ".jpg": "image/jpeg", ".otf": "font/otf", ".ttf": "font/ttf", ".nbt": "application/octet-stream" };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"), pathname = decodeURIComponent(url.pathname);
  res.setHeader("Cache-Control", "no-store");
  if (pathname === "/") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(`<!doctype html><html><head><meta charset="utf-8">
      <style>${fontCSS}html,body{margin:0;background:#29272d;overflow:hidden}
      #preview-controls{position:fixed;right:8px;top:8px;z-index:100000;background:#eee;padding:8px;font:13px sans-serif}
      #preview-controls input{width:65px}#preview-controls button{margin:3px}</style>
      <link rel="stylesheet" href="/hbui/ponder/ponder.css">
      <script>window.previewLang=${JSON.stringify(language(url.searchParams.get("lang") === "en_US" ? "en_US" : "zh_CN"))};
      (${browserBridge.toString()})();</script>
      ${scripts.map(src => `<script defer src="${src}"></script>`).join("\n")}
      <script defer src="/__preview/client.js"></script>
      </head><body><div id="root"></div></body></html>`);
    return;
  }
  if (pathname === "/__preview/client.js") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(`(${browserPreview.toString()})();`);
    return;
  }
  if (pathname === "/__preview/missing") {
    res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify([...missing])); return;
  }
  if (pathname === "/favicon.ico") { res.statusCode = 204; res.end(); return; }
  let file;
  if (pathname.startsWith("/__fonts/")) file = resolve([fonts], pathname.slice(9));
  else if (pathname.startsWith("/__pack/")) file = resolve(textureRoots, pathname.slice(8));
  else if (pathname.startsWith("/__icon/")) {
    const id = pathname.slice(8).replace(/^enchanted_golden_apple$/, "golden_apple");
    const item = vanilla.items[id.includes(":") ? id : "minecraft:" + id];
    file = item && item.texture && resolve(textureRoots, item.texture.file);
    if (!file && id === "golden_apple") file = resolve(textureRoots, "textures/items/apple_golden.png");
  } else file = resolve(packs, pathname.slice(1));
  if (!file) {
    if (!missing.has(req.url)) console.error("[Ponder] 缺少预览资源", req.url);
    missing.add(req.url); res.statusCode = 404; res.end("Missing: " + pathname); return;
  }
  const ext = path.extname(file);
  if (ext === ".tga") {
    if (!tgaCache.has(file)) tgaCache.set(file, tgaPNG(file));
    res.setHeader("Content-Type", "image/png"); res.end(tgaCache.get(file)); return;
  }
  res.setHeader("Content-Type", (mime[ext] || "application/octet-stream") + ([".js", ".css", ".json"].includes(ext) ? "; charset=utf-8" : ""));
  const content = fs.readFileSync(file);
  res.end([".js", ".json", ".css"].includes(ext)
    ? content.toString("utf8").replace(/pack:\/\//g, "/__pack/").replace(/geo-item:\/\//g, "/__icon/") : content);
});
server.listen(port, "127.0.0.1", () => console.log(`[Ponder] 预览已启动 http://127.0.0.1:${port}`));

function browserBridge() {
  const listeners = new Map();
  const matrices = new Map(), svgNS = "http://www.w3.org/2000/svg";
  let svg;
  function nativeCSS(text) {
    return text.replace(/coh-color-matrix\(([^)]+)\)/g, (source, values) => {
      if (!matrices.has(source)) {
        if (!svg) {
          svg = document.createElementNS(svgNS, "svg");
          svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
          svg.style.position = "absolute"; document.body.appendChild(svg);
        }
        const id = "preview-color-" + matrices.size, filter = document.createElementNS(svgNS, "filter");
        filter.setAttribute("id", id);
        filter.setAttribute("color-interpolation-filters", "sRGB");
        const matrix = document.createElementNS(svgNS, "feColorMatrix");
        matrix.setAttribute("type", "matrix"); matrix.setAttribute("values", values.replace(/,/g, " "));
        filter.appendChild(matrix); svg.appendChild(filter); matrices.set(source, id);
      }
      return `url("#${matrices.get(source)}")`;
    }).replace(/mix-blend-mode:additive/g, "mix-blend-mode:plus-lighter");
  }
  const cssText = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, "cssText");
  Object.defineProperty(CSSStyleDeclaration.prototype, "cssText", {
    configurable: true, get: cssText.get, set(value) { cssText.set.call(this, nativeCSS(String(value))); },
  });
  window.engine = {
    on(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
    off(name, fn) { if (listeners.has(name)) listeners.get(name).delete(fn); },
    trigger() {},
  };
  window.__commands__ = {
    coreTranslateCommandGroup: { translate: { callable(key, args) {
      let text = window.previewLang[key] || key;
      (args || []).forEach((v, i) => { text = text.replace("%" + (i + 1) + "$s", v).replace("%s", v); });
      return text;
    } } },
    vanillaCoreDduiContentLogCommandGroup: { log: { callable(text, level) { (level >= 3 ? console.error : console.log)(text); } } },
    soundCommandGroup: { play: { callable() {} } },
    vanillaDduiDataStoreSetCommandGroup: { dataStoreCloseButtonPress: { callable() {} } },
  };
  window.previewRAF = window.requestAnimationFrame.bind(window);
  // 接管预览帧循环
  window.requestAnimationFrame = () => 0;
}

async function browserPreview() {
  const P = window.Ponder, params = new URLSearchParams(location.search);
  window.requestAnimationFrame = window.previewRAF;
  let playing = false, accumulator = 0, last = performance.now();
  let overlays = true, pausedPartial = 1;
  P.bridge.close = () => P.bridge.onClose();
  const api = window.preview = {
    ready: false,
    sync() {
      const ui = P.screens.current, scene = ui && ui.activeScene ? ui.activeScene() : null;
      if (scene !== this.scene) {
        this.scene = scene;
        this.base = scene ? { x: scene.basePlateOffsetX, z: scene.basePlateOffsetZ, y: scene.yOffset, scale: scene.scaleFactor } : null;
      }
      for (const id of ["preview-play", "preview-seek", "preview-tick", "preview-yaw"]) {
        const control = document.getElementById(id);
        if (control) control.disabled = !scene;
      }
      return ui;
    },
    async open(item = "minecraft:chest_minecart") {
      playing = false;
      if (!await P.bridge.onOpen(item, [{ modId: "vanilla", script: "ponder_addons/vanilla/plugin.js" }])) return false;
      const ui = this.sync();
      ui.transition.startWithValue(1);
      if (ui.fadeIn) ui.fadeIn.startWithValue(1);
      this.render();
      return true;
    },
    render(partial = 1) {
      const ui = this.sync();
      if (!ui) return;
      const hidden = [], scene = this.scene;
      if (scene && !overlays) for (const e of scene.elements) {
        if (e instanceof P.TextWindowElement || e instanceof P.InputWindowElement) {
          hidden.push([e, e.visible]); e.visible = false;
        }
      }
      const outline = scene && scene.outliner.render;
      if (scene && !overlays) scene.outliner.render = () => {};
      P.background.begin(); P.menuBackground(P.background); P.background.end();
      P.ponderTooltip.seen = false;
      const pointer = params.has("capture") ? [-1000, -1000] : P.input.position();
      P.screens.render(pointer[0], pointer[1], partial);
      if (scene) scene.outliner.render = outline;
      for (const [e, visible] of hidden) e.visible = visible;
    },
    seek(tick) {
      const ui = this.sync();
      if (!this.scene) return 0;
      pausedPartial = 1;
      ui.replay();
      let guard = 0;
      while (this.scene.currentTime < Math.min(tick, this.scene.totalTime) && guard++ < 10000) {
        P.ticks++; ui.tick();
      }
      this.render();
      return this.scene.currentTime;
    },
    capture({ tick = 60, yaw = 145, pitch = -35, scale, focus, variant, text = true, partial = 1 } = {}) {
      playing = false;
      this.sync();
      if (!this.scene) { this.render(); return null; }
      this.seek(tick);
      const scene = this.scene;
      scene.transform.xRotation.startWithValue(pitch);
      scene.transform.yRotation.startWithValue(yaw);
      scene.scaleFactor = scale || this.base.scale;
      scene.basePlateOffsetX = focus ? focus[0] - scene.basePlateSize / 2 : this.base.x;
      scene.basePlateOffsetZ = focus ? focus[2] - scene.basePlateDepth / 2 : this.base.z;
      scene.yOffset = focus ? 1 - focus[1] : this.base.y;
      if (variant != null) scene.forEach(P.ParrotElement, e => { e.entity.variant = variant; });
      overlays = text;
      pausedPartial = partial;
      this.render(partial);
      return { tick: scene.currentTime, total: scene.totalTime, keyframes: scene.keyframeTimes };
    },
    play(value = true) { playing = value; last = performance.now(); accumulator = 0; },
  };
  await api.open(params.get("item") || "minecraft:chest_minecart");
  api.capture({ tick: Number(params.get("tick") || 60) });
  const controls = document.createElement("aside");
  controls.id = "preview-controls";
  controls.innerHTML = `<select id="preview-item"><option value="ponder:tags">思索索引</option><option value="ponder:index">全部物品</option><option value="minecraft:chest_minecart">铁路运输</option><option value="minecraft:spyglass">坐标空间</option></select>
    <button id="preview-open">打开</button>
    <button id="preview-play">播放 / 暂停</button><br>
    Tick <input id="preview-tick" type="number" value="60"> Yaw <input id="preview-yaw" type="number" value="145">
    <button id="preview-seek">查看</button>`;
  document.body.appendChild(controls);
  controls.style.display = params.has("capture") ? "none" : "";
  document.getElementById("preview-item").value = params.get("item") || "minecraft:chest_minecart";
  document.getElementById("preview-play").onclick = () => api.play(!playing);
  document.getElementById("preview-seek").onclick = () => api.capture({
    tick: Number(document.getElementById("preview-tick").value),
    yaw: Number(document.getElementById("preview-yaw").value),
  });
  const openSelected = async () => {
    await api.open(document.getElementById("preview-item").value); api.capture({ tick: 60 });
  };
  document.getElementById("preview-item").onchange = openSelected;
  document.getElementById("preview-open").onclick = openSelected;
  let viewKey = "";
  function frame(now) {
    const ui = api.sync();
    if (ui) {
      const key = window.innerWidth + "x" + window.innerHeight + "@" + window.devicePixelRatio;
      if (key !== viewKey) { viewKey = key; P.updateView(); ui.init(); }
      accumulator += Math.min(250, now - last);
      while (accumulator >= 50) {
        accumulator -= 50; P.ticks++; P.input.tick();
        ui.mouse = P.input.position();
        if (playing || !ui.activeScene) ui.tick();
        else {
          P.Screen.prototype.tick.call(ui);
          ui.fadeIn.tickChaser();
          ui.lazyIndex.tickChaser();
        }
        P.ponderTooltip.tick();
      }
      api.render(playing ? accumulator / 50 : pausedPartial);
    }
    last = now;
    window.previewRAF(frame);
  }
  window.previewRAF(frame);
  api.ready = true;
}
