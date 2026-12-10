// 管理页面和切换动画
(function () {
  const P = window.Ponder;

  class Screen {
    constructor() {
      this.el = document.createElement("div");
      this.el.className = "ponder-screen";
      this.d = new P.DrawList(this.el);
      this.widgets = [];
      this.transition = P.linear().startWithValue(0).chase(0, 0.1, P.Chaser.LINEAR);
      this.arrowAnimation = P.linear().startWithValue(0).chase(0, 0.075, P.Chaser.LINEAR);
      this.depthX = P.view.width / 2;
      this.depthY = P.view.height / 2;
      this.backTrack = null;
    }
    get width() { return P.view.width; }
    get height() { return P.view.height; }
    init() {
      this.widgets = [];
      this.focus = null;
      this.backTrack = null;
      if (!(this instanceof P.PonderSettingsScreen)) {
        const settings = this.settingsButton = new P.PonderButton(this.width - 31, 21).showing(P.Icons.USER_MODE).withCallback(() => P.screens.transitionTo(new P.PonderSettingsScreen()));
        this.widgets.push(settings);
      }
      this.exitButton = null;
      if (!P.screens.backStack.length) {
        if (!(this instanceof P.PonderUI)) {
          this.exitButton = new P.PonderButton(31, this.height - 51).showing(P.Icons.DISABLE).withCallback(() => P.screens.close());
          this.backTrack = this.exitButton;
          this.widgets.push(this.exitButton);
        }
        return;
      }
      const b = (this.backTrack = new P.PonderButton(31, this.height - 31 - 20).enableFade(5));
      b.background = P.C.BACKGROUND_FLAT;
      b.fade.chase(1, 0.1, P.Chaser.EXP);
      b.withCallback(() => P.screens.openPrevious(this));
      P.screens.backStack[0].initBackTrackIcon(b);
      this.widgets.push(b);
    }
    initBackTrackIcon(b) { b.showing(P.Icons.DISABLE); }
    isEquivalentTo() { return false; }
    shareContextWith() {}
    tick() { this.transition.tickChaser(); this.arrowAnimation.tickChaser(); this.widgets.forEach(w => w.tick()); }
    centerScalingOn(x, y) { this.depthX = x; this.depthY = y; }
    // 绘制返回箭头
    renderBackTrack(d, mx, my, pt) {
      const b = this.backTrack;
      if (!b) return;
      const x = P.int(P.lerp(this.arrowAnimation.getValue(pt), -9, 21)), maxX = b.x + b.width, c = P.C.NAV_ARROW;
      if (x + 30 < b.x) P.breadcrumbArrow(d, x + 30, this.height - 51, maxX - (x + 30), 20, 5, c[0], c[1]);
      P.breadcrumbArrow(d, x, this.height - 51, 30, 20, 5, c[0], c[1]);
      P.breadcrumbArrow(d, x - 30, this.height - 51, 30, 20, 5, c[0], c[1]);
    }
    renderBackTrackCaption(d) {
      const b = this.backTrack;
      if (!b || !b.hovered) return;
      const text = P.translate(b === this.exitButton ? "ponder.ui.exit" : "ponder.ui.think_back");
      d.centeredText(text, 41, this.height - 16, P.C.TEXT_DARKER, true);
      if (P.equal(this.arrowAnimation.getValue(), this.arrowAnimation.target)) { this.arrowAnimation.setValue(1); this.arrowAnimation.setValue(1); }
    }
    // 处理按钮点击
    mouseClicked(mx, my, button) {
      if (button !== undefined && button !== 0) return false;
      for (const w of this.widgets) if (w.isVisible() && w.isMouseOver(mx, my)) {
        if (!(w instanceof P.PonderProgressBar)) P.playSound("random.click", 0.1);
        w.click(mx, my); return true;
      }
      return false;
    }
    keyPressed(key) {
      if (key === P.key("close")) { P.screens.close(); return true; }
      let consumed = false;
      this.widgets.forEach(w => { if (w.shortcut && w.shortcut === key && w.isVisible() && w.active) { w.click(); consumed = true; } });
      return consumed;
    }
    mouseScrolled() { return false; }
    focusableWidgets() { return this.widgets.filter(w => w.active !== false && w.isVisible()); }
    focusedWidget() {
      const widgets = this.focusableWidgets();
      if (widgets.indexOf(this.focus) < 0) this.focus = widgets.find(w => w.item || w.tag) || widgets[0] || null;
      return this.focus;
    }
    moveFocus(direction) {
      const current = this.focusedWidget(), widgets = this.focusableWidgets();
      if (!current) return false;
      if (current.moveFocus && current.moveFocus(direction)) return true;
      if (direction === "next" || direction === "previous") {
        const i = widgets.indexOf(current), delta = direction === "next" ? 1 : -1;
        this.focus = widgets[(i + delta + widgets.length) % widgets.length]; return true;
      }
      const axis = direction === "left" || direction === "right" ? 0 : 1, sign = direction === "left" || direction === "up" ? -1 : 1;
      const center = w => [w.x + w.width / 2, w.y + w.height / 2], origin = center(current);
      let best = null, score = Infinity;
      widgets.forEach(w => {
        const c = center(w), ahead = (c[axis] - origin[axis]) * sign, across = Math.abs(c[1 - axis] - origin[1 - axis]);
        if (ahead <= 0) return;
        const value = ahead + across * 3 + across * across / ahead;
        if (value < score) { score = value; best = w; }
      });
      if (best) this.focus = best;
      return !!best;
    }
    activateFocused() {
      const w = this.focusedWidget();
      if (!w) return false;
      const at = w.focusPosition ? w.focusPosition() : [w.x + w.width / 2, w.y + w.height / 2];
      return this.mouseClicked(at[0], at[1], 0);
    }
  }
  P.Screen = Screen;

  const screens = (P.screens = { current: null, previous: null, backStack: [], navigationId: 0 });
  // 保留切换所需页面
  function show(screen, root) {
    screens.navigationId++;
    const old = screens.previous;
    if (old && old !== screen && old.el.parentNode) old.el.parentNode.removeChild(old.el);
    screens.previous = screens.current !== screen ? screens.current : null;
    screens.current = screen;
    root.appendChild(screen.el);
    if (P.ponderTooltip) P.ponderTooltip.reset();
    P.input.reset();
    screen.init();
  }
  screens.root = null;
  screens.open = function (screen) {
    const cur = screens.current;
    if (cur) {
      screens.backStack.unshift(cur);
      if (screens.backStack.length > 15) screens.backStack.pop();
    }
    show(screen, screens.root);
  };
  // 切换或返回页面
  screens.transitionTo = function (screen) {
    const prev = screens.backStack[0];
    if (prev && prev.isEquivalentTo(screen)) { screens.openPrevious(screens.current, screen); return; }
    screen.transition.startWithValue(0.001).chase(1, 0.3, P.Chaser.EXP);
    screens.open(screen);
  };
  screens.openPrevious = function (current, context) {
    if (!screens.backStack.length) return;
    screens.backSteppedFrom = current;
    const previous = screens.backStack.shift();
    if (context) context.shareContextWith(previous);
    previous.transition.startWithValue(-0.001).chase(-1, 0.3, P.Chaser.EXP);
    show(previous, screens.root);
  };
  screens.clear = () => { screens.backStack = []; };
  // 关闭思索表单
  screens.close = function () { screens.clear(); P.bridge.close(); };
  screens.reset = function () {
    screens.navigationId++;
    screens.current = screens.previous = null;
    screens.backStack = [];
    if (screens.root) while (screens.root.firstChild) screens.root.removeChild(screens.root.firstChild);
  };

  // 缩放淡入页面
  P.zoom = function (el, scale, px, py, opacity) {
    const k = P.view.cssPerGui, tx = px * k * (1 - scale), ty = py * k * (1 - scale);
    el.style.transform = `matrix(${scale.toFixed(4)},0,0,${scale.toFixed(4)},${tx.toFixed(2)},${ty.toFixed(2)})`;
    el.style.opacity = opacity.toFixed(3);
  };
  // 绘制当前和过渡页面
  screens.render = function (mx, my, pt) {
    const cur = screens.current;
    if (!cur) return;
    const t = cur.transition.getValue(pt), abs = Math.abs(t), moving = !(cur.transition.target === 0 || cur.transition.settled());
    const prev = screens.previous;
    if (prev && prev !== cur && moving) {
      prev.el.style.display = "";
      prev.render(-1000, -1000, 0, true);
      const dp = t > 0 ? [prev.depthX, prev.depthY] : [cur.width / 2, cur.height / 2];
      P.zoom(prev.el, 1 + 0.2 * t, dp[0], dp[1], 1 - abs);
    } else if (prev && prev !== cur) {
      if (prev.el.parentNode) prev.el.parentNode.removeChild(prev.el);
      screens.previous = null;
    }
    const scale = !moving ? 1 : t > 0 ? 1 - 0.5 * (1 - abs) : 1 + 0.5 * (1 - abs);
    P.zoom(cur.el, scale, cur.width / 2, cur.height / 2, 1);
    cur.render(mx, my, pt, false);
  };
})();
