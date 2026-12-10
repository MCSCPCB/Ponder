
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const test = require("node:test");
const vm = require("node:vm");
const zlib = require("node:zlib");

const repoRoot = path.resolve(__dirname, "..");
const packRoots = [path.join(repoRoot, "packs/Vanilla/RP"), path.join(repoRoot, "src/RP")];

function resolveHbui(urlPath) {
  let rel = String(urlPath || "");
  while (rel.startsWith("/")) rel = rel.slice(1);
  for (const r of packRoots) {
    const p = path.join(r, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function loadLang(language = "zh_CN") {
  const map = new Map();
  for (const f of [`src/RP/texts/${language}.lang`, `packs/Vanilla/RP/texts/${language}.lang`]) {
    for (const raw of fs.readFileSync(path.join(repoRoot, f), "utf8").split(/\r?\n/)) {
      const idx = raw.indexOf("=");
      if (idx > 0) map.set(raw.slice(0, idx).trim(), raw.slice(idx + 1));
    }
  }
  return map;
}

function createRuntime(language = "zh_CN", nativeFont = "Minecraft Seven Pixel Perfect") {
  const errors = [];
  const cssIssues = [];
  const referencedAssets = new Set();
  const langMap = loadLang(language);
  const engineListeners = new Map();
  const engineSubs = new Map();
  const intervals = [];
  const closeCalls = [];
  const requests = [], failedRequests = new Set(), requestGates = new Map();

  class MockElement {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.className = "";
      this._textContent = "";
      this._src = "";
      this.attrs = new Map();
      this.listeners = new Map();
      const self = this;
      this.style = {
        _cssText: "",
        display: "",
        transform: "",
        opacity: "",
        get cssText() { return this._cssText; },
        set cssText(v) {
          this._cssText = String(v);
          if (/NaN|Infinity|undefined/.test(this._cssText)) {
            cssIssues.push(self.tagName + " bad css: " + this._cssText.slice(0, 160));
          }
        },
      };
    }
    get firstChild() { return this.children[0] || null; }
    get textContent() { return this._textContent; }
    set textContent(v) { this._textContent = String(v); }
    get src() { return this._src; }
    set src(v) {
      this._src = String(v);
      if (this._src.startsWith("/hbui/")) referencedAssets.add(this._src);
      if (this.tagName === "SCRIPT") {
        Promise.resolve().then(() => {
          const file = resolveHbui(this._src);
          if (!file) { if (this.onerror) this.onerror(new Error("404 " + this._src)); return; }
          try {
            vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
            if (this.onload) this.onload();
          } catch (err) {
            errors.push("Script error " + this._src + ": " + err.stack);
            if (this.onerror) this.onerror(err);
          }
        });
      }
    }
    appendChild(ch) { if (ch.parentNode) ch.parentNode.removeChild(ch); ch.parentNode = this; this.children.push(ch); return ch; }
    removeChild(ch) { const i = this.children.indexOf(ch); if (i >= 0) this.children.splice(i, 1); ch.parentNode = null; return ch; }
    getAttribute(k) { return this.attrs.get(k) || null; }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getElementsByTagName(tag) {
      const out = [], want = tag.toUpperCase();
      const walk = el => { for (const c of el.children) { if (want === "*" || c.tagName === want) out.push(c); walk(c); } };
      walk(this);
      return out;
    }
    getBoundingClientRect() {
      if (this.tagName === "SPAN") {
        const ch = this._textContent;
        if (ch === "Ai ") return {
          left: 0, top: 0, width: this.style.cssText.includes('"' + nativeFont + '"') ? (nativeFont.endsWith("v4") ? 130 : 110) : 165, height: 90,
        };
        return { left: 0, top: 0, width: ch === " " ? 40 : ch >= "\u2e80" ? 90 : 60, height: 80 };
      }
      return { left: 0, top: 0, width: 100, height: 20 };
    }
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }
    removeEventListener(type, fn) { const l = this.listeners.get(type); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
    dispatchEvent(ev) { (this.listeners.get(ev.type) || []).forEach(fn => fn(ev)); }
  }

  const rootEl = new MockElement("div");
  rootEl.attrs.set("id", "root");
  const bodyEl = new MockElement("body");
  const headEl = new MockElement("head");
  bodyEl.appendChild(rootEl);

  const fakeEngine = {
    on(ev, fn) { if (!engineListeners.has(ev)) engineListeners.set(ev, new Set()); engineListeners.get(ev).add(fn); },
    off(ev, fn) { if (engineListeners.has(ev)) engineListeners.get(ev).delete(fn); },
    trigger(name, ...args) {
      if (name.startsWith("query:subscribe/")) {
        const q = name.slice("query:subscribe/".length), id = args[0];
        engineSubs.set(id, { q, args: args.slice(1) });
        if (q === "core.device.display") this._emit("query:subscribed/" + id, { guiScaleBase: 3, guiScaleModifier: 0, guiAccessibilityScaling: false });
      } else if (name === "query:unsubscribe") engineSubs.delete(args[0]);
    },
    _emit(ev, val) { (engineListeners.get(ev) || []).forEach(fn => fn(val)); },
  };

  const fakeDocument = {
    head: headEl, body: bodyEl,
    createElement: tag => new MockElement(tag),
    getElementById: id => (id === "root" ? rootEl : null),
    addEventListener: (t, fn) => bodyEl.addEventListener(t, fn),
    removeEventListener: (t, fn) => bodyEl.removeEventListener(t, fn),
  };

  class MockXHR {
    open(method, url) { this.url = url; }
    send() {
      requests.push(this.url);
      Promise.resolve(requestGates.get(this.url)).then(() => {
        if (failedRequests.has(this.url)) { this.status = 503; if (this.onerror) this.onerror(); return; }
        const file = resolveHbui(this.url);
        if (!file) { this.status = 404; this.responseText = ""; if (this.onerror) this.onerror(); return; }
        this.status = 200;
        if (this.responseType === "arraybuffer") {
          const b = fs.readFileSync(file);
          this.response = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
        } else {
          this.responseText = fs.readFileSync(file, "utf8");
        }
        if (this.onload) this.onload();
      });
    }
  }

  const winListeners = new Map();
  const fakeWindow = {
    innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1,
    document: fakeDocument, engine: fakeEngine,
    localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); } },
    __commands__: {
      vanillaCoreDduiContentLogCommandGroup: {
        log: { callable: (msg, level) => { if (level >= 3) errors.push(msg); } },
      },
      coreTranslateCommandGroup: {
        translate: {
          callable: (key, args) => {
            let s = langMap.has(key) ? langMap.get(key) : key;
            (args || []).forEach((a, i) => { s = s.replace("%" + (i + 1) + "$s", a).replace("%s", a); });
            return s;
          },
        },
      },
      soundCommandGroup: { play: { callable: () => {} } },
      vanillaDduiDataStoreSetCommandGroup: { dataStoreCloseButtonPress: { callable: (...a) => closeCalls.push(a) } },
    },
    addEventListener: (t, fn) => { if (!winListeners.has(t)) winListeners.set(t, []); winListeners.get(t).push(fn); },
    removeEventListener: (t, fn) => { const l = winListeners.get(t); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
  };
  fakeWindow.window = fakeWindow;

  const ctx = vm.createContext({
    window: fakeWindow, document: fakeDocument, XMLHttpRequest: MockXHR,
    requestAnimationFrame: () => 0,
    setInterval: fn => { intervals.push(fn); return intervals.length; },
    setTimeout: () => 0, clearTimeout: () => {}, console,
    TextDecoder, Uint8Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array, DataView, ArrayBuffer,
    Map, Set, WeakMap, Promise, Date, Math, JSON, RegExp, Error, TypeError, RangeError, Object, Array, Number, String, Boolean, Symbol, Intl,
    decodeURI, encodeURI, parseInt, parseFloat, isNaN, isFinite,
  });

  const html = fs.readFileSync(path.join(repoRoot, "src/RP/hbui/gameplay.html"), "utf8");
  const rx = /<script[^>]+src="\/hbui\/([^"]+)"/g;
  let m;
  while ((m = rx.exec(html)) !== null) {
    if (m[1].startsWith("gameplay-")) continue;
    const file = path.join(repoRoot, "src/RP/hbui", m[1]);
    vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  }

  async function openForm(itemId, addons = [{ modId: "vanilla", script: "ponder_addons/vanilla/plugin.js" }]) {
    const title = "ponder:" + itemId + "#" + Date.now() + ";ponder.addons:" + JSON.stringify(addons) + ";";
    const screenId = "form_" + Math.random().toString(36).slice(2);
    for (const [id, sub] of engineSubs) if (sub.q === "vanilla.ddui.screenId") fakeEngine._emit("query:updated/" + id, { screenId });
    const defTree = {
      component: "Context",
      dynamicAttribs: JSON.stringify({ data: { $path: "$.minecraft.custom_form_data_1" } }),
      children: [{ component: "Button", dynamicAttribs: JSON.stringify({ onClick: { $relativePath: "$.closeButton.onClick.closeAction" } }) }],
    };
    for (const [id, sub] of engineSubs) if (sub.q === "vanilla.CoreDataDrivenUIDefinitionQuery") fakeEngine._emit("query:subscribed/" + id, defTree);
    for (const [id, sub] of engineSubs) if (sub.q === "vanilla.ddui.string" && sub.args[2] === "title") fakeEngine._emit("query:updated/" + id, { value: title });
    intervals.forEach(fn => fn());
    for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r));
  }

  return { P: fakeWindow.Ponder, openForm, errors, cssIssues, referencedAssets, closeCalls, bodyEl, requests, failedRequests, requestGates };
}

