// 复用绘制节点和样式
(function () {
  const P = window.Ponder;
  // 分割跨界纹理
  P.repeatTexture = function (d, src, o, u, v, a, b, c, clip, filter, size, blend, glint) {
    const du = [b[0] - a[0], b[1] - a[1]], dv = [c[0] - a[0], c[1] - a[1]], det = du[0] * dv[1] - du[1] * dv[0];
    const area = (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
    if (Math.abs(det) < 1.0e-12 || Math.abs(area) < 1.0e-8) return;
    const cut = (points, distance) => {
      const out = [];
      for (let i = 0; i < points.length; i++) {
        const p = points[i], q = points[(i + 1) % points.length], x = distance(p), y = distance(q);
        if (x >= 0) out.push(p);
        if ((x < 0) !== (y < 0)) { const t = x / (x - y); out.push(p.map((n, j) => n + (q[j] - n) * t)); }
      }
      return out;
    };
    // 裁去屏幕外区域
    const jx = [0, 1].map(i => ((u[i] - o[i]) * dv[1] - (v[i] - o[i]) * du[1]) / det);
    const jy = [0, 1].map(i => ((v[i] - o[i]) * du[0] - (u[i] - o[i]) * dv[0]) / det), pad = 1 / P.view.cssPerGui;
    for (let axis = 0; axis < 2; axis++) {
      const at = p => o[axis] + jx[axis] * (p[0] - a[0]) + jy[axis] * (p[1] - a[1]);
      clip = cut(cut(clip, p => at(p) + pad), p => (axis ? P.view.height : P.view.width) + pad - at(p));
    }
    if (clip.length < 3) return;
    // 重复填充面片纹理
    if (!glint && d.repeatingQuadMap) {
      d.repeatingQuadMap(src, o, u, v, a, b, c, clip, filter, size, blend);
      return;
    }
    const min = [0, 1].map(i => Math.floor(Math.min(...clip.map(p => p[i])))), max = [0, 1].map(i => Math.ceil(Math.max(...clip.map(p => p[i]))));
    for (let x = min[0]; x < max[0]; x++) for (let y = min[1]; y < max[1]; y++) {
      const points = cut(cut(cut(cut(clip, p => p[0] - x), p => x + 1 - p[0]), p => p[1] - y), p => y + 1 - p[1]);
      if (points.length < 3) continue;
      const area = points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
      if (Math.abs(area) < 1.0e-12) continue;
      const shift = p => [p[0] - x, p[1] - y];
      d.texturedQuadMap(src, o, u, v, shift(a), shift(b), shift(c), points.map(shift), filter, size, null, blend, null,
        glint && Object.assign({}, glint, { offset: [x, y] }));
    }
  };
  // 定义原生字体尺寸
  const FALLBACK_FONT = '"Noto Sans", "Noto Sans SC", "Noto Sans TC", "Noto Sans JP", "Noto Sans KR"';
  const nativeFonts = [
    { family: '"Minecraft Seven Pixel Perfect"', size: 9, line: 9, top: -1, probeWidth: 11 },
    { family: '"Minecraft Seven v4"', size: 8, line: 9, top: 0, probeWidth: 13 },
    { family: '"Minecraft Seven v2"', size: 10, line: 9, top: -1, probeWidth: 11 },
  ];
  const FONT_SIZE = 8, LINE_HEIGHT = 9;
  const asciiWidths = [4,2,4,6,6,6,6,2,5,5,4,6,2,4,2,6,6,6,6,6,6,6,6,6,6,6,2,2,5,6,5,6,7,6,6,6,6,6,6,6,6,4,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,4,6,4,6,6,3,6,6,6,6,6,5,6,6,2,4,5,3,6,6,6,6,6,6,6,4,6,6,6,6,6,6,5,2,5,7];
  const pixelChar = ch => ch >= " " && ch <= "~";
  let font = null, fontLoading = null;
  P.FONT = FALLBACK_FONT;
  P.LINE_HEIGHT = LINE_HEIGHT;

  // 缓存测量字宽
  const widths = new Map(), spans = new Map();
  let probe = null;
  function measure(ch, family, size) {
    const key = family + ":" + ch;
    let s = spans.get(key);
    if (!s) {
      if (!probe) {
        probe = document.createElement("div");
        probe.style.cssText = "position:absolute;left:-10000px;top:0;width:10000px;visibility:hidden";
        document.body.appendChild(probe);
      }
      s = document.createElement("span");
      s.style.cssText = `position:absolute;left:0;top:0;white-space:pre;font-family:${family};font-size:${size * 10}px`;
      s.textContent = ch;
      probe.appendChild(s);
      spans.set(key, s);
    }
    return s.getBoundingClientRect().width / 10;
  }
  P.fontReady = () => font !== null;
  // 等待原生字体参与排版
  P.loadFonts = function () {
    if (fontLoading) return fontLoading;
    const detect = () => {
      font = nativeFonts.find(f => Math.abs(measure("Ai ", f.family + ", monospace", f.size) - f.probeWidth) < 0.05) || null;
      P.FONT = font ? font.family + ", " + FALLBACK_FONT : FALLBACK_FONT;
      widths.clear();
      return P.fontReady();
    };
    detect();
    measure("中", FALLBACK_FONT, FONT_SIZE);
    const fonts = document.fonts;
    const hasLoader = fonts && typeof fonts.load === "function";
    let loaded = !hasLoader;
    if (hasLoader) Promise.resolve().then(() => Promise.all(
      nativeFonts.map(f => fonts.load(`${f.size}px ${f.family}`, "Ai "))
        .concat([fonts.load('8px "Noto Sans"'), fonts.load('8px "Noto Sans SC"', "中")])
    )).catch(() => {}).then(() => { loaded = true; widths.clear(); });
    fontLoading = new Promise(resolve => {
      let attempts = 0;
      const check = () => {
        if ((detect() && loaded) || ++attempts >= 60) {
          if (!font) { fontLoading = null; P.log("原生像素字体未加载，使用备用字体"); }
          resolve();
        } else setTimeout(check, 16);
      };
      Promise.resolve().then(check);
    });
    return fontLoading;
  };
  P.charWidth = function (ch) {
    if (font && pixelChar(ch)) {
      if (font.size !== 10 && "(){}".includes(ch)) return 4;
      if (font.size === 8 && "%/\\".includes(ch)) return 5;
      if (font.size === 8 && ch === ";") return 3;
      return asciiWidths[ch.charCodeAt(0) - 32];
    }
    let w = widths.get(ch);
    if (w !== undefined) return w;
    w = measure(ch, FALLBACK_FONT, FONT_SIZE);
    // 使用备用字宽
    if (w > 0) { widths.set(ch, w); return w; }
    return ch === " " ? 4 : ch >= "⺀" ? 8 : 6;
  };
  P.textWidth = function (text) {
    let w = 0;
    for (const ch of text) w += P.charWidth(ch);
    return w;
  };
  // 按可用宽度分行
  P.splitLines = function (text, maxWidth) {
    const out = [];
    for (const paragraph of String(text).split("\n")) {
      let line = "", width = 0, lastSpace = -1;
      for (const ch of paragraph) {
        const w = P.charWidth(ch);
        if (width + w > maxWidth && line.length > 0) {
          if (ch !== " " && lastSpace > 0) {
            out.push(line.slice(0, lastSpace));
            line = line.slice(lastSpace + 1);
          } else {
            out.push(line);
            line = "";
          }
          width = P.textWidth(line);
          lastSpace = -1;
          if (ch === " ") continue;
        }
        if (ch === " ") lastSpace = line.length;
        line += ch;
        width += w;
      }
      out.push(line);
    }
    return out;
  };
  P.wordWrapHeight = (text, maxWidth) => P.splitLines(text, maxWidth).length * LINE_HEIGHT;
  P.styledWidth = runs => runs.reduce((w, run) => w + P.textWidth(run.text) + (run.bold ? Array.from(run.text).length : 0), 0);
  P.splitStyledLines = function (runs, maxWidth) {
    const lines = []; let line = [], width = 0;
    const flush = () => { lines.push(line); line = []; width = 0; };
    runs.forEach(run => {
      for (const ch of run.text) {
        if (ch === "\n") { flush(); continue; }
        const w = P.charWidth(ch) + (run.bold ? 1 : 0);
        if (width + w > maxWidth && line.length) {
          let space = line.length - 1;
          while (space > 0 && line[space].text !== " ") space--;
          if (ch !== " " && space > 0) {
            const rest = line.slice(space + 1); line.length = space; flush(); line = rest; width = P.styledWidth(line);
          } else { flush(); if (ch === " ") continue; }
        }
        line.push(Object.assign({}, run, { text: ch })); width += w;
      }
    });
    flush();
    return lines.map(line => {
      const merged = [];
      line.forEach(run => {
        const last = merged[merged.length - 1];
        if (last && ["color", "bold", "italic", "underlined", "strikethrough", "obfuscated"].every(k => last[k] === run[k])) last.text += run.text;
        else merged.push(Object.assign({}, run));
      });
      return merged;
    });
  };
  const textStyle = (style, size) => !style ? "" : (style.bold ? `;letter-spacing:${size}px;text-shadow:${size}px 0 currentColor` : "") +
    (style.italic ? ";font-style:italic" : "") + (style.underlined || style.strikethrough ? ";text-decoration:" + [style.underlined && "underline", style.strikethrough && "line-through"].filter(Boolean).join(" ") : "");
  const displayText = (text, style) => style && style.obfuscated ? Array.from(text).map((ch, i) => P.charWidth(ch) === 6 && ch !== " " ? "ABCDEFGH"[(i + P.ticks) % 8] : ch).join("") : text;
  // 按字体复用文字段落
  function writeText(n, text, scale, style, dx = 0, dy = 0) {
    const key = scale + ":" + P.FONT + ":" + dx + ":" + dy + ":" + textStyle(style, scale);
    if (n.text === text && n.fontStyle === key) return;
    const runs = String(text).match(/[\x21-\x7e]+| +|[^\x20-\x7e\n]+|\n/g) || [];
    const nodes = n.textNodes || (n.textNodes = []);
    let x = 0, y = 0, used = 0;
    runs.forEach(run => {
      if (run === "\n") { x = 0; y += FONT_SIZE; return; }
      const width = P.textWidth(run) + (style && style.bold ? Array.from(run).length : 0);
      if (run[0] === " ") { x += width; return; }
      let el = nodes[used++];
      if (!el) { el = document.createElement("span"); n.el.appendChild(el); nodes.push(el); }
      const pixel = font && pixelChar(run[0]);
      const size = pixel ? font.size : FONT_SIZE, line = pixel ? font.line : FONT_SIZE;
      el.style.cssText = `position:absolute;left:${(dx + x) * scale}px;top:${(dy + y + (pixel ? font.top : 0)) * scale}px;` +
        `font-family:${pixel ? P.FONT : FALLBACK_FONT};font-size:${size * scale}px;line-height:${line * scale}px;` +
        `white-space:pre` + textStyle(style, scale);
      el.textContent = run;
      x += width;
    });
    for (let i = used; i < nodes.length; i++) nodes[i].style.cssText = "display:none";
    n.text = text; n.fontStyle = key;
  }
  // 预加载场景纹理
  const preloadImages = new Map();
  P.preloadTexture = function (url) {
    if (!url || preloadImages.has(url)) return;
    const img = document.createElement("img");
    img.style.cssText = "position:absolute;left:-10000px;top:0;width:1px;height:1px;visibility:hidden";
    preloadImages.set(url, img);
    img.src = url;
    document.body.appendChild(img);
  };
  // 清理调色标记并分行
  const WORDS = /[　-鿿＀-￯]\s*|[^\s　-鿿＀-￯]*\s+|[^\s　-鿿＀-￯]+/g;
  P.cutText = function (text, maxWidth) {
    const lines = [];
    let line = "", width = 0;
    for (const word of String(text).match(WORDS) || []) {
      const w = P.textWidth(word.replace(/_/g, ""));
      if (width + w > maxWidth) {
        if (width > 0) { lines.push(line); line = ""; width = 0; }
        else { lines.push(word); continue; }
      }
      line += word;
      width += w;
    }
    if (width > 0) lines.push(line);
    return lines.map(l => l.replace(/_/g, ""));
  };

  // 复用兼容颜色滤镜
  class DrawList {
    constructor(container) {
      this.root = container;
      this.nodes = [];
      this.pools = new Map();
      this.used = 0;
      this.frame = 0;
      this.imageBindings = 0;
      this.mappedFaces = 0;
      this.faceFilterPixels = 0;
    }
    begin() {
      this.used = 0;
      this.frame++;
      this.mappedFaces = 0;
      this.faceFilterPixels = 0;
      this.pools.forEach(pool => { pool.used = 0; });
    }
    waterMask() { /* 按画家顺序排序面片 */ }
    reserve() { /* 按需扩展节点池 */ }
    end() {
      this.nodes.forEach(n => { if (n.frame !== this.frame) this.style(n, "display:none"); });
    }
    // 复用同类图片节点
    take(kind, src, mapped) {
      const key = kind === "image" ? (mapped ? "mapped:" : "image:") + src : kind;
      let pool = this.pools.get(key);
      if (!pool) { pool = { nodes: [], used: 0 }; this.pools.set(key, pool); }
      let n = pool.nodes[pool.used++];
      if (!n) {
        const el = document.createElement("div");
        this.root.appendChild(el);
        n = { el, css: "", kind, text: "", img: null, src: src || "", imgCss: "", clip: null, clipCss: "", shade: null, glint: null, glintImage: null };
        if (kind === "image") {
          if (mapped) { n.clip = document.createElement("div"); n.el.appendChild(n.clip); }
          n.img = document.createElement("img");
          n.img.src = src;
          (n.clip || n.el).appendChild(n.img);
          this.imageBindings++;
        }
        pool.nodes.push(n);
        this.nodes.push(n);
      }
      if (n.shade) n.shade.style.cssText = "display:none";
      if (n.glint) n.glint.style.cssText = "display:none";
      if (n.pattern) n.pattern.style.cssText = "display:none";
      n.order = this.used++;
      n.frame = this.frame;
      return n;
    }
    style(n, css) {
      css += ";z-index:" + n.order;
      if (n.css !== css) { n.el.style.cssText = css; n.css = css; }
      return n;
    }
    // 绘制矩形
    box(x, y, w, h, extra, kind, src) {
      return this.style(this.take(kind || "box", src), `position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(${P.px(x)},${P.px(y)});width:${P.px(w)};height:${P.px(h)};${extra || ""}`);
    }
    // 填充渐变多边形
    polygon(x, y, w, h, points, stops) {
      const clip = points.map(p => `${P.px(p[0])} ${P.px(p[1])}`).join(",");
      const grad = stops.map(s => `${P.css(s[1])} ${(s[0] * 100).toFixed(2)}%`).join(",");
      this.box(x, y, w, h, `clip-path:polygon(${clip});background-image:linear-gradient(90deg,${grad})`);
    }
    fill(x0, y0, x1, y1, c) {
      if (c[3] <= 0) return;
      this.box(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0), `background-color:${P.css(c)}`);
    }
    // 绘制纵向渐变矩形
    gradient(x0, y0, x1, y1, top, bottom) {
      if (top[3] <= 0 && bottom[3] <= 0) return;
      this.box(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0),
        `background-image:linear-gradient(180deg,${P.css(top)},${P.css(bottom)})`);
    }
    // 绘制文本和阴影
    text(str, x, y, c, shadow, scale, style) {
      if (c[3] <= 0 || str === "") return;
      const s = scale || 1;
      if (shadow) this.text(str, x + s, y + s, [c[0] >> 2, c[1] >> 2, c[2] >> 2, c[3]], false, s, style);
      const n = this.style(this.take("text"), `position:absolute;left:0;top:0;transform:translate(${P.px(x)},${P.px(y)});white-space:pre;font-size:0;line-height:0;color:${P.css(c)}`);
      writeText(n, displayText(str, style), s * P.view.cssPerGui, style);
    }
    centeredText(str, x, y, c, shadow) { this.text(str, x - P.textWidth(str) / 2, y, c, shadow); }
    // 投影告示牌文字
    projectedText(str, o, u, v, color, clip, style) {
      if (!str) return;
      clip = clip || [[0, 0], [1, 0], [1, 1], [0, 1]];
      const width = Math.max(1, P.styledWidth([Object.assign({}, style, { text: str })]));
      const jx = [u[0] - o[0], u[1] - o[1]], jy = [v[0] - o[0], v[1] - o[1]], k = P.view.cssPerGui;
      const n = this.style(this.take("text"), `position:absolute;left:0;top:0;transform-origin:0 0;` +
        `transform:matrix(${jx[0] * k / width},${jx[1] * k / width},${jy[0] * k / 8},${jy[1] * k / 8},${P.num(o[0])},${P.num(o[1])});` +
        `width:${width}px;height:8px;white-space:pre;font-size:0;line-height:0;color:${P.css(color)};shape-rendering:optimizeSpeed;clip-path:polygon(${clip.map(p => (p[0] * width) + "px " + (p[1] * 8) + "px").join(",")})`);
      writeText(n, displayText(str, style), 1, style);
    }
    // 缩放滚动标题
    flippedText(str, x, y, c, sy, pivotY) {
      if (c[3] <= 0 || str === "" || Math.abs(sy) < 1e-3) return;
      const n = this.style(this.take("text"), `position:absolute;left:0;top:0;transform-origin:0 0;transform:matrix(1,0,0,${sy.toFixed(4)},${P.num(x)},${P.num(pivotY + (y - pivotY) * sy)});white-space:pre;font-size:0;line-height:0;color:${P.css(c)}`);
      writeText(n, str, P.view.cssPerGui);
    }
    // 裁剪偏移文字
    clippedText(str, x, y, clipW, h, dx, dy, c) {
      if (clipW <= 0 || c[3] <= 0) return;
      const n = this.box(x, y, clipW, h, `overflow:hidden;white-space:pre;font-size:0;line-height:0;color:${P.css(c)};box-sizing:border-box`, "text");
      writeText(n, str, P.view.cssPerGui, null, dx, dy);
    }
    // 绘制纹理区域
    sprite(src, u, v, uw, vh, texW, texH, x, y, w, h, alpha, filter) {
      const sx = w / uw, sy = h / vh;
      const n = this.box(x, y, w, h, `overflow:hidden;opacity:${(alpha === undefined ? 1 : alpha).toFixed(3)}`, "image", src);
      const css = `position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(${P.px(-u * sx)},${P.px(-v * sy)});width:${P.px(texW * sx)};height:${P.px(texH * sy)};image-rendering:pixelated${filter ? ";filter:" + filter : ""}`;
      if (n.imgCss !== css) { n.img.style.cssText = css; n.imgCss = css; }
    }
    // 仿射变换纹理
    texturedQuad(src, o, u, v, filter, size) {
      const s = size || 16, k = P.view.cssPerGui / s, f = n => n.toFixed(5);
      const n = this.style(this.take("image", src), `position:absolute;left:0;top:0;width:${s}px;height:${s}px;transform-origin:0 0;` +
        `transform:matrix(${f((u[0] - o[0]) * k)},${f((u[1] - o[1]) * k)},${f((v[0] - o[0]) * k)},${f((v[1] - o[1]) * k)},${P.num(o[0])},${P.num(o[1])})`);
      const css = `position:absolute;left:0;top:0;width:${s}px;height:${s}px;image-rendering:pixelated${filter ? ";filter:" + filter : ""}`;
      if (n.imgCss !== css) { n.img.style.cssText = css; n.imgCss = css; }
    }
    // 裁剪图片并应用滤镜
    repeatingQuadMap(src, o, u, v, a, b, c, clip, filter, size, blend) {
      this.texturedQuadMap(src, o, u, v, a, b, c, clip, filter, size, null, blend, null, null, null, false, true);
    }
    texturedQuadMap(src, o, u, v, a, b, c, clip, filter, size, tile, blend, shade, glint, water, joinEdges, repeat) {
      const p1 = b[0] - a[0], q1 = b[1] - a[1], p2 = c[0] - a[0], q2 = c[1] - a[1], det = p1 * q2 - p2 * q1;
      if (!Number.isFinite(det) || Math.abs(det) < 1e-12 || !clip || clip.length < 3) return;
      // 复用面片样式
      const state = shade || glint || repeat ? null : [P.view.cssPerGui, size, filter, blend, joinEdges,
        o[0], o[1], u[0], u[1], v[0], v[1], a[0], a[1], b[0], b[1], c[0], c[1], clip.length];
      if (state) {
        clip.forEach(p => state.push(p[0], p[1]));
        if (tile) state.push(...tile);
        const pool = this.pools.get("mapped:" + src), old = pool && pool.nodes[pool.used], cache = old && old.mapping;
        if (cache && state.length === cache.state.length && state.every((value, i) => value === cache.state[i])) {
          this.style(this.take("image", src, true), cache.css);
          this.mappedFaces++;
          this.faceFilterPixels += cache.filterPixels;
          return;
        }
      }
      const ux = u[0] - o[0], uy = u[1] - o[1], vx = v[0] - o[0], vy = v[1] - o[1];
      const jx = [(ux * q2 - vx * q1) / det, (uy * q2 - vy * q1) / det], jy = [(vx * p1 - ux * p2) / det, (vy * p1 - uy * p2) / det];
      let x = o[0] - jx[0] * a[0] - jy[0] * a[1], y = o[1] - jx[1] * a[0] - jy[1] * a[1];
      const s = size || 16, k = P.view.cssPerGui / s, f = n => n.toFixed(5), at = n => (n * s).toFixed(3) + "px";
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const low = [Infinity, Infinity], high = [-Infinity, -Infinity];
      for (const p of clip) {
        const px = x + jx[0] * p[0] + jy[0] * p[1], py = y + jx[1] * p[0] + jy[1] * p[1];
        if (!Number.isFinite(px) || !Number.isFinite(py)) return;
        minX = Math.min(minX, px); minY = Math.min(minY, py);
        maxX = Math.max(maxX, px); maxY = Math.max(maxY, py);
        low[0] = Math.min(low[0], p[0]); low[1] = Math.min(low[1], p[1]);
        high[0] = Math.max(high[0], p[0]); high[1] = Math.max(high[1], p[1]);
      }
      if (low[0] === high[0] || low[1] === high[1]) return;
      // 衔接不透明面边缘
      if (joinEdges && !glint) {
        const w = maxX - minX, h = maxY - minY;
        const gx = Math.min(0.4 / P.view.cssPerGui, w * 0.1), gy = Math.min(0.4 / P.view.cssPerGui, h * 0.1);
        const sx = w > 1e-10 ? 1 + 2 * gx / w : 1, sy = h > 1e-10 ? 1 + 2 * gy / h : 1;
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        x = cx + (x - cx) * sx; y = cy + (y - cy) * sy;
        jx[0] *= sx; jy[0] *= sx; jx[1] *= sy; jy[1] *= sy;
        minX -= gx; maxX += gx; minY -= gy; maxY += gy;
      }
      const pad = 1 / P.view.cssPerGui;
      minX -= pad; minY -= pad;
      const width = maxX + pad - minX, height = maxY + pad - minY;
      const left = low[0] * s, top = low[1] * s, cw = (high[0] - low[0]) * s, ch = (high[1] - low[1]) * s;
      const rectangle = clip.length === 4 && clip.every((p, i) => {
        const q = clip[(i + 1) % clip.length];
        return (Math.abs(p[0] - low[0]) < 1e-10 || Math.abs(p[0] - high[0]) < 1e-10)
          && (Math.abs(p[1] - low[1]) < 1e-10 || Math.abs(p[1] - high[1]) < 1e-10)
          && ((Math.abs(p[0] - q[0]) < 1e-10) !== (Math.abs(p[1] - q[1]) < 1e-10));
      });
      const css = `position:absolute;left:${P.px(minX)};top:${P.px(minY)};width:${P.px(width)};height:${P.px(height)};overflow:hidden${filter ? ";filter:" + filter : ""}${blend ? ";mix-blend-mode:" + blend : ""}`;
      const n = this.style(this.take("image", src, true), css);
      n.mapping = state ? { state, css, filterPixels: filter ? width * height * P.view.cssPerGui * P.view.cssPerGui : 0 } : null;
      const clipCss = `position:absolute;left:0;top:0;width:${f(cw)}px;height:${f(ch)}px;overflow:hidden;shape-rendering:optimizeSpeed;transform-origin:0 0;` +
        `transform:matrix(${f(jx[0] * k)},${f(jx[1] * k)},${f(jy[0] * k)},${f(jy[1] * k)},${P.num(x + jx[0] * low[0] + jy[0] * low[1] - minX)},${P.num(y + jx[1] * low[0] + jy[1] * low[1] - minY)})` +
        (rectangle ? "" : `;clip-path:polygon(${clip.map(p => at(p[0] - low[0]) + " " + at(p[1] - low[1])).join(",")})`);
      if (n.clipCss !== clipCss) { n.clip.style.cssText = clipCss; n.clipCss = clipCss; }
      const w = tile ? s / (tile[2] - tile[0]) : s, h = tile ? s / (tile[3] - tile[1]) : s;
      const offset = tile ? `;transform-origin:0 0;transform:translate(${(-tile[0] * w).toFixed(3)}px,${(-tile[1] * h).toFixed(3)}px)` : "";
      if (repeat) {
        if (n.imgCss !== "display:none") { n.img.style.cssText = "display:none"; n.imgCss = "display:none"; }
        if (!n.pattern) { n.pattern = document.createElement("div"); n.clip.appendChild(n.pattern); }
        n.pattern.style.cssText = `position:absolute;left:0;top:0;width:${f(cw)}px;height:${f(ch)}px;image-rendering:pixelated;` +
          `background-image:url('${src}');background-size:${s}px ${s}px;background-position:${f(-left)}px ${f(-top)}px;background-repeat:repeat`;
      } else if (glint) {
        if (n.imgCss !== "display:none") { n.img.style.cssText = "display:none"; n.imgCss = "display:none"; }
        if (!n.glint) { n.glint = document.createElement("div"); n.glintImage = document.createElement("div"); n.glint.appendChild(n.glintImage); n.clip.appendChild(n.glint); }
        n.glint.style.cssText = `position:absolute;left:${f(-left)}px;top:${f(-top)}px;width:${s}px;height:${s}px;overflow:hidden;opacity:${0.5625 * (glint.alpha == null ? 1 : glint.alpha)};mask-image:url('${src}');mask-size:${w}px ${h}px;mask-position:${tile ? -tile[0] * w : 0}px ${tile ? -tile[1] * h : 0}px;mask-repeat:no-repeat`;
        const time = glint.time * 200, scale = glint.scale, off = glint.offset || [0, 0];
        const cs = Math.cos(Math.PI / 18), sn = Math.sin(Math.PI / 18), x0 = -sn * s, extent = (cs + sn) * s;
        const tx = -(time % 110000) / 110000 + scale * (cs * off[0] - sn * off[1]);
        const ty = (time % 30000) / 30000 + scale * (sn * off[0] + cs * off[1]);
        n.glintImage.style.cssText = `position:absolute;left:0;top:0;width:${extent}px;height:${extent}px;transform-origin:0 0;transform:matrix(${cs},${-sn},${sn},${cs},${cs * x0},${-sn * x0});background-image:url('${glint.src}');background-size:${s / scale}px ${s / scale}px;background-position:${-x0 - tx * s / scale}px ${-ty * s / scale}px;background-repeat:repeat`;
      } else {
        const css = `position:absolute;left:${f(-left)}px;top:${f(-top)}px;width:${w}px;height:${h}px;image-rendering:pixelated${offset}`;
        if (n.imgCss !== css) { n.img.style.cssText = css; n.imgCss = css; }
      }
      if (shade) {
        if (!n.shade) { n.shade = document.createElement("div"); n.clip.appendChild(n.shade); }
        const dx = shade[1], dy = shade[2], lo = shade[0] + Math.min(0, dx) + Math.min(0, dy), hi = shade[0] + Math.max(0, dx) + Math.max(0, dy);
        const gradient = hi - lo < 1e-8 ? `background-color:rgba(0,0,0,${P.clamp(lo, 0, 1)})`
          : `background-image:linear-gradient(${Math.atan2(dx, -dy) * 180 / Math.PI}deg,rgba(0,0,0,0) ${-lo / (hi - lo) * 100}%,rgba(0,0,0,1) ${(1 - lo) / (hi - lo) * 100}%)`;
        n.shade.style.cssText = `position:absolute;left:${f(-left)}px;top:${f(-top)}px;width:${s}px;height:${s}px;${gradient};mask-image:url('${src}');mask-size:${w}px ${h}px;mask-position:${tile ? -tile[0] * w : 0}px ${tile ? -tile[1] * h : 0}px;mask-repeat:no-repeat`;
      }
      this.mappedFaces++;
      if (filter) this.faceFilterPixels += width * height * P.view.cssPerGui * P.view.cssPerGui;
    }
    // 绘制线段
    line(a, b, width, c) {
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < 1e-3) return;
      const ux = dx / len, uy = dy / len, k = P.view.cssPerGui, f = n => n.toFixed(4);
      this.style(this.take("box"), `position:absolute;left:0;top:0;width:1px;height:1px;transform-origin:0 0;` +
        `transform:matrix(${f(ux * len * k)},${f(uy * len * k)},${f(-uy * width * k)},${f(ux * width * k)},${P.num(a[0] + uy * width / 2)},${P.num(a[1] - ux * width / 2)});background-color:${P.css(c)}`);
    }
    // 绘制物品图标
    item(id, x, y, s, alpha) {
      const size = Math.round(16 * s * P.view.cssPerGui);
      this.sprite(P.itemIcon(id, size), 0, 0, 1, 1, 1, 1, x, y, 16 * s, 16 * s, alpha);
    }
  }
  // 生成物品图标地址
  P.itemIcon = (id, size) => `geo-item://${(typeof id === "object" && id ? id.id : String(id)).replace(/^minecraft:/, "").replace(/:/g, "%3A")}?width=${size}&height=${size}`;
  P.DrawList = DrawList;
})();
