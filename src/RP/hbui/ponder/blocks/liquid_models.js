// 生成液体表面
(function () {
  const P = window.Ponder, M = P.Mat;
  const nameOf = block => P.blockId(block).replace(/^minecraft:/, "");
  // 读取格内液体
  const fluidOf = block => (!block ? null : P.vanilla.liquids[nameOf(block)] ? block : P.liquidOf(block));
  // 判断液体类型
  const kindOf = block => { const f = fluidOf(block); return f ? nameOf(f).replace(/^flowing_/, "") : null; };
  P.liquidKind = kindOf;

  P.liquidHeight = (block, above) => kindOf(above) === kindOf(block) ? 1 : ownHeight(fluidOf(block));

  // 构建液体模型
  const models = new Map();
  const OVERLAY = "/hbui/ponder/assets/water_overlay.png";
  P.liquidModel = function (block) {
    const name = nameOf(block), t = P.vanilla.liquids[name];
    if (!t) return null;
    if (!models.has(name)) {
      const stillEntry = P.vanilla.textures[t.still], still = P.textureOf(stillEntry), flow = P.textureOf(P.vanilla.textures[t.flow]), faces = {};
      Object.keys(P.FACES).forEach(f => { faces[f] = still.url; });
      const lava = kindOf(block) === "lava";
      const overlay = lava ? null : P.textureOf({ url: OVERLAY, w: 16, h: 16, tint: stillEntry.tint, alpha: stillEntry.alpha });
      models.set(name, { id: P.blockId(block), shape: "liquid", quads: [], faces, tint: null, full: false, opaque: false, still, flow, overlay, lava });
    }
    return models.get(name);
  };

  const depthOf = block => P.blockStates(block).liquid_depth || 0;
  // 计算液面高度
  const ownHeight = block => { const d = depthOf(block); return (d === 0 || d >= 8 ? 8 : 8 - d) / 9; };
  const solid = block => !!block && P.blockModel(block).full;
  // 判断邻块是否遮挡液体面
  const covers = block => !!block && P.blockModel(block).full && P.blockModel(block).opaque;
  // 缓存含水方块遮挡结果
  const boundaries = new WeakMap();
  function closedFaces(model) {
    if (boundaries.has(model)) return boundaries.get(model);
    const closed = new Set();
    Object.keys(P.FACES).forEach(side => {
      if (model.full) { if (model.opaque) closed.add(side); return; }
      const n = P.FACES[side].n, axes = [0, 1, 2].filter(i => !n[i]), a = axes[0], b = axes[1];
      const rects = [];
      (model.quads || []).forEach(q => {
        if (q.cull !== side || !q.solid) return;
        const du = [q.u[a] - q.o[a], q.u[b] - q.o[b]], dv = [q.v[a] - q.o[a], q.v[b] - q.o[b]];
        if (!((Math.abs(du[0]) < 1e-6 && Math.abs(dv[1]) < 1e-6)
          || (Math.abs(du[1]) < 1e-6 && Math.abs(dv[0]) < 1e-6))) return;
        const points = [q.o, q.u, q.v, q.u.map((v, i) => v + q.v[i] - q.o[i])];
        const lo = axis => Math.max(0, Math.min(...points.map(p => p[axis]))), hi = axis => Math.min(1, Math.max(...points.map(p => p[axis])));
        const r = [lo(a), lo(b), hi(a), hi(b)];
        if (r[2] - r[0] > 1e-6 && r[3] - r[1] > 1e-6) rects.push(r);
      });
      const cuts = [0, 1];
      rects.forEach(r => { cuts.push(r[0], r[2]); });
      cuts.sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i++) {
        if (cuts[i] - cuts[i - 1] < 1e-6) continue;
        const x = (cuts[i] + cuts[i - 1]) / 2;
        const spans = rects.filter(r => r[0] <= x && r[2] >= x).sort((a, b) => a[1] - b[1]);
        let end = 0;
        for (const r of spans) { if (r[1] > end + 1e-6) break; end = Math.max(end, r[3]); }
        if (end < 1 - 1e-6) return;
      }
      closed.add(side);
    });
    boundaries.set(model, closed);
    return closed;
  }
  P.closedBlockFaces = closedFaces;
  const normalize = v => { const l = Math.hypot(v[0], v[1], v[2]); return l < 1e-4 ? [0, 0, 0] : [v[0] / l, v[1] / l, v[2] / l]; };

  // 计算邻格液面高度
  function heightAt(at, kind, dx, dy, dz) {
    const b = at(dx, dy, dz);
    if (kindOf(b) === kind) return kindOf(at(dx, dy + 1, dz)) === kind ? 1 : ownHeight(fluidOf(b));
    return solid(b) ? -1 : 0;
  }
  // 计算液面角点高度
  function cornerHeight(at, kind, own, a, b, diagonal) {
    if (a >= 1 || b >= 1) return 1;
    const sum = [0, 0];
    const add = h => { if (h >= 0.8) { sum[0] += h * 10; sum[1] += 10; } else if (h >= 0) { sum[0] += h; sum[1] += 1; } };
    if (a > 0 || b > 0) {
      const d = heightAt(at, kind, diagonal[0], 0, diagonal[1]);
      if (d >= 1) return 1;
      add(d);
    }
    add(own); add(a); add(b);
    return sum[0] / sum[1];
  }

  const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const ICE = /^(minecraft:)?(ice|frosted_ice)$/;
  // 判断非冰类坚固边界
  const solidFace = block => solid(block) && !ICE.test(P.blockId(block));
  // 计算液体流向
  function flowOf(at, kind, block) {
    const own = ownHeight(block);
    let x = 0, z = 0;
    SIDES.forEach(d => {
      const b = at(d[0], 0, d[1]), k = kindOf(b);
      if (k && k !== kind) return;
      let diff = 0;
      if (!k) {
        const below = at(d[0], -1, d[1]);
        if (!solid(b) && kindOf(below) === kind) diff = own - (ownHeight(fluidOf(below)) - 0.8888889);
      } else diff = own - ownHeight(fluidOf(b));
      x += d[0] * diff; z += d[1] * diff;
    });
    let v = [x, 0, z];
    if (depthOf(block) >= 8 && SIDES.some(d => solidFace(at(d[0], 0, d[1])) || solidFace(at(d[0], 1, d[1])))) {
      v = normalize(v);
      v[1] -= 6;
    }
    return normalize(v);
  }
  // 判断顶面背面是否可见
  function backwardUp(at, kind) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const b = at(dx, 1, dz);
      if (kindOf(b) !== kind && !covers(b)) return true;
    }
    return false;
  }

  const face = (out, pts, uvs, look, twoSided) => P.blockPolygon(out, M.id(), pts, uvs, look, twoSided);
  // 匹配水面覆盖纹理
  const SEE_THROUGH = /^minecraft:(.*glass|ice|frosted_ice|blue_ice|slime|honey_block|.*leaves.*)$/;
  const showsOverlay = block => !!block && SEE_THROUGH.test(P.blockId(block));
  // 排除镂空模型边界
  const OPEN = /^minecraft:(.*glass.*|.*leaves.*|.*rail|.*door|.*sign|.*torch|ladder|.*vine|.*lichen|.*coral.*|.*seagrass|kelp.*|.*lantern|.*candle.*|.*campfire|sea_pickle|frog_spawn|waterlily|barrier|.*ice|slime|honey_block)$/;

  // 生成液体面片
  P.liquidQuads = function (block, at) {
    const model = P.blockModel(block), kind = kindOf(block), out = [];
    const host = at(0, 0, 0), self = host && P.liquidOf(host) && !OPEN.test(P.blockId(host)) ? closedFaces(P.blockModel(host)) : null;
    // 设置液体透明度
    const look = tex => ({ tex, dim: true, solid: model.lava, water: !model.lava });
    const other = (dx, dy, dz) => kindOf(at(dx, dy, dz)) !== kind;
    const up = other(0, 1, 0), down = !(self && self.has("down")) && other(0, -1, 0) && !covers(at(0, -1, 0));
    const own = heightAt(at, kind, 0, 0, 0);
    let ne = 1, nw = 1, se = 1, sw = 1;
    if (own < 1) {
      const n = heightAt(at, kind, 0, 0, -1), s = heightAt(at, kind, 0, 0, 1), e = heightAt(at, kind, 1, 0, 0), w = heightAt(at, kind, -1, 0, 0);
      ne = cornerHeight(at, kind, own, n, e, [1, -1]);
      nw = cornerHeight(at, kind, own, n, w, [-1, -1]);
      se = cornerHeight(at, kind, own, s, e, [1, 1]);
      sw = cornerHeight(at, kind, own, s, w, [-1, 1]);
    }
    const y0 = down ? 0.001 : 0;
    if (up && !(Math.min(ne, nw, se, sw) >= 1 && covers(at(0, 1, 0)))) {
      ne -= 0.001; nw -= 0.001; se -= 0.001; sw -= 0.001;
      const flow = flowOf(at, kind, block);
      let tex = model.still, uv = [[0, 0], [0, 1], [1, 1], [1, 0]];
      // 按流向旋转纹理
      if (flow[0] !== 0 || flow[2] !== 0) {
        const angle = Math.atan2(flow[2], flow[0]) - Math.PI / 2, s = Math.sin(angle) * 0.25, c = Math.cos(angle) * 0.25;
        tex = model.flow;
        uv = [[0.5 - c - s, 0.5 - c + s], [0.5 - c + s, 0.5 + c + s], [0.5 + c + s, 0.5 + c - s], [0.5 + c - s, 0.5 - c - s]];
      }
      const pts = [[0, nw, 0], [0, sw, 1], [1, se, 1], [1, ne, 0]], both = model.lava && backwardUp(at, kind);
      // 拆分非共面液体顶面
      if (Math.abs(nw + se - sw - ne) < 1e-6) face(out, pts, uv, look(tex), both);
      else {
        face(out, [pts[0], pts[1], pts[2]], [uv[0], uv[1], uv[2]], look(tex), both);
        face(out, [pts[0], pts[2], pts[3]], [uv[0], uv[2], uv[3]], look(tex), both);
      }
    }
    // 生成液体侧面
    [[nw, ne, [0, 0.001], [1, 0.001], [0, 0, -1], "north"], [se, sw, [1, 0.999], [0, 0.999], [0, 0, 1], "south"],
      [sw, nw, [0.001, 1], [0.001, 0], [-1, 0, 0], "west"], [ne, se, [0.999, 0], [0.999, 1], [1, 0, 0], "east"]].forEach(([h1, h2, a, b, d, side]) => {
      const beside = at(d[0], d[1], d[2]);
      if ((self && self.has(side)) || !other(d[0], d[1], d[2]) || covers(beside)) return;
      const overlay = model.overlay && showsOverlay(beside);
      face(out, [[a[0], h1, a[1]], [b[0], h2, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]],
        [[0, (1 - h1) / 2], [0.5, (1 - h2) / 2], [0.5, 0.5], [0, 0.5]], look(overlay ? model.overlay : model.flow), model.lava && !overlay);
    });
    if (down) face(out, [[0, y0, 1], [0, y0, 0], [1, y0, 0], [1, y0, 1]], [[0, 1], [0, 0], [1, 0], [1, 1]], look(model.still), false);
    return out;
  };
})();