test("索引和分类不请求结构，左下角按钮返回或退出", async () => {
  const { P, openForm, requests, closeCalls, errors } = createRuntime();
  await openForm("ponder:tags");
  const index = P.screens.current;
  assert.ok(index instanceof P.PonderTagIndexScreen);
  assert.equal(index.exitButton.x, 31);
  assert.equal(index.exitButton.y, index.height - 51);
  assert.equal(index.backTrack, index.exitButton);
  const button = index.widgets.find(w => w.tag);
  button.click();
  const category = P.screens.current;
  assert.ok(category instanceof P.PonderTagScreen);
  category.backTrack.click();
  assert.equal(P.screens.current, index);
  assert.deepEqual(requests.filter(url => /\.(nbt|mcstructure)$/.test(url)), []);
  index.exitButton.click();
  assert.equal(closeCalls.length, 1);
  assert.equal(P.screens.current, null);
  assert.equal(errors.length, 0);
});

test("直接打开程序生成的场景不读取其他场景的结构", async () => {
  const { P, openForm, requests, errors } = createRuntime();
  await openForm("minecraft:chest_minecart");
  assert.equal(P.screens.current.item, "minecraft:chest_minecart");
  assert.deepEqual(requests.filter(url => /\.(nbt|mcstructure)$/.test(url)), []);
  assert.equal(errors.length, 0);
});

