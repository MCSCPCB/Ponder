// Run with: node --test tests/ponder-runtime.test.cjs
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

function loadLang() {
  const map = new Map();
  for (const f of ["src/RP/texts/zh_CN.lang", "packs/Vanilla/RP/texts/zh_CN.lang"]) {
    for (const raw of fs.readFileSync(path.join(repoRoot, f), "utf8").split(/\r?\n/)) {
      const idx = raw.indexOf("=");
      if (idx > 0) map.set(raw.slice(0, idx).trim(), raw.slice(idx + 1));
    }
  }
  return map;
}

function createRuntime() {
  const errors = [];
  const cssIssues = [];
  const referencedAssets = new Set();
  const langMap = loadLang();
  const engineListeners = new Map();
  const engineSubs = new Map();
  const intervals = [];
  const closeCalls = [];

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
      Promise.resolve().then(() => {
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

  return { P: fakeWindow.Ponder, openForm, errors, cssIssues, referencedAssets, closeCalls };
}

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
  scene.pointOfInterest = [2.5, 1.5, 5.5]; // South (+Z)
  const birb = new P.ParrotElement([2.5, 1, 2.5], P.ParrotPose.FacePointOfInterestPose);
  birb.fade.startWithValue(1);
  for (let i = 0; i < 20; i++) birb.tick(scene);
  assert.ok(Math.abs(P.wrapDegrees(birb.entity.yRot)) < 1, "parrot should face South (yaw ~ 0), got " + birb.entity.yRot);

  const cart = new P.MinecartElement([2.5, 1, 2.5], 0, "minecraft:chest_minecart");
  cart.fade.startWithValue(1);
  cart.tick(scene);
  const items = cart.renderItems(scene, P.Mat.id(), 0, 30);
  assert.equal(items.length, 2, "chest_minecart renders shell + carried chest");
});

test("Hold-to-Ponder tooltip uses exact Java text across mouse and touch and jumps between scenes", async () => {
  const { P, openForm, errors } = createRuntime();
  await openForm("minecraft:chest_minecart");
  assert.deepEqual(errors, []);

  const ui = P.screens.current;
  const drawMock = { texts: [], fill() {}, gradient() {}, text(str) { this.texts.push(str); } };
  P.input.mode = "mouse";
  P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
  const mouseTexts = drawMock.texts.slice();

  drawMock.texts = [];
  P.input.mode = "touch";
  P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
  assert.deepEqual(drawMock.texts, mouseTexts);
  assert.ok(mouseTexts.some(t => t.includes("[W]")));

  P.input.mode = "mouse";
  P.input.held.add("KeyW");
  for (let i = 0; i < 20; i++) {
    P.ponderTooltip.seen = false;
    P.itemTooltip(drawMock, 100, 100, "minecraft:spyglass", 0, false);
    P.ponderTooltip.tick();
    if (P.screens.current !== ui) break;
  }
  P.input.held.clear();
  assert.ok(P.screens.current instanceof P.PonderUI);
  assert.equal(P.screens.current.item, "minecraft:spyglass");
  assert.equal(P.screens.backStack[0], ui);
});

test("Unloading Minecarts with Hoppers scene plays smoothly end-to-end with low JS frame cost and zero errors", async () => {
  const { P, openForm, errors, cssIssues, referencedAssets } = createRuntime();
  await openForm("minecraft:chest_minecart");
  const ui = P.screens.current;
  assert.ok(ui instanceof P.PonderUI);
  assert.equal(ui.scenes.length, 1);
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
  // Exercise identify mode and tag/index/settings screens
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
  console.log("[Minecart Unloading]", { totalTicks: sc.totalTime, maxDraws, pooledNodes: ui.d.nodes.length, medianMs: +medianMs.toFixed(2), p95Ms: +p95Ms.toFixed(2) });
  assert.ok(medianMs < 15, "Minecart Unloading median JS render time too slow: " + medianMs.toFixed(2) + "ms");
});
