// Mounts Ponder over the game: opens PonderUI for the item when the bridge sees our form,
// ticks at 20 Hz, renders every frame with partial ticks, and feeds pointer and keyboard input.
(function () {
  const P = window.Ponder;
  let root = null, open = false;

  function mount() {
    root = document.createElement("div");
    root.className = "ponder-root";
    root.style.display = "none";
    // The menu background sits under every screen, outside the zooming containers.
    const background = document.createElement("div");
    background.className = "ponder-screens";
    root.appendChild(background);
    P.background = new P.DrawList(background);
    const screens = document.createElement("div");
    screens.className = "ponder-screens";
    root.appendChild(screens);
    P.screens.root = screens;
    document.body.appendChild(root);
    if (P.DEBUG) {
      P.logNode = document.createElement("div");
      P.logNode.className = "ponder-log";
      document.body.appendChild(P.logNode);
    }
  }

  // Loads the other authors' plugins (their script calls P.addPlugin) before scenes are registered.
  // Concurrent opens share the pending load; failures may be retried on the next open.
  const loading = new Map();
  function loadScript(a) {
    const registered = () => P.plugins.some(plugin => (typeof plugin.getModId === "function" ? plugin.getModId() : plugin.modId) === a.modId);
    if (registered()) return Promise.resolve();
    if (loading.has(a.script)) return loading.get(a.script);
    const pending = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      let settled = false, failed = null;
      const error = event => {
        if (decodeURI(event.filename || "").split("?")[0].endsWith("/hbui/" + a.script)) {
          failed = event.error || new Error(event.message);
        }
      };
      const finish = err => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        window.removeEventListener("error", error);
        if (err) {
          if (el.parentNode) el.parentNode.removeChild(el);
          P.error("addon failed", a.modId, a.script, err);
          reject(err);
        } else {
          P.log("addon registered", a.modId, a.script);
          resolve();
        }
      };
      window.addEventListener("error", error);
      const timeout = setTimeout(() => finish(new Error("Plugin load timed out: " + a.script)), 15000);
      el.src = "/hbui/" + a.script;
      el.onload = () => finish(failed || (registered() ? null : new Error("Script did not register plugin " + a.modId)));
      el.onerror = () => finish(new Error("Cannot load plugin script " + a.script));
      P.log("load addon", a.modId, a.script);
      document.head.appendChild(el);
    });
    loading.set(a.script, pending);
    pending.then(() => loading.delete(a.script), () => loading.delete(a.script));
    return pending;
  }
  function loadAddons(addons) {
    return addons.reduce((p, a) => p.then(() => loadScript(a)), Promise.resolve());
  }
  P.showScenes = function (item, tag) {
    if (!P.doScenesExistForId(item)) return false;
    try {
      P.screens.transitionTo(new P.PonderUI(item, tag)); return true;
    } catch (error) { P.error("scene failed", error); return false; }
  };

  P.bridge.onOpen = function (item, addons) {
    const form = P.bridge.form;
    return Promise.all([loadAddons(addons), P.loadBlockData(addons)]).then(() => {
      if (P.bridge.form !== form) return;
      P.registerAll();
      P.log("scene registry", "plugins=" + P.plugins.map(p => typeof p.getModId === "function" ? p.getModId() : p.modId).join(","),
        "items=" + P.indexedItems().length);
      return P.loadStructures(P.structurePaths()).catch(() => {
        // Each failure is already logged with its path. Compilation rejects a scene
        // whose own structure is missing; the index and unrelated scenes still work.
      });
    }).then(() => {
      if (P.bridge.form !== form) return false; // the form closed, or another opened, while loading
      let screen = null;
      if (item === "ponder:index") screen = new P.PonderIndexScreen();
      else if (item === "ponder:tags") screen = new P.PonderTagIndexScreen();
      else if (P.doScenesExistForId(item)) screen = new P.PonderUI(item);
      else {
        P.error("no scenes for", item, "requested addons=" + JSON.stringify(addons),
          "registered plugins=" + P.plugins.map(p => typeof p.getModId === "function" ? p.getModId() : p.modId).join(","));
        return false;
      }
      P.updateView();
      P.screens.reset();
      root.style.display = "";
      open = true;
      P.screens.transitionTo(screen);
      P.log("open", item, `gui ${P.view.width}x${P.view.height} scale ${P.view.scale} font ${P.fontReady() ? "ok" : "not loaded"}`);
      return true;
    });
  };
  P.bridge.onClose = function () {
    open = false;
    P.input.reset();
    root.style.display = "none";
    P.screens.reset();
  };

  // 20 ticks a second; frames in between are drawn at the partial tick.
  let last = Date.now(), acc = 0, viewKey = "";
  function frame() {
    requestAnimationFrame(frame);
    const now = Date.now();
    acc = P.clamp(acc + now - last, 0, 250);
    last = now;
    if (!open || !P.screens.current) return;
    const key = window.innerWidth + "x" + window.innerHeight + "@" + window.devicePixelRatio;
    if (key !== viewKey) {
      viewKey = key;
      P.updateView();
      P.screens.current.init();
    }
    while (acc >= 50) {
      acc -= 50; P.ticks++; P.input.tick();
      P.screens.current.mouse = P.input.position();
      P.screens.current.tick(); P.ponderTooltip.tick();
    }
    const pt = acc / 50, bg = P.background;
    bg.begin();
    P.menuBackground(bg);
    bg.end();
    P.ponderTooltip.seen = false;
    const mouse = P.input.position();
    P.screens.render(mouse[0], mouse[1], pt);
  }

  const toGui = e => [e.clientX / P.view.cssPerGui, e.clientY / P.view.cssPerGui];
  function listen() {
    let suppressMouseUntil = 0, touchLogCount = 0;
    const stop = e => { e.preventDefault(); e.stopPropagation(); };
    const consumeTouch = e => { stop(e); suppressMouseUntil = Date.now() + 800; };
    // A short native trace distinguishes stale packs, missing events and failed hit tests.
    const traceTouch = (e, state) => {
      if (!P.DEBUG || touchLogCount >= 12) return;
      touchLogCount++;
      P.log("input", e.type, state,
        "changed=" + (e.changedTouches ? e.changedTouches.length : "-"),
        "touches=" + (e.touches ? e.touches.length : "-"),
        "gui=" + P.input.pointer.map(Math.round).join(","), "scale=" + P.view.cssPerGui);
    };
    // Gameface exposes touches but not changedTouches. Read native TouchLists by index.
    const findTouch = (list, id) => {
      if (!list) return null;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t && (id === undefined || t.identifier === id)) return t;
      }
      return null;
    };
    const hasPosition = t => t && Number.isFinite(t.clientX) && Number.isFinite(t.clientY);
    const moveTouch = (touch, t) => {
      if (!hasPosition(t)) return;
      const mouse = P.input.pointer = toGui(t);
      if (Math.hypot(mouse[0] - touch.start[0], mouse[1] - touch.start[1]) > 6) {
        touch.moved = true; P.ponderTooltip.reset();
      }
    };
    // Gameface sends no `click` to plain elements; presses are mousedown.
    root.addEventListener("mousedown", e => {
      e.stopPropagation();
      if (P.input.touch || Date.now() < suppressMouseUntil) return;
      const mouse = P.input.pointer = toGui(e);
      P.input.mode = "mouse";
      if (P.screens.current) P.screens.current.mouseClicked(mouse[0], mouse[1], e.button);
    });
    root.addEventListener("mousemove", e => { if (!P.input.touch && Date.now() >= suppressMouseUntil) { P.input.mode = "mouse"; P.input.pointer = toGui(e); } });
    root.addEventListener("wheel", e => {
      e.stopPropagation();
      if (P.screens.current) P.screens.current.mouseScrolled(e.deltaY);
    });
    root.addEventListener("touchstart", e => {
      const t = findTouch(e.changedTouches || e.touches), screen = P.screens.current;
      if (!screen || !hasPosition(t)) { traceTouch(e, !screen ? "no-screen" : "no-position"); return; }
      consumeTouch(e);
      if (P.input.touch) { traceTouch(e, "already-active"); return; }
      const mouse = P.input.pointer = toGui(t);
      P.input.mode = "touch";
      P.input.touch = { id: t.identifier, start: mouse, screen, widget: screen.widgets.find(w => w.isVisible() && w.isMouseOver(...mouse)), moved: false };
      traceTouch(e, P.input.touch.widget ? "widget-down" : "scene-down");
      screen.mouse = mouse;
      if (screen.identifyMode) screen.updateIdentifiedItem(screen.activeScene());
    });
    root.addEventListener("touchmove", e => {
      const touch = P.input.touch;
      if (!touch) return;
      const t = findTouch(e.changedTouches || e.touches, touch.id);
      if (!hasPosition(t)) return;
      consumeTouch(e);
      moveTouch(touch, t);
    });
    const endTouch = (e, cancel) => {
      const touch = P.input.touch;
      if (!touch) { traceTouch(e, "no-gesture"); return; }
      // Native events can include the released contact in touches. Its presence on an
      // end event must not be interpreted as "still down", or taps never reach buttons.
      const ended = e.changedTouches || e.touches, t = findTouch(ended, touch.id);
      if (ended && ended.length > 0 && !t) { traceTouch(e, "other-touch"); return; }
      if (e.changedTouches && !t && !cancel) { traceTouch(e, "empty-change"); return; }
      consumeTouch(e);
      // An empty native list supplies no final position; use the last tracked one.
      moveTouch(touch, t);
      P.input.touch = null;
      if (cancel || !ended || touch.moved || touch.screen !== P.screens.current) {
        traceTouch(e, cancel ? "cancelled" : !ended ? "no-data" : touch.moved ? "drag" : "screen-changed");
        return;
      }
      const mouse = P.input.pointer;
      const hit = !touch.widget || touch.widget.isMouseOver(...mouse);
      traceTouch(e, hit ? "tap" : "outside-widget");
      if (hit) touch.screen.mouseClicked(mouse[0], mouse[1], 0);
    };
    root.addEventListener("touchend", e => endTouch(e, false));
    root.addEventListener("touchcancel", e => endTouch(e, true));
    root.addEventListener("contextmenu", stop);
    // Escape stays with the game, which closes the form (and so Ponder).
    document.addEventListener("keydown", e => {
      if (!open || !P.screens.current || e.keyCode === 27) return;
      if (e.keyCode === 8) { P.input.back(); stop(e); return; }
      const key = e.code || P.keyCode(e.keyCode);
      if (key === "Tab" || /^Arrow/.test(key) || key === "Enter" || key === "Space") {
        P.input.mode = "keyboard";
        if (key === "Enter" || key === "Space") { if (!e.repeat) P.screens.current.activateFocused(); }
        else P.input.navigate(key === "Tab" ? (e.shiftKey ? "previous" : "next") : key.slice(5).toLowerCase());
        stop(e); return;
      }
      P.input.held.add(key);
      if (!e.repeat && P.screens.current.keyPressed(key)) stop(e);
    }, true);
    document.addEventListener("keyup", e => { P.input.held.delete(e.code || P.keyCode(e.keyCode)); }, true);
    window.addEventListener("blur", () => P.input.reset());
  }

  function start() {
    mount();
    listen();
    P.bridge.start();
    requestAnimationFrame(frame);
    P.log("ponder ready", "input=touch-v2");
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