test("索引按所选物品加载结构，重复进入复用解析结果", async () => {
  const { P, openForm, requests, errors } = createRuntime();
  await openForm("ponder:tags");
  P.addPlugin({
    getModId() { return "test_missing"; },
    registerScenes(helper) { helper.addStoryBoard("minecraft:stone", "missing", () => {}); },
  });
  P.registerAll();
  const path = P.structurePaths("minecraft:spyglass")[0];
  assert.equal(await P.showScenes("minecraft:spyglass"), true);
  assert.equal(P.screens.current.item, "minecraft:spyglass");
  assert.deepEqual(requests.filter(url => /\.(nbt|mcstructure)$/.test(url)), ["/hbui/" + path + ".mcstructure", "/hbui/" + path + ".nbt"]);
  await openForm("ponder:tags");
  assert.equal(await P.showScenes("minecraft:spyglass"), true);
  await openForm("minecraft:spyglass");
  assert.deepEqual(requests.filter(url => /\.(nbt|mcstructure)$/.test(url)), ["/hbui/" + path + ".mcstructure", "/hbui/" + path + ".nbt"]);
  assert.equal(errors.length, 0);
});

test("结构请求合并并发读取，失败后可重试，成功后不再解码", async () => {
  const { P, openForm, requests, failedRequests } = createRuntime();
  await openForm("ponder:tags");
  const path = P.structurePaths("minecraft:spyglass")[0];
  failedRequests.add("/hbui/" + path + ".nbt");
  await assert.rejects(P.loadStructures([path]));
  failedRequests.delete("/hbui/" + path + ".nbt");
  let decodes = 0;
  const read = P.NBT.read;
  P.NBT.read = function () { decodes++; return read.apply(this, arguments); };
  await Promise.all([P.loadStructures([path, path]), P.loadStructures([path])]);
  await P.loadStructures([path]);
  assert.equal(decodes, 1);
  assert.equal(requests.filter(url => url === "/hbui/" + path + ".nbt").length, 2);
  assert.equal(requests.filter(url => url === "/hbui/" + path + ".mcstructure").length, 2);
  assert.ok(P.structureTemplate(path).blocks.length > 0);
});

