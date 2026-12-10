// 连接原生表单和思索界面
(function () {
  const P = window.Ponder;
  const MARKER = /ponder:([a-z0-9_.-]+:[a-z0-9_./-]+#\d+);/;
  const ADDONS = /ponder\.addons:(\[[^;]*\]);/;
  const CLOSE_LABEL = "ponder:close;"; // 保存备用关闭按钮标签
  const GROUP = "vanillaDduiDataStoreSetCommandGroup";
  const SCREEN_ID_QUERY = "vanilla.ddui.screenId";
  const DEFINITION_QUERY = "vanilla.CoreDataDrivenUIDefinitionQuery";
  const STRING_QUERY = "vanilla.ddui.string";
  const bridge = (P.bridge = { screenId: "", definition: "", tree: null, data: {}, form: null, item: null, onOpen: null, onClose: null });

  // 递减分配订阅标识
  const QUERY_ID = "ponder:query-id/number";
  let nextId = 0xffffffff;
  // 标记思索引擎调用
  let ours = false;
  function send(args) {
    ours = true;
    try { return window.engine.trigger.apply(window.engine, args); } finally { ours = false; }
  }
  function subscribe(name, args, callback) {
    const engine = window.engine, n = nextId--, id = QUERY_ID.endsWith("/number") ? n : String(n);
    const handler = value => callback(value);
    engine.on(`query:subscribed/${id}`, handler);
    engine.on(`query:updated/${id}`, handler);
    send([`query:subscribe/${name}`, id].concat(args));
    return () => {
      engine.off(`query:subscribed/${id}`, handler);
      engine.off(`query:updated/${id}`, handler);
      send(["query:unsubscribe", id]);
    };
  }

  // 同步原生界面缩放
  function watchClient() {
    subscribe("core.device.display", [], value => {
      if (!value || !(value.guiScaleBase > 0)) return;
      P.guiScale = value.guiScaleBase + (value.guiScaleModifier || 0) + (value.guiAccessibilityScaling ? 1 : 0);
      P.updateView();
      if (P.screens.current) P.screens.current.init();
    });
  }

  // 提取界面定义字符串
  function strings(value, out) {
    if (typeof value === "string") {
      out.push(value);
      if (value.charAt(0) === "{" || value.charAt(0) === "[") { try { strings(JSON.parse(value), out); } catch (e) { /* 保留普通文本 */ } }
    } else if (value && typeof value === "object") {
      Object.keys(value).forEach(k => strings(value[k], out));
    }
    return out;
  }
  // 订阅表单数据路径
  const FIELDS = ["title", "layout[0].text"];
  let dropData = [], dataPath = "";
  function watchData() {
    const m = /^\$\.([^.\s]+)\.([^.\s]+)$/m.exec(bridge.definition);
    const path = m ? m[0] : "";
    if (path === dataPath) return;
    dataPath = path;
    dropData.forEach(drop => drop());
    bridge.data = {};
    dropData = m ? FIELDS.map(field => subscribe(STRING_QUERY, [m[1], m[2], field, false], value => {
      if (path !== dataPath) return;
      bridge.data[field] = value && value.value != null ? String(value.value) : "";
      if (P.DEBUG) P.log("表单数据", field, bridge.data[field].slice(0, 80));
    })) : [];
  }

  let dropDefinition = null;
  function watchScreen() {
    subscribe(SCREEN_ID_QUERY, [], value => {
      // 透传原生查询参数
      const screenId = value && value.screenId != null ? value.screenId : "";
      if (screenId === bridge.screenId) return;
      P.log("界面", screenId || "无");
      bridge.screenId = screenId;
      bridge.definition = "";
      bridge.tree = null;
      if (dropDefinition) dropDefinition();
      dropDefinition = screenId ? subscribe(DEFINITION_QUERY, [1, screenId], def => {
        if (screenId !== bridge.screenId) return;
        bridge.tree = def;
        bridge.definition = strings(def, []).join("\n");
        if (P.DEBUG) P.log("界面定义", bridge.definition.slice(0, 300).replace(/\n/g, " | "));
        watchData();
      }) : null;
      watchData();
    });
  }

  // 分别解析表单字段
  function formTexts() {
    const texts = FIELDS.map(field => bridge.data[field] || "");
    strings(bridge.tree, texts);
    const root = document.getElementById("root");
    if (root) {
      texts.push(root.textContent || "");
      const nodes = root.getElementsByTagName("fast-text");
      for (let i = 0; i < nodes.length; i++) texts.push(nodes[i].getAttribute("text") || nodes[i].text || "");
    }
    return texts;
  }
  function find(pattern) {
    for (const text of formTexts()) {
      const m = pattern.exec(text);
      if (m) return m[1];
    }
    return null;
  }
  // 区分未收齐和空插件列表
  function findAddons(form) {
    for (const text of formTexts()) {
      const marker = MARKER.exec(text), match = ADDONS.exec(text);
      if (!marker || marker[1] !== form || !match) continue;
      const addons = JSON.parse(match[1]);
      if (!Array.isArray(addons) || addons.some(a => !a || typeof a.modId !== "string" || typeof a.script !== "string")) {
        throw new Error("Invalid Ponder plugin list for " + form);
      }
      return addons;
    }
    return null;
  }

  function setVanillaHidden(hidden) {
    const root = document.getElementById("root");
    if (root) root.style.cssText = hidden ? "opacity:0;pointer-events:none" : "";
  }

  // 跟踪表单状态
  let closed = null, started = false, waiting = false;
  function poll() {
    P.flushLogs();
    let form = find(MARKER);
    if (!form && !bridge.form) setVanillaHidden(false);
    if (form === closed) form = null;
    if (form !== bridge.form) {
      if (bridge.form && bridge.onClose) bridge.onClose();
      bridge.form = form;
      bridge.item = form && form.slice(0, form.lastIndexOf("#"));
      started = waiting = false;
      setVanillaHidden(!!form);
    }
    if (!form || started) return;
    const dismiss = () => {
      if (bridge.form !== form) return;
      bridge.close();
    };
    let addons;
    try { addons = findAddons(form); }
    catch (e) { P.error("表单无效", form, e); dismiss(); return; }
    if (addons === null) {
      if (!waiting) P.log("等待完整表单", form);
      waiting = true;
      return;
    }
    started = true;
    setVanillaHidden(true);
    P.log("打开请求", form, "插件=" + JSON.stringify(addons));
    new Promise(resolve => resolve(bridge.onOpen(bridge.item, addons))).then(shown => { if (!shown) dismiss(); },
      e => { P.error("打开失败", form, e); dismiss(); });
  }

  // 点击最内层匹配按钮
  function pressByLabel(label) {
    const root = document.getElementById("root");
    if (!root) return;
    const all = root.getElementsByTagName("*");
    let target = null;
    for (let i = 0; i < all.length; i++) {
      const el = all[i], text = el.textContent || el.getAttribute("text") || "";
      if (text.indexOf(label) >= 0) target = el; // 优先匹配深层元素
    }
    if (!target) { P.log("未找到关闭按钮", label); return; }
    const rect = target.getBoundingClientRect(), x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach(type => {
      let e;
      if (typeof MouseEvent === "function") e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1 });
      else { e = document.createEvent("MouseEvents"); e.initMouseEvent(type, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null); }
      target.dispatchEvent(e);
    });
    P.log("已点击关闭按钮", target.tagName, label);
  }

  // 解析关闭按钮绑定
  function closeAction(node, context) {
    if (!node || typeof node !== "object") return null;
    const attribs = typeof node.dynamicAttribs === "string" ? JSON.parse(node.dynamicAttribs) : null;
    const absolute = b => (b.$path != null ? b.$path : context + b.$relativePath.slice(1));
    if (node.component === "Context" && attribs && attribs.data) context = absolute(attribs.data);
    const click = attribs && attribs.onClick;
    if (click && /\.closeAction$/.test(click.$path || click.$relativePath || "")) return absolute(click);
    for (const child of node.children || []) {
      const found = closeAction(child, context);
      if (found) return found;
    }
    return null;
  }
  // 转换关闭命令参数
  function pressArgs(path) {
    const parts = path.split(".").slice(1);
    parts.pop();
    return [parts[0], parts[1], parts.slice(2).join(".")];
  }
  // 关闭表单和思索界面
  bridge.close = function () {
    const action = closeAction(bridge.tree, "$");
    const commands = window.__commands__ && window.__commands__[GROUP];
    const command = commands && commands.dataStoreCloseButtonPress;
    if (action && command) {
      const args = pressArgs(action);
      P.log("关闭表单", args.join(" | "));
      command.callable.apply(command, args);
    } else {
      P.log("原生关闭不可用", action || "无绑定", commands ? "" : "无命令组");
      pressByLabel(CLOSE_LABEL);
    }
    closed = bridge.form;
    poll();
    // 等待关闭时隐藏原生界面
    setVanillaHidden(true);
    setTimeout(() => { if (!bridge.form && find(MARKER) !== closed) setVanillaHidden(false); }, 500);
  };

  // 比对查询参数类型
  function traceVanilla(engine) {
    const trigger = engine.trigger, calls = { ours: {}, vanilla: {} }, reported = {};
    const kind = v => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
    function compare(query) {
      const a = calls.ours[query], b = calls.vanilla[query];
      if (!a || !b || reported[query]) return;
      reported[query] = true;
      const diffs = [];
      if (a.length !== b.length) diffs.push(`参数数量：思索 ${a.length}，原生 ${b.length}`);
      for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) diffs.push(`参数${i}：思索 ${a[i]}，原生 ${b[i]}`);
      P.log(diffs.length ? "查询不匹配" : "查询匹配", query, diffs.join("; "));
    }
    engine.trigger = function (name) {
      const args = Array.prototype.slice.call(arguments, 1), who = ours ? "ours" : "vanilla";
      const m = /^query:subscribe\/(.+)$/.exec(String(name));
      if (m) {
        if (who === "vanilla" && !calls.vanilla[m[1]] && /ddui|DataDriven|DataStore/i.test(m[1])) {
          P.log("原生查询", [name].concat(args).map(String).join(" ").slice(0, 160));
        }
        calls[who][m[1]] = args.map(kind);
        compare(m[1]);
      }
      return trigger.apply(this, arguments);
    };
  }

  bridge.start = function () {
    const engine = window.engine;
    if (engine && engine.on) {
      // 转发思索手柄输入
      const trigger = engine.trigger;
      engine.trigger = function (name) {
        const event = /^engine:gamepad:(onPress|onLongPress|onRelease|onJoystickMovement)$/.exec(name);
        if (bridge.form && P.screens.current && event) { P.input.gamepad(event[1], Array.prototype.slice.call(arguments, 1)); return; }
        if (bridge.form && P.screens.current && name === "core:touchdevice:back") { P.input.back(); return; }
        return trigger.apply(this, arguments);
      };
      if (P.DEBUG) traceVanilla(engine);
      watchScreen();
      watchClient();
    } else P.log("原生引擎不可用，仅从页面读取标记");
    setInterval(poll, 100);
  };
})();
