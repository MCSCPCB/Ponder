// Run with: node --test tests/ponder-input.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const sourceRoot = path.resolve(__dirname, "../src/RP/hbui/ponder");
const sources = ["lib/client.js", "main.js"].map(file => ({
  file, code: fs.readFileSync(path.join(sourceRoot, file), "utf8"),
}));
const point = (identifier = 0, clientX = 40, clientY = 60) => ({ identifier, clientX, clientY });
// Native TouchLists are array-like; they need not be iterable or have Array methods.
const list = (...points) => Object.assign({ length: points.length }, points);

function eventTarget() {
  const listeners = new Map();
  return {
    style: {}, children: [],
    appendChild(child) { this.children.push(child); },
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    },
    dispatch(type, data = {}) {
      const event = {
        type, defaultPrevented: false, propagationStopped: false, ...data,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { this.propagationStopped = true; },
      };
      for (const handler of listeners.get(type) || []) handler(event);
      return event;
    },
  };
}

function setup() {
  let now = 1000, tooltipResets = 0;
  const clicks = [];
  const screen = {
    widgets: [{ isVisible: () => true, isMouseOver: (x, y) => x >= 10 && x <= 40 && y >= 20 && y <= 50 }],
    mouseClicked(...args) { clicks.push(args); },
  };
  const P = {
    view: { cssPerGui: 2 },
    screens: { current: screen, reset() { this.current = null; } },
    bridge: { start() {} },
    DrawList: class {},
    ponderTooltip: { reset() { tooltipResets++; } },
    log() {},
  };
  const window = Object.assign(eventTarget(), { Ponder: P });
  const document = Object.assign(eventTarget(), {
    body: eventTarget(), head: eventTarget(), createElement: eventTarget,
  });
  const context = vm.createContext({ window, document, Date: { now: () => now }, requestAnimationFrame() {} });
  for (const { code, file } of sources) vm.runInContext(code, context, { filename: file });
  const root = document.body.children[0];
  return {
    P, screen, clicks, window,
    dispatch: (type, data) => root.dispatch(type, data),
    advance(ms) { now += ms; },
    get tooltipResets() { return tooltipResets; },
  };
}

test("Gameface touches-only events complete a tap without changedTouches", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { touches: list(point()) });
  assert.equal(P.input.mode, "touch");
  assert.equal(P.input.touch.id, 0);
  dispatch("touchmove", { touches: list(point(0, 44, 62)) });
  dispatch("touchend", { touches: list() });
  assert.equal(P.input.touch, null);
  assert.deepEqual(clicks, [[22, 31, 0]]);
});

test("browser TouchEvents use the released finger's final position", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { changedTouches: list(point()), touches: list(point()) });
  dispatch("touchend", { changedTouches: list(point(0, 44, 62)), touches: list() });
  assert.equal(P.input.touch, null);
  assert.deepEqual(clicks, [[22, 31, 0]]);
});

for (const data of [{}, { changedTouches: null, touches: null }, { changedTouches: list(), touches: list() }]) {
  test(`empty touch events do not throw or suppress mouse input: ${JSON.stringify(data)}`, () => {
    const { P, clicks, dispatch } = setup();
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
      const event = dispatch(type, data);
      assert.equal(event.defaultPrevented, false);
    }
    dispatch("mousedown", { clientX: 40, clientY: 60, button: 0 });
    assert.equal(P.input.touch, null);
    assert.deepEqual(clicks, [[20, 30, 0]]);
  });
}

test("invalid touch coordinates do not corrupt the pointer or block mouse clicks", () => {
  const { P, clicks, dispatch } = setup();
  for (const t of [null, { identifier: 0 }, point(0, NaN, 60), point(0, 40, Infinity)]) {
    dispatch("touchstart", { touches: list(t) });
    assert.equal(P.input.touch, null);
  }
  dispatch("mousedown", { clientX: 40, clientY: 60, button: 0 });
  assert.deepEqual(clicks, [[20, 30, 0]]);
});

for (const format of ["browser", "gameface"]) {
  const payload = (changed, active) => format === "browser"
    ? { changedTouches: list(...changed), touches: list(...active) }
    : { touches: list(...changed) };

  test(`${format}: a second finger cannot steal or release the tracked touch`, () => {
    const { P, clicks, dispatch } = setup();
    const first = point(), second = point(7, 200, 200);
    dispatch("touchstart", payload([first], [first]));
    dispatch("touchstart", payload([second], [second, first]));
    dispatch("touchmove", payload([second], [second, first]));
    assert.equal(P.input.touch.id, 0);
    assert.deepEqual(Array.from(P.input.pointer), [20, 30]);
    dispatch("touchend", payload([second], [first]));
    assert.equal(P.input.touch.id, 0);
    assert.equal(clicks.length, 0);
    dispatch("touchend", payload([first], []));
    assert.equal(P.input.touch, null);
    assert.deepEqual(clicks, [[20, 30, 0]]);
  });

  test(`${format}: releasing the tracked finger works while another is still down`, () => {
    const { P, clicks, dispatch } = setup();
    const first = point(), second = point(7, 200, 200);
    dispatch("touchstart", payload([first], [first]));
    dispatch("touchstart", payload([second], [first, second]));
    dispatch("touchend", payload([first], [second]));
    assert.equal(P.input.touch, null);
    dispatch("touchend", payload([second], []));
    assert.deepEqual(clicks, [[20, 30, 0]]);
  });

  test(`${format}: dragging away and back does not activate a button`, () => {
    const harness = setup(), { P, clicks, dispatch } = harness;
    const first = point(), moved = point(0, 100, 100);
    dispatch("touchstart", payload([first], [first]));
    dispatch("touchmove", payload([moved], [moved]));
    dispatch("touchmove", payload([first], [first]));
    dispatch("touchend", payload([first], []));
    assert.equal(P.input.touch, null);
    assert.equal(clicks.length, 0);
    assert.ok(harness.tooltipResets > 0);
  });

  test(`${format}: cancelling another finger leaves the tracked touch active`, () => {
    const { P, clicks, dispatch } = setup();
    const first = point(), second = point(7, 200, 200);
    dispatch("touchstart", payload([first], [first]));
    dispatch("touchstart", payload([second], [first, second]));
    dispatch("touchcancel", payload([second], [first]));
    assert.equal(P.input.touch.id, 0);
    dispatch("touchcancel", payload([first], []));
    assert.equal(P.input.touch, null);
    assert.equal(clicks.length, 0);
  });
}