test("场景结构失败保留索引并允许打开其他场景", async () => {
  const { P, openForm } = createRuntime();
  await openForm("ponder:tags");
  const index = P.screens.current;
  P.addPlugin({
    getModId() { return "test_missing"; },
    registerScenes(helper) { helper.addStoryBoard("minecraft:stone", "missing", () => {}); },
  });
  P.registerAll();
  assert.equal(await P.showScenes("minecraft:stone"), false);
  assert.equal(P.screens.current, index);
  assert.equal(await P.showScenes("minecraft:chest_minecart"), true);
});

test("关闭索引后迟到的结构结果不会重新打开场景", async () => {
  const { P, openForm, requestGates, requests } = createRuntime();
  await openForm("ponder:tags");
  const path = P.structurePaths("minecraft:spyglass")[0];
  let release;
  requestGates.set("/hbui/" + path + ".nbt", new Promise(resolve => { release = resolve; }));
  const opening = P.showScenes("minecraft:spyglass");
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(requests.includes("/hbui/" + path + ".nbt"));
  P.screens.current.exitButton.click();
  release();
  assert.equal(await opening, false);
  assert.equal(P.screens.current, null);
});

test("离开再返回原页面仍取消旧场景请求，新打开的索引优先", async () => {
  const { P, openForm, requestGates } = createRuntime();
  await openForm("ponder:tags");
  const path = P.structurePaths("minecraft:spyglass")[0], index = P.screens.current;
  let release;
  requestGates.set("/hbui/" + path + ".nbt", new Promise(resolve => { release = resolve; }));
  const opening = P.showScenes("minecraft:spyglass");
  P.screens.transitionTo(new P.PonderSettingsScreen());
  P.screens.openPrevious(P.screens.current);
  assert.equal(P.screens.current, index);
  release();
  assert.equal(await opening, false);
  assert.equal(P.screens.current, index);

  let finish;
  const load = P.loadStructures;
  P.loadStructures = paths => new Promise(resolve => { finish = resolve; }).then(() => load(paths));
  const oldOpen = P.bridge.onOpen("minecraft:spyglass", []);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(await P.bridge.onOpen("ponder:tags", []), true);
  finish();
  assert.equal(await oldOpen, false);
  assert.ok(P.screens.current instanceof P.PonderTagIndexScreen);
});

test("default Java scene_1.nbt loads and renders directly on minecraft:spyglass", async () => {
  const { P, openForm, errors, cssIssues, referencedAssets } = createRuntime();
  const nbtPath = path.join(repoRoot, "packs/Vanilla/RP/hbui/ponder_addons/vanilla/structures/debug/scene_1.nbt");
  const raw = fs.readFileSync(nbtPath);
  const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  assert.equal(P.NBT.isGzip(ab), true);
  assert.deepEqual(Buffer.from(P.NBT.gunzip(ab)), zlib.gunzipSync(raw));

  await openForm("minecraft:spyglass");
  assert.deepEqual(errors, []);
  const ui = P.screens.current;
  assert.ok(ui instanceof P.PonderUI);
  assert.equal(ui.scenes.length, 1);
  const sc = ui.activeScene();
  assert.deepEqual({ x: sc.world.size.x, y: sc.world.size.y, z: sc.world.size.z }, { x: 6, y: 5, z: 6 });
  assert.equal(sc.world.getBlock(1, 1, 1), "minecraft:white_stained_glass");
  assert.equal(sc.world.getBlock(2, 1, 1), "minecraft:red_stained_glass");
  assert.equal(sc.world.getBlock(1, 2, 1), "minecraft:lime_stained_glass");
  assert.equal(sc.world.getBlock(1, 1, 2), "minecraft:blue_stained_glass");
  assert.equal(sc.world.getBlock(0, 0, 0), "minecraft:snow");
  assert.deepEqual(Array.from(P.getTags("minecraft:spyglass"), tag => tag.id), ["vanilla:coordinate_space"]);

  const times = [];
  for (let t = 0; t <= sc.totalTime + 5; t++) {
    P.ticks++; ui.tick();
    const t0 = performance.now();
    ui.render(320, 180, 0.5, false);
    times.push(performance.now() - t0);
  }
  const missing = [...referencedAssets].filter(u => !resolveHbui(u));
  assert.deepEqual(missing, []);
  assert.deepEqual(cssIssues, []);
  assert.deepEqual(errors, []);
  times.sort((a, b) => a - b);
  assert.ok(times[Math.floor(times.length / 2)] < 20, "scene_1 median JS render time too slow: " + times[Math.floor(times.length / 2)]);
});

