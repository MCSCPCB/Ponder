// 绘制可见分区方块
(function () {
  const P = window.Ponder, M = P.Mat;
  const DIRS = { up: [0, 1, 0], down: [0, -1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };

  // 计算分区淡入亮度
  const curve = l => { const f = l / 15, b = f / (4 - 3 * f), g = 1 - Math.pow(1 - b, 4); return 0.04 + 0.96 * P.lerp(0.5, b, g); };
  const lightFromFade = (P.lightFromFade = fade => (fade === 1 ? 1 : curve(P.int(P.lerp(fade, 5, 15))) / curve(15)));

  // 组合场景和分区变换
  function sectionMatrix(scene, e, pt) {
    let m = scene.transform.matrix(pt);
    const fade = e.fade.getValue(pt);
    if (e.fadeVec) m = M.translate(m, e.fadeVec[0] * (fade - 1), e.fadeVec[1] * (fade - 1), e.fadeVec[2] * (fade - 1));
    return e.transform(m, pt);
  }

  // 生成未遮挡面片
  function blocksOf(world, e) {
    if (e.built && e.builtVersion === e.version && e.builtWorldVersion === world.blockVersion) return e.built;
    const out = [], has = (x, y, z) => e.section.has(x, y, z);
    e.section.keys.forEach(k => {
      const p = k.split(",").map(Number), block = P.withDustJoins(world, p[0], p[1], p[2], world.getBlock(p[0], p[1], p[2]));
      if (!block) return;
      const model = P.blockModel(block);
      // 判断邻面遮挡
      const hidden = f => {
        const d = DIRS[f], nx = p[0] + d[0], ny = p[1] + d[1], nz = p[2] + d[2];
        const other = has(nx, ny, nz) && world.getBlock(nx, ny, nz);
        if (!other) return false;
        const om = P.blockModel(other);
        return om.full && (om.opaque || om.id === model.id);
      };
      const around = (dx, dy, dz) => (has(p[0] + dx, p[1] + dy, p[2] + dz) ? world.getBlock(p[0] + dx, p[1] + dy, p[2] + dz) : null);
      if (model.shape === "liquid") {
        const quads = P.liquidQuads(block, around);
        if (quads.length) out.push({ p, model, quads });
        return;
      }
      if (model.shape === "model") {
        const quads = model.quads.filter(q => !q.cull || !hidden(q.cull)).map(q => {
          if (!q.look.tex.ao || q.look.tex.alpha < 1 || q.look.dim === false || luminous(block)) return q;
          return Object.assign({}, q, { ao: P.ambientOcclusion(q, around) });
        });
        const entity = world.getBlockEntity(p);
        if (quads.length || model.moving || entity) out.push({ p, offset: P.blockOffset(block, p), model, quads, entity });
      } else {
        const faces = model.shape === "wire" ? [["up", P.WIRE_FACE]] : Object.keys(DIRS).filter(f => !hidden(f)).map(f => [f, P.FACES[f]]);
        const entity = world.getBlockEntity(p);
        if (faces.length || entity) out.push({ p, model, faces, entity, ao: luminous(block) ? null : faces.map(f => P.ambientOcclusion(f[1], around)) });
      }
      // 叠加方块内液体
      const liquid = P.liquidOf(block);
      if (liquid) {
        const quads = P.liquidQuads(liquid, around);
        if (quads.length) out.push({ p, model: P.blockModel(liquid), quads });
      }
    });
    // 按实际高度排序薄模型
    out.forEach(b => {
      const quads = b.model.quads;
      if (b.entity || b.model.moving || !quads || !quads.length) return;
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      quads.forEach(q => [q.o, q.u, q.v, q.u.map((v, i) => v + q.v[i] - q.o[i])].forEach(p => {
        p.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
      }));
      b.center = lo.map((v, i) => b.p[i] + (v + hi[i]) / 2 + (b.offset ? b.offset[i] : 0));
    });
    e.built = out;
    e.builtVersion = e.version;
    e.builtWorldVersion = world.blockVersion;
    return out;
  }

  const luminous = block => P.blockLighting(block)[5] > 0;
  // 计算角点环境遮蔽
  P.ambientOcclusion = function (q, around) {
    const axis = [0, 1, 2].reduce((a, i) => Math.abs(q.n[i]) > Math.abs(q.n[a]) ? i : a, 0), axes = [0, 1, 2].filter(i => i !== axis);
    const sign = q.n[axis] < 0 ? -1 : 1, base = [0, 0, 0];
    const points = [q.o, q.u, q.u.map((v, i) => v + q.v[i] - q.o[i]), q.v];
    const self = around(0, 0, 0), full = P.blockLighting(self)[3];
    if (points.every(p => p[axis] === points[0][axis]) && (full || (sign > 0 ? points[0][axis] > 0.9999 : points[0][axis] < 0.0001))) base[axis] = sign;
    const sample = p => P.blockLighting(around(...p))[0];
    const blocksView = p => { const next = p.slice(); next[axis] += sign; const light = P.blockLighting(around(...next)); return light[2] && light[1] !== 0; };
    // 替代被遮挡的对角采样
    const first = axis === 0 ? [0, sign > 0 ? -1 : 1, 0] : axis === 1 ? [sign, 0, 0] : sign > 0 ? [-1, 0, 0] : [0, 1, 0];
    const fallback = sample(base.map((v, i) => v + first[i])), center = sample(base), corners = [];
    for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) {
      const a = base.slice(), b = base.slice(), c = base.slice();
      a[axes[0]] += u ? 1 : -1; b[axes[1]] += v ? 1 : -1;
      c[axes[0]] = a[axes[0]]; c[axes[1]] = b[axes[1]];
      const x = sample(a), y = sample(b), diagonal = blocksView(a) && blocksView(b) ? fallback : sample(c);
      corners.push((center + x + y + diagonal) / 4);
    }
    return points.map(p => P.lerp(P.clamp(p[axes[1]], 0, 1), P.lerp(P.clamp(p[axes[0]], 0, 1), corners[0], corners[1]), P.lerp(P.clamp(p[axes[0]], 0, 1), corners[2], corners[3])));
  };

  // 组合面片着色
  const filterOf = (shade, tint, tex, offset) => {
    const t = tex && tex.tint, a = tex ? tex.alpha : 1;
    const c = [0, 1, 2].map(i => (tint ? tint[i] : 1) * (t ? t[i] : 1) * shade);
    if (!offset && c.every(v => v > 0.995) && a > 0.995) return null;
    const o = offset ? offset.map(v => v.toFixed(3)) : [0, 0, 0];
    return `coh-color-matrix(${c[0].toFixed(3)}, 0, 0, 0, ${o[0]}, 0, ${c[1].toFixed(3)}, 0, 0, ${o[1]}, 0, 0, ${c[2].toFixed(3)}, 0, ${o[2]}, 0, 0, 0, ${a.toFixed(3)}, 0)`;
  };
  // 保持面片公共边界
  function corners(m, p, face, grow) {
    const g = grow || 0, o = face.o;
    const at = (du, dv) => M.apply(m,
      p[0] + o[0] + du * (face.u[0] - o[0]) + dv * (face.v[0] - o[0]),
      p[1] + o[1] + du * (face.u[1] - o[1]) + dv * (face.v[1] - o[1]),
      p[2] + o[2] + du * (face.u[2] - o[2]) + dv * (face.v[2] - o[2]));
    return g ? [at(-g, -g), at(1 + g, -g), at(-g, 1 + g)] : [at(0, 0), at(1, 0), at(0, 1)];
  }
  // 判断面是否朝向镜头
  const facing = (m, n) => m[8] * n[0] + m[9] * n[1] + m[10] * n[2] > 0;

  P.renderWorldSections = function (d, scene, pt) {
    const items = [];
    scene.forEachVisible(P.WorldSectionElement, e => {
      if (e.isEmpty()) return;
      const m = sectionMatrix(scene, e, pt), light = lightFromFade(e.fade.getValue(pt));
      blocksOf(scene.world, e).forEach(b => {
        const c = M.apply(m, ...(b.center || b.p.map(v => v + 0.5)));
        items.push({ m, b, depth: c[2], light });
      });
      if (e.selectedBlock) scene.selection = { m, p: e.selectedBlock };
    });
    P.particleItems(scene, pt).forEach(p => items.push(p));
    P.entityItems(scene, pt).forEach(p => items.push(p));
    const blockPx = 30 * scene.transform.renderScale(), grow = 0.5 / blockPx, size = Math.max(16, Math.round(blockPx * P.view.cssPerGui));
    // 收集场景实体绘制项
    const base = scene.transform.matrix(pt);
    scene.elements.forEach(e => { if (e.visible && e.renderItems) e.renderItems(scene, base, pt, blockPx).forEach(p => items.push(p)); });
    items.sort((a, b) => a.depth - b.depth);
    const breaking = scene.world.breaking, ticks = animationTicks();
    items.forEach(it => {
      if (it.draw) { it.draw(d); return; }
      // 叠加方块破坏纹理
      const stage = breaking.get(P.blockKey(it.b.p[0], it.b.p[1], it.b.p[2]));
      if (it.b.entity && P.drawBlockEntity(d, it.b.entity, M.translate(it.m, ...it.b.p), pt, it.light, size, ticks, it.b.model, it.b.quads)) return;
      if (it.b.quads) {
        // 追加动态部件面片
        const quads = it.b.model.moving ? it.b.quads.concat(it.b.model.moving(ticks, it.b.p)) : it.b.quads;
        const pos = it.b.p.map((v, i) => v + (it.b.offset ? it.b.offset[i] : 0));
        drawQuads(d, M.translate(it.m, ...pos), quads, it.light, size, stage, it.b.model.tint, ticks);
        return;
      }
      it.b.faces.forEach((f, i) => {
        const face = f[1];
        if (!facing(it.m, face.n)) return;
        const c = corners(it.m, it.b.p, face, it.b.model.opaque ? grow : 0);
        const src = it.b.model.faces[f[0]];
        d.texturedQuad(src, c[0], c[1], c[2], filterOf(P.SHADE[f[0]] * it.light, it.b.model.tint), size);
        if (stage != null) d.texturedQuad(destroyStage(stage), c[0], c[1], c[2], null, size);
      });
    });
  };
  const destroyStage = stage => `pack://textures/environment/destroy_stage_${stage}.png?filtering=point`;
  // 推进纹理动画
  const animationTicks = () => Date.now() / 50;

  function shadeImage(d, src, o, u, v, a, b, c, clip, filter, size, tile, water, joinEdges) {
    d.texturedQuadMap(src, o, u, v, a, b, c, clip, filter, size, tile, null, null, null, water, joinEdges);
  }

  // 按深度绘制模型面
  function drawQuads(d, m, quads, light, size, stage, tint, ticks, foil) {
    const list = [];
    const grow = 0.5 / Math.max(16, size / P.view.cssPerGui);
    quads.forEach(q => {
      if (!q.twoSided && !facing(m, q.n)) return;
      const g = q.solid && q.eu && q.ev ? grow : 0;
      const at = (p, su, sv) => g
        ? M.apply(m, p[0] + (q.eu[0] * su + q.ev[0] * sv) * g, p[1] + (q.eu[1] * su + q.ev[1] * sv) * g, p[2] + (q.eu[2] * su + q.ev[2] * sv) * g)
        : M.apply(m, ...p);
      const o = at(q.o, -1, -1), u = at(q.u, 1, -1), v = at(q.v, -1, 1);
      // 计算面片中心
      list.push({ q, o, u, v, depth: q.uvs && q.uvs.length === 3 ? (o[2] + u[2] + v[2]) / 3 : (u[2] + v[2]) / 2, i: list.length });
    });
    // 保持同深度面片顺序
    list.sort((a, b) => a.depth - b.depth || a.i - b.i);
    list.forEach(it => {
      const img = P.quadImage(it.q, ticks), l = it.q.look, tex = l.tex, shade = it.q.shade * light;
      if (it.q.passes) {
        it.q.passes.forEach(pass => {
          const filter = pass.filter !== undefined ? pass.filter : filterOf(1, pass.color, pass, pass.offset);
          const args = [pass.tex.url, it.o, it.u, it.v, img.a, img.b, img.c, img.clip, filter, it.q.size || size];
          if (pass.repeat) P.repeatTexture(d, ...args, pass.blend, pass.glint);
          else d.texturedQuadMap(...args, img.tile, pass.blend, null, pass.glint);
        });
        return;
      }
      if (tex.under) shadeImage(d, tex.under.url, it.o, it.u, it.v, img.a, img.b, img.c, img.clip, filterOf(shade, null, null), size, img.tile);
      shadeImage(d, img.src, it.o, it.u, it.v, img.a, img.b, img.c, img.clip, filterOf(shade, l.color || (l.tint ? tint : null), tex), size, img.tile, l.water, it.q.joinEdges);
      if (foil) d.texturedQuadMap(img.src, it.o, it.u, it.v, img.a, img.b, img.c, img.clip, null, size, img.tile, "additive", null,
        { src: "/hbui/ponder/assets/glint_item.png", scale: 8, time: ticks });
      if (stage != null) d.texturedQuad(destroyStage(stage), it.o, it.u, it.v, null, size);
    });
  }

  P.drawModelQuads = drawQuads;

  // 绘制掉落物
  P.entityItems = function (scene, pt) {
    const base = scene.transform.matrix(pt), blockPx = 30 * scene.transform.renderScale(), out = [];
    scene.world.entityList().forEach(e => {
      if (!e.alive) return;
      // 收集实体自绘函数
      if (!(e instanceof P.ItemEntity)) { if (e.render) e.render(base, pt, blockPx).forEach(it => out.push(it)); return; }
      const block = P.isBlockItem(e.item.id), ground = P.itemGroundModel(e.item.id) || { scale: block ? [0.25, 0.25, 0.25] : [0.5, 0.5, 0.5], rotation: [0, 0, 0], translation: [0, block ? 3 : 2, 0] };
      const scale = Math.max(...ground.scale);
      const pose = P.itemEntityPose(e, pt), n = P.renderedItemAmount(e.item.count);
      let m = M.translate(base, P.lerp(pt, e.xo, e.x), P.lerp(pt, e.yo, e.y) + pose.bob + 0.25 * ground.scale[1], P.lerp(pt, e.zo, e.z));
      m = M.rotY(m, pose.spin);
      if (!block) m = M.translate(m, 0, 0, -0.09375 * (n - 1) * 0.5 * scale);
      const random = P.seededRandom(P.itemSeed(e.item.id));
      for (let i = 0; i < n; i++) {
        let t = m;
        if (i > 0) {
          if (block) t = M.translate(t, (random.nextFloat() * 2 - 1) * 0.15, (random.nextFloat() * 2 - 1) * 0.15, (random.nextFloat() * 2 - 1) * 0.15);
          else t = M.translate(t, (random.nextFloat() * 2 - 1) * 0.15 * 0.5, (random.nextFloat() * 2 - 1) * 0.15 * 0.5, 0);
        }
        // 应用模型落地变换
        t = M.translate(t, ...ground.translation.map(v => v / 16));
        t = M.scale(M.rotZ(M.rotY(M.rotX(t, ground.rotation[0]), ground.rotation[1]), ground.rotation[2]), ...ground.scale);
        const centre = M.apply(t, 0, 0, 0);
        const draw = block ? d => drawCube(d, t, e.item, blockPx * scale) : d => drawFlat(d, t, e.item, blockPx * scale);
        out.push({ depth: centre[2], draw });
        if (!block) m = M.translate(m, 0, 0, 0.09375 * scale);
      }
    });
    return out;
  };
  // 绘制立体方块物品
  function drawCube(d, m, id, px) {
    const foil = P.hasFoil(id);
    const size = Math.max(16, Math.round(px * P.view.cssPerGui));
    if (P.drawBlockEntityItem && P.drawBlockEntityItem(d, m, id, size, animationTicks())) return;
    if (typeof id === "object") id = P.block(id.id, id.states, id);
    if (id === "minecraft:banner") id = "minecraft:standing_banner";
    const model = P.blockModel(id);
    const c = M.translate(m, -0.5, -0.5, -0.5);
    if (model.quads) {
      const ticks = animationTicks(), quads = model.moving ? model.quads.concat(model.moving(ticks, [0, 0, 0])) : model.quads;
      drawQuads(d, c, quads, 1, size, null, model.tint, ticks, foil);
      return;
    }
    Object.keys(P.FACES).forEach(f => {
      const face = P.FACES[f];
      if (!facing(c, face.n)) return;
      const q = corners(c, [0, 0, 0], face);
      d.texturedQuad(model.faces[f], q[0], q[1], q[2], filterOf(P.SHADE[f], model.tint), size);
      if (foil) d.texturedQuadMap(model.faces[f], q[0], q[1], q[2], [0, 0], [1, 0], [0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], null, size, null, "additive", null,
        { src: "/hbui/ponder/assets/glint_item.png", scale: 8, time: animationTicks() });
    });
  }
  // 生成物品薄片模型
  const itemModels = new Map();
  function drawFlat(d, m, id, px) {
    const foil = P.hasFoil(id), stack = id;
    if (typeof id === "object") id = id.id;
    const size = Math.max(16, Math.round(px * P.view.cssPerGui));
    const layers = P.vanilla.client && P.vanilla.client.layers[id] || [P.addonItems.get(id) || P.vanilla.items && P.vanilla.items[id]];
    layers.forEach((sprite, layer) => {
      const color = P.itemTint(stack, layer);
      if (!color) return;
      const key = id + "@" + size + ":" + layer;
      if (!itemModels.has(key)) {
        const lo = [-0.5, -0.5, -1 / 32], hi = [0.5, 0.5, 1 / 32];
        const quads = [], look = { tex: sprite && sprite.texture ? P.textureOf(sprite.texture) : { url: P.itemIcon(id, size), w: 16, h: 16, frames: 1, alpha: 1 }, dim: true, solid: false, tint: true };
        P.blockBox(quads, M.id(), lo, hi, "south", [0, 0, 1, 1], look);
        P.blockBox(quads, M.id(), lo, hi, "north", [1, 0, 0, 1], look);
        if (sprite && sprite.edges) sprite.edges.forEach(([edge, row, start, end]) => {
          const w = sprite.w, h = sprite.h;
          if (edge === "up" || edge === "down") {
            const y = 0.5 - (row + (edge === "down" ? 1 : 0)) / h;
            P.blockBox(quads, M.id(), [start / w - 0.5, y, -1 / 32], [end / w - 0.5, y, 1 / 32], edge,
              [start / w, (row + 0.01) / h, end / w, (row + 0.99) / h], look);
          } else {
            const x = (row + (edge === "right" ? 1 : 0)) / w - 0.5;
            P.blockBox(quads, M.id(), [x, 0.5 - end / h, -1 / 32], [x, 0.5 - start / h, 1 / 32], edge === "right" ? "east" : "west",
              [(row + 0.01) / w, start / h, (row + 0.99) / w, end / h], look);
          }
        });
        itemModels.set(key, quads);
      }
      drawQuads(d, m, itemModels.get(key), 1, size, null, color, animationTicks(), foil);
    });
  }

  // 绘制物品或方块模型
  P.drawBlockCube = drawCube;
  P.drawItemSprite = drawFlat;

  // 绘制选中方块轮廓
  P.renderSelection = function (d, scene) {
    const s = scene.selection;
    scene.selection = null;
    if (!s) return;
    const c = [0xef, 0xef, 0xef, 255], width = Math.max(1 / 64 * 30 * scene.transform.renderScale(), 1 / P.view.cssPerGui);
    const block = scene.world.getBlock(...s.p), offset = P.blockOffset(block, s.p);
    const bounds = P.blockBounds(P.blockModel(block));
    if (!bounds) return;
    Object.keys(P.FACES).forEach(f => {
      const face = P.FACES[f];
      if (!facing(s.m, face.n)) return;
      const p = s.p, pt = (a) => M.apply(s.m, ...a.map((v, i) => p[i] + offset[i] + bounds[0][i] + v * (bounds[1][i] - bounds[0][i])));
      const o = face.o, du = [face.u[0] - o[0], face.u[1] - o[1], face.u[2] - o[2]], dv = [face.v[0] - o[0], face.v[1] - o[1], face.v[2] - o[2]];
      const q = [o, [o[0] + du[0], o[1] + du[1], o[2] + du[2]], [o[0] + du[0] + dv[0], o[1] + du[1] + dv[1], o[2] + du[2] + dv[2]], [o[0] + dv[0], o[1] + dv[1], o[2] + dv[2]]].map(pt);
      for (let i = 0; i < 4; i++) d.line(q[i], q[(i + 1) % 4], width, c);
    });
  };

  // 查找最近射线命中
  P.rayTraceSections = function (scene, from, to) {
    let best = null;
    scene.forEachVisible(P.WorldSectionElement, e => {
      e.selectedBlock = null;
      if (e.isEmpty()) return;
      // 逆变换射线端点
      const a = e.reverseTransformVec(from, 1), b = e.reverseTransformVec(to, 1);
      // 跳过液体轮廓
      const hit = traverse(a, b, (x, y, z) => {
        const block = e.section.has(x, y, z) && scene.world.getBlock(x, y, z);
        if (!block) return null;
        const p = [x, y, z].map((v, i) => v + P.blockOffset(block, [x, y, z])[i]);
        return P.clipBlock(P.blockModel(block), a.map((v, i) => v - p[i]), b.map((v, i) => v - p[i]));
      });
      if (!hit) return;
      const dist = Math.hypot(hit.at[0] - a[0], hit.at[1] - a[1], hit.at[2] - a[2]);
      if (!best || dist < best.distance) best = { element: e, pos: hit.pos, block: scene.world.getBlock(hit.pos[0], hit.pos[1], hit.pos[2]), distance: dist };
    });
    return best;
  };
  // 沿射线遍历格子
  function traverse(a, b, solid) {
    const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], cell = a.map(Math.floor);
    const step = dir.map(v => (v > 0 ? 1 : v < 0 ? -1 : 0));
    const tDelta = dir.map(v => (v !== 0 ? Math.abs(1 / v) : Infinity));
    const tMax = dir.map((v, i) => (v > 0 ? (cell[i] + 1 - a[i]) / v : v < 0 ? (a[i] - cell[i]) / -v : Infinity));
    let t = 0, best = null;
    for (let n = 0; n < 512 && t <= 1; n++) {
      const hit = solid(cell[0], cell[1], cell[2]);
      if (hit != null && (!best || hit < best.t)) best = { pos: cell.slice(), at: a.map((v, i) => v + dir[i] * hit), t: hit };
      const i = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
      t = tMax[i];
      if (best && best.t <= t) return best;
      cell[i] += step[i];
      tMax[i] += tDelta[i];
    }
    return best;
  }
})();