test("touchend can carry the released contact in touches and allows the next tap", () => {
  const { P, clicks, dispatch } = setup();
  for (let i = 0; i < 2; i++) {
    dispatch("touchstart", { touches: list(point(i)) });
    dispatch("touchend", { touches: list(point(i, 44, 62)) });
    assert.equal(P.input.touch, null);
  }
  assert.deepEqual(clicks, [[22, 31, 0], [22, 31, 0]]);
});

test("touchcancel can carry the cancelled contact in touches", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { touches: list(point()) });
  dispatch("touchcancel", { touches: list(point()) });
  assert.equal(P.input.touch, null);
  assert.equal(clicks.length, 0);
});

test("touches-only release coordinates prevent an off-button tap", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { touches: list(point(0, 78, 60)) });
  dispatch("touchend", { touches: list(point(0, 82, 60)) });
  assert.equal(P.input.touch, null);
  assert.equal(clicks.length, 0);
});

test("touches-only events ignore the release of an unrelated finger", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { touches: list(point()) });
  dispatch("touchend", { touches: list(point(7, 200, 200)) });
  assert.equal(P.input.touch.id, 0);
  assert.equal(clicks.length, 0);
  dispatch("touchend", { touches: list(point()) });
  assert.equal(P.input.touch, null);
  assert.deepEqual(clicks, [[20, 30, 0]]);
});

test("a drag visible only at touchend does not activate the original button", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { changedTouches: list(point()) });
  dispatch("touchend", { changedTouches: list(point(0, 100, 100)), touches: list() });
  assert.equal(P.input.touch, null);
  assert.equal(clicks.length, 0);
});

test("a release outside the original widget does not click even within the drag threshold", () => {
  const { clicks, dispatch } = setup();
  dispatch("touchstart", { changedTouches: list(point(0, 78, 60)) });
  dispatch("touchend", { changedTouches: list(point(0, 82, 60)), touches: list() });
  assert.equal(clicks.length, 0);
});

for (const type of ["touchcancel", "touchend"]) {
  test(`${type} without touch data clears a held gesture without clicking`, () => {
    const { P, clicks, dispatch } = setup();
    dispatch("touchstart", { changedTouches: list(point(0, 300, 300)) });
    assert.equal(P.input.ponderHeld(), true);
    dispatch(type);
    assert.equal(P.input.ponderHeld(), false);
    assert.equal(P.input.touch, null);
    assert.equal(clicks.length, 0);
  });
}

test("mouse events cannot overwrite a long-held touch, and synthetic clicks are suppressed", () => {
  const { P, clicks, dispatch, advance } = setup();
  dispatch("touchstart", { touches: list(point()) });
  advance(1000);
  dispatch("mousemove", { clientX: 200, clientY: 200 });
  dispatch("mousedown", { clientX: 200, clientY: 200, button: 0 });
  assert.equal(P.input.mode, "touch");
  assert.deepEqual(Array.from(P.input.pointer), [20, 30]);
  assert.equal(clicks.length, 0);
  dispatch("touchend", { touches: list() });
  dispatch("mousedown", { clientX: 40, clientY: 60, button: 0 });
  assert.equal(clicks.length, 1);
  advance(801);
  dispatch("mousedown", { clientX: 40, clientY: 60, button: 0 });
  assert.equal(P.input.mode, "mouse");
  assert.equal(clicks.length, 2);
});

test("switching screens before release cannot activate either screen", () => {
  const { P, clicks, dispatch } = setup();
  dispatch("touchstart", { touches: list(point()) });
  P.screens.current = { mouseClicked() { assert.fail("new screen must not receive the old tap"); } };
  dispatch("touchend", { touches: list() });
  assert.equal(P.input.touch, null);
  assert.equal(clicks.length, 0);
});

for (const close of ["blur", "form"]) {
  test(`${close} clears held touch input and makes its later release harmless`, () => {
    const { P, clicks, dispatch, window } = setup();
    dispatch("touchstart", { touches: list(point(0, 300, 300)) });
    assert.equal(P.input.ponderHeld(), true);
    if (close === "blur") window.dispatch("blur");
    else P.bridge.onClose();
    assert.equal(P.input.ponderHeld(), false);
    dispatch("touchend", { touches: list() });
    assert.equal(clicks.length, 0);
  });
}