test("handwritten ParrotElement and MinecartElement orient and animate cleanly without generic mob stack", async () => {
  const { P, openForm, errors } = createRuntime();
  await openForm("minecraft:chest_minecart");
  assert.deepEqual(errors, []);
  assert.equal(P.ClientEntity, undefined);
  assert.equal(P.Molang, undefined);

  const world = new P.PonderWorld({ x: 5, y: 5, z: 5 });
  const scene = new P.PonderScene(world, "test:birb_cart", []);
  scene.pointOfInterest = [2.5, 1.5, 5.5]; // 使用朝南方向
  const birb = new P.ParrotElement([2.5, 1, 2.5], P.ParrotPose.FacePointOfInterestPose);
  birb.fade.startWithValue(1);
  for (let i = 0; i < 20; i++) birb.tick(scene);
  assert.ok(Math.abs(P.wrapDegrees(birb.entity.yRot)) < 1, "parrot should face South (yaw ~ 0), got " + birb.entity.yRot);

  const cart = new P.MinecartElement([2.5, 1, 2.5], 0, "minecraft:chest_minecart");
  cart.fade.startWithValue(1);
  cart.tick(scene);
  for (const yaw of [0, 55, 90, 145, 180, 235, 270, 325]) {
    const items = cart.renderItems(scene, P.Mat.rotY(P.Mat.rotX(P.Mat.id(), -35), yaw), 0, 30);
    const faces = [], record = (src, o, u, v) => faces.push({ src, depth: (u[2] + v[2]) / 2 });
    items.forEach(item => item.draw({ texturedQuad: record, texturedQuadMap: record }));
    assert.ok(faces.some(face => face.src.includes("/minecart.png")), "cart shell is present");
    assert.ok(faces.some(face => face.src.includes("/chest/normal")), "carried chest is present");
    assert.ok(faces.every((face, i) => i === 0 || face.depth >= faces[i - 1].depth),
      "shell and cargo faces share depth order at yaw " + yaw);
  }
});

test("entity preparation preloads only reachable parrot skins and minecart cargo textures", async () => {
  const { P, bodyEl, openForm } = createRuntime();
  await openForm("minecraft:chest_minecart");
  const parrot = new P.ParrotElement([0, 0, 0]);
  parrot.prepare();
  const parrotUrls = bodyEl.getElementsByTagName("img").map(img => img.src).filter(url => url.includes("/parrot/"));
  assert.deepEqual(parrotUrls.sort(), [
    "pack://textures/entity/parrot/parrot_grey.png?filtering=point",
    "pack://textures/entity/parrot/parrot_green.png?filtering=point",
    "pack://textures/entity/parrot/parrot_red_blue.png?filtering=point",
    "pack://textures/entity/parrot/parrot_yellow_blue.png?filtering=point",
  ].sort());

  const cart = new P.MinecartElement([0, 0, 0], 0, "minecraft:chest_minecart");
  cart.prepare();
  const cartUrls = bodyEl.getElementsByTagName("img").map(img => img.src);
  assert.ok(cartUrls.includes("pack://textures/entity/minecart.png?filtering=point"));
  assert.ok(cartUrls.some(url => /chest/i.test(url)), "chest minecart should preload its cargo texture");
  assert.ok(!cartUrls.some(url => /hopper|tnt|command_block/i.test(url)), "do not preload unused minecart cargo");
});

test("mixed English and Chinese text wraps intact; Ponder tooltip follows mouse, touch and gamepad input", async () => {
  const { P, openForm, errors } = createRuntime();
  await openForm("minecraft:chest_minecart");
  assert.deepEqual(errors, []);

  const mixedText = "Minecart 矿车";
  assert.equal(P.charWidth("矿"), 9);
  assert.equal(Array.from(P.splitLines(mixedText, P.textWidth("Minecart "))).join("|"), "Minecart|矿车");
  assert.deepEqual(Array.from(P.cutText(mixedText, P.textWidth("Minecart ") + P.charWidth("矿") - 0.5)), ["Minecart ", "矿车"]);
  const mixedRuns = P.componentRuns([{ text: "Minecart " }, { text: "矿车", color: "red" }]);
  const wrappedRuns = P.splitStyledLines(mixedRuns, P.textWidth("Minecart "));
  assert.equal(Array.from(wrappedRuns, line => Array.from(line, run => run.text).join("")).join("").replace(/\s/g, ""), "Minecart矿车");

  const ui = P.screens.current;
  const drawMock = {
    runs: [],
    fill() {}, gradient() {},
    text(str, x, y, color) { this.runs.push({ str, color }); },
    joined() { return this.runs.map(r => r.str).join(""); },
  };
  P.input.mode = "mouse";
  P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
  assert.ok(drawMock.joined().includes("按住 [W] 开始思索"));
  assert.ok(drawMock.runs.some(r => r.str === "W" && r.color && r.color[0] === 0xaa), "W key highlighted in GRAY");

  drawMock.runs = [];
  P.input.mode = "touch";
  P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
  assert.ok(drawMock.joined().includes("[长按] 开始思索"));
  assert.ok(drawMock.runs.some(r => r.str === "长按" && r.color && r.color[0] === 0xaa), "长按 highlighted in GRAY");
  assert.ok(!drawMock.joined().includes("[W]"));

  drawMock.runs = [];
  P.input.mode = "gamepad";
  P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
  assert.ok(drawMock.joined().includes("按住 [Y / △] 开始思索"));
  assert.ok(drawMock.runs.some(r => r.str === "Y / △" && r.color && r.color[0] === 0xaa), "gamepad key highlighted in GRAY");

  P.input.mode = "mouse";
  P.input.held.add("KeyW");
  for (let i = 0; i < 20; i++) {
    P.ponderTooltip.seen = false;
    P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
    P.ponderTooltip.tick();
    if (P.screens.current !== ui) break;
  }
  P.input.held.clear();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(P.screens.current instanceof P.PonderUI);
  assert.equal(P.screens.current.item, "minecraft:spyglass");
  assert.equal(P.screens.backStack[0], ui);
});

test("新旧原生字体校准字宽、空格和中英文混排并复用节点", async () => {
  for (const family of ["Minecraft Seven Pixel Perfect", "Minecraft Seven v4", "Minecraft Seven v2"]) {
    const { P, bodyEl, openForm, errors } = createRuntime("zh_CN", family);
    await openForm("ponder:tags");
    assert.ok(P.FONT.startsWith('"' + family + '"'));
    assert.equal(P.fontReady(), true);
    assert.equal(P.charWidth("i"), 2);
    assert.equal(P.charWidth("W"), 6);
    assert.equal(P.charWidth(" "), 4);
    assert.equal(P.charWidth("("), family.endsWith("v2") ? 5 : 4);
    assert.equal(P.charWidth(";"), family.endsWith("v4") ? 3 : 2);
    const d = new P.DrawList(bodyEl);
    P.view.cssPerGui = 1;
    const draw = () => {
      d.begin();
      d.text("i W中文", 0, 0, [255, 255, 255, 255], false);
      d.clippedText("i W中文", 0, 0, 60, 9, 2, 1, [255, 255, 255, 255]);
      d.end();
    };
    draw();
    const parts = d.nodes[0].textNodes, same = parts.slice();
    assert.deepEqual(Array.from(parts, el => el.textContent), ["i", "W", "中文"]);
    assert.ok(parts[1].style.cssText.includes("left:6px"));
    assert.ok(parts[2].style.cssText.includes("left:12px"));
    assert.ok(parts[2].style.cssText.includes("font-size:8px"));
    assert.ok(d.nodes[1].textNodes[0].style.cssText.includes("left:2px"));
    draw();
    assert.deepEqual(parts, same);
    assert.deepEqual(errors, []);
  }
});

test("Unloading Minecarts with Hoppers scene plays smoothly end-to-end with low JS frame cost and zero errors", async () => {
  const { P, openForm, errors, cssIssues, referencedAssets } = createRuntime();
  await openForm("minecraft:chest_minecart");
  const ui = P.screens.current;
  assert.ok(ui instanceof P.PonderUI);
  assert.equal(ui.scenes.length, 1);
  assert.deepEqual(Array.from(P.getTags("minecraft:chest_minecart"), tag => tag.id), ["vanilla:rail_logistics"]);
  const sc = ui.activeScene();
  const times = [];
  let maxDraws = 0;
  for (let t = 0; t <= sc.totalTime + 10; t++) {
    P.ticks++;
    ui.tick();
    const t0 = performance.now();
    ui.render(320, 180, 0.5, false);
    times.push(performance.now() - t0);
    maxDraws = Math.max(maxDraws, ui.d.used);
  }
  // 验证识别模式和导航页面
  ui.scan.click();
  ui.tick();
  ui.render(320, 180, 0.5, false);
  ui.scan.click();

  P.screens.transitionTo(new P.PonderTagIndexScreen());
  P.screens.current.tick();
  P.screens.current.render(320, 180, 0.5, false);

  P.screens.transitionTo(new P.PonderIndexScreen());
  P.screens.current.tick();
  P.screens.current.render(320, 180, 0.5, false);

  const missing = [...referencedAssets].filter(u => !resolveHbui(u));
  assert.deepEqual(missing, [], "missing /hbui assets: " + missing.join(", "));
  assert.deepEqual(cssIssues, [], "invalid CSS: " + cssIssues.slice(0, 5).join("; "));
  assert.deepEqual(errors, [], "runtime errors: " + errors.join("; "));

  times.sort((a, b) => a - b);
  const medianMs = times[Math.floor(times.length / 2)];
  const p95Ms = times[Math.floor(times.length * 0.95)];
  console.log("[Ponder] 矿车卸货性能", { 总刻数: sc.totalTime, 最大绘制数: maxDraws, 复用节点数: ui.d.nodes.length, 中位耗时毫秒: +medianMs.toFixed(2), P95耗时毫秒: +p95Ms.toFixed(2) });
  assert.ok(medianMs < 15, "Minecart Unloading median JS render time too slow: " + medianMs.toFixed(2) + "ms");
});

test("rectangular base plates select and centre their full footprint, including nonzero offsets", async () => {
  const { P, openForm } = createRuntime();
  await openForm("minecraft:spyglass");
  const world = new P.PonderWorld({ x: 12, y: 4, z: 9 });
  const scene = new P.PonderScene(world, "test:rectangle", []);
  const builder = scene.builder();
  builder.configureBasePlate(2, 3, 9, 5);
  builder.showBasePlate();
  builder.idle(20);
  scene.begin();
  scene.seekToTime(20);
  const keys = new Set();
  scene.forEach(P.WorldSectionElement, section => section.section.keys.forEach(key => keys.add(key)));
  assert.equal(keys.size, 45);
  assert.ok(keys.has("2,0,3"));
  assert.ok(keys.has("10,0,7"));
  assert.ok(!keys.has("1,0,3") && !keys.has("2,0,8"));
  scene.transform.updateScreenParams(600, 270, 0);
  const centre = scene.transform.sceneToScreen([6.5, 1, 5.5], 1);
  assert.ok(Math.abs(centre[0] - 300) < 1e-6 && Math.abs(centre[1] - 135) < 1e-6);
  builder.configureBasePlate(1, 2, 6);
  assert.equal(scene.basePlateSize, 6);
  assert.equal(scene.basePlateDepth, 6, "three-argument API keeps square plates");
});

test("short GUI layouts leave the station base above the playback controls", async () => {
  const { P, openForm } = createRuntime();
  await openForm("minecraft:chest_minecart");
  const ui = P.screens.current, scene = ui.activeScene();
  for (const [width, height] of [[600, 270], [400, 225]]) {
    Object.assign(P.view, { width, height }); ui.init();
    scene.transform.updateScreenParams(width, height, 0);
    const corners = [[0, 0, 0], [9, 0, 0], [0, 0, 5], [9, 0, 5]]
      .map(p => scene.transform.sceneToScreen(p, 1));
    assert.ok(Math.max(...corners.map(p => p[1])) < ui.scan.y, "base does not cover the toolbar");
    if (height >= 270) assert.equal(scene.transform.renderScale(), scene.scaleFactor);
  }
});

test("rails sort below a cart using the actual model height, and closed model cubes join their edges", async () => {
  const { P, openForm } = createRuntime();
  await openForm("minecraft:chest_minecart");
  const world = new P.PonderWorld({ x: 1, y: 2, z: 1 });
  world.setBlock(0, 0, 0, P.block("minecraft:rail", { rail_direction: 1 }));
  world.createBackup();
  const scene = new P.PonderScene(world, "test:rail_order", []);
  scene.builder().showBasePlate();
  scene.builder().idle(20);
  scene.begin(); scene.seekToTime(20);
  const cart = new P.MinecartElement([0.5, 0, 0.5], 0, "minecraft:chest_minecart");
  cart.fade.startWithValue(1); cart.tick(scene); scene.addElement(cart);
  scene.transform.updateScreenParams(600, 270, 0);
  for (const yaw of [55, 145, 235, 325]) {
    scene.transform.yRotation.startWithValue(yaw);
    const calls = [], record = (...args) => calls.push(args);
    P.renderWorldSections({ texturedQuad: record, texturedQuadMap: record }, scene, 1);
    const rail = calls.findIndex(args => args[0].includes("/rail_normal"));
    const shell = calls.findIndex(args => args[0].includes("/minecart.png"));
    assert.ok(rail >= 0 && shell > rail, "rail is drawn behind the cart at yaw " + yaw);
    assert.ok(calls.filter(args => args[0].includes("/minecart.png")).every(args => args[15] === true),
      "opaque cart faces use the shared subpixel edge join");
  }
});

test("Vanilla timelines finish their overlays, reach the return rail and transfer both items on replay", async () => {
  const { P, openForm, errors } = createRuntime();
  await openForm("minecraft:chest_minecart");
  const scene = P.screens.current.activeScene();
  for (let replay = 0; replay < 2; replay++) {
    scene.begin();
    let maxX = 0, finalX = 0;
    const cargo = new Map();
    for (let tick = 0; tick <= scene.totalTime + 1; tick++) {
      scene.tick();
      const cart = scene.elements.find(e => e instanceof P.MinecartElement);
      if (cart && cart.entity) {
        finalX = cart.location[0] + cart.entity.x;
        maxX = Math.max(maxX, finalX);
        assert.ok(finalX - 0.625 >= 1 - 1e-6 && finalX + 0.625 <= 8 + 1e-6,
          "the cart shell stays between the two end stops");
      }
      for (const e of scene.world.entityList()) if (e instanceof P.ItemEntity) {
        cargo.set(e.item.id, [e.x, e.y, e.z]);
      }
    }
    assert.ok(Math.abs(maxX - 7.34375) < 1e-6, "cart reaches the return powered rail without entering the end stop");
    assert.ok(Math.abs(finalX - 1.65625) < 1e-6, "cart stops at its starting point");
    assert.equal(cargo.size, 2);
    for (const [item, [x, y, z]] of cargo) {
      assert.ok(x === 6.5 && z === 1.5 && y < 1.8, item + " reaches the receiving chest");
    }
    assert.equal(scene.keyframeTimes.length, 5, "each explanation has a navigation keyframe");
    assert.ok(scene.elements.filter(e => e instanceof P.TextWindowElement).every(e => e.fade.getValue() === 0));
  }
  assert.deepEqual(errors, []);
});

test("English and Chinese example captions stay separate and clear of the settings button at small GUI sizes", async () => {
  for (const language of ["zh_CN", "en_US"]) {
    const { P, openForm } = createRuntime(language);
    await openForm("minecraft:chest_minecart");
    const ui = P.screens.current, scene = ui.activeScene();
    for (const [width, height] of [[640, 360], [600, 270], [400, 225]]) {
      Object.assign(P.view, { width, height });
      ui.init(); scene.begin(); scene.transform.updateScreenParams(width, height, 0);
      for (let t = 0; t <= scene.totalTime; t++) {
        scene.tick();
        const visible = scene.elements.filter(e => e instanceof P.TextWindowElement && e.fade.getValue() >= 0.5);
        assert.ok(visible.length <= 1, language + " captions overlap at " + t);
        for (const element of visible) {
          const originalBox = P.boxElement, boxes = [];
          P.boxElement = (d, x, y, w, h) => boxes.push({ x, y, w, h });
          try { element.render(scene, ui, { text() {}, fill() {}, gradient() {} }, 1, 1); }
          finally { P.boxElement = originalBox; }
          for (const box of boxes) {
            assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= width && box.y + box.h <= height,
              `${language} ${width}x${height}: caption remains on screen`);
            const button = ui.settingsButton;
            assert.ok(box.x + box.w + 4 <= button.x || box.x - 4 >= button.x + button.width
              || box.y + box.h + 4 <= button.y || box.y - 4 >= button.y + button.height,
            `${language} ${width}x${height}: caption avoids settings button`);
          }
        }
      }
    }
  }
});
