// ParrotElementImpl and MinecartElementImpl with ParrotPose: Ponder's own entities, a parrot
// (createBirb) and a minecart (createCart), built directly from Java's ParrotModel and
// MinecartModel parts over Bedrock's vanilla entity textures (no generic mob engine).
(function () {
  const P = window.Ponder, M = P.Mat;
  P.ponderTicks = 0; // PonderUI.ponderTicks

  const wrapDegrees = d => { d %= 360; if (d >= 180) d -= 180 * 2; if (d < -180) d += 360; return d; };
  const angleLerp = (t, a, b) => a + t * wrapDegrees(b - a);
  P.wrapDegrees = wrapDegrees;
  P.angleLerp = angleLerp;

  // Parrot textures (32x32, exact Java/Bedrock layout). Blue is omitted by Java's random pick.
  const PARROT_SKINS = [
    "pack://textures/entity/parrot/parrot_red_blue.png?filtering=point",
    "pack://textures/entity/parrot/parrot_blue.png?filtering=point",
    "pack://textures/entity/parrot/parrot_green.png?filtering=point",
    "pack://textures/entity/parrot/parrot_yellow_blue.png?filtering=point",
    "pack://textures/entity/parrot/parrot_grey.png?filtering=point",
  ];
  const PARROT_RANDOM_VARIANTS = [0, 2, 3, 4];
  const MINECART_TEX = { url: "pack://textures/entity/minecart.png?filtering=point", w: 64, h: 32, frames: 1, alpha: 1 };

  P.entityPreparation = () => ({ jobs: [], faces: 0 });

  // Lightweight parrot state (no AI; driven by ParrotPose / scene instructions).
  class ParrotState extends P.PonderEntity {
    constructor(world) {
      super(world, 0, 0, 0);
      this.type = "minecraft:parrot";
      this.variant = PARROT_RANDOM_VARIANTS[Math.floor(Math.random() * PARROT_RANDOM_VARIANTS.length)];
      this.xRot = this.xRotO = 0;
      this.yRot = this.yRotO = 180;
      this.xOld = this.yOld = this.zOld = 0;
      this.flap = this.oFlap = 0;
      this.flapSpeed = this.oFlapSpeed = 0;
      this.dancing = false;
      this.sitting = false;
      this.onGround = true;
    }
  }

  class ParrotPose {
    tick() {}
    create(world) { return new ParrotState(world); }
  }
  class DancePose extends ParrotPose {
    create(world) { const e = super.create(world); e.dancing = true; return e; }
    tick(scene, e) { e.dancing = true; e.yRotO = e.yRot; e.yRot -= 2; }
  }
  class FlappyPose extends ParrotPose {
    tick(scene, e) {
      e.dancing = false;
      const length = Math.hypot(e.x - e.xOld, e.y - e.yOld, e.z - e.zOld);
      e.onGround = false;
      const phase = Math.min(length * 15, 8), f = (P.ponderTicks % 100) * phase;
      e.flapSpeed = length === 0 ? 0 : Math.sin(f) + 1;
      e.flap += e.flapSpeed * 0.3;
    }
  }
  const EYE_HEIGHT = 0.54;
  class FaceVecPose extends ParrotPose {
    tick(scene, e, location) {
      e.dancing = false;
      const t = this.getFacedVec(scene);
      const d0 = t[0] - (location[0] + e.x), d1 = t[1] - (location[1] + e.y + EYE_HEIGHT), d2 = t[2] - (location[2] + e.z);
      const d3 = Math.sqrt(d0 * d0 + d2 * d2), deg = 180 / Math.PI;
      const pitch = wrapDegrees(-(Math.atan2(d1, d3) * deg)), yaw = wrapDegrees(-(Math.atan2(d2, d0) * deg) + 90);
      e.xRot = angleLerp(0.4, e.xRot, pitch);
      e.yRot = angleLerp(0.4, e.yRot, yaw);
    }
  }
  class FacePointOfInterestPose extends FaceVecPose { getFacedVec(scene) { return scene.pointOfInterest; } }
  class FaceCursorPose extends FaceVecPose {
    getFacedVec(scene) { const c = P.cursor || [0, 0]; return scene.transform.screenToScene(c[0], c[1], 300, 0); }
  }
  Object.assign(ParrotPose, { DancePose, FlappyPose, FaceVecPose, FacePointOfInterestPose, FaceCursorPose });
  P.ParrotPose = ParrotPose;
  P.makeParrotPose = p => (typeof p === "function" ? (p === ParrotPose || p.prototype instanceof ParrotPose ? new p() : p()) : p);

  // Java ParrotModel (32x32 texture, Y-down model coordinates scaled by 1/16, origin at y = 24 px).
  function buildParrotQuads(e, pt) {
    const tex = { url: PARROT_SKINS[e.variant] || PARROT_SKINS[0], w: 32, h: 32, frames: 1, alpha: 1 };
    const look = { tex, dim: true, solid: true };
    const featherLook = { tex, dim: true, solid: false, twoSided: true };
    const quads = [];
    // Java LivingEntityRenderer: rotY(180), scale(-1, -1, 1), translate(0, -1.501, 0).
    // Combined with rotY(yRot) from ParrotElement, beak (-Z in model) points to +Z when yRot=0.
    const root = M.translate(M.scale(M.rotY(M.id(), 180), -1, -1, 1), 0, -1.501, 0);
    const time = e.tickCount + pt;
    const flapVal = P.lerp(pt, e.oFlap, e.flap), flapSpd = P.lerp(pt, e.oFlapSpeed, e.flapSpeed);
    const wingFlap = (Math.sin(flapVal) + 1) * flapSpd;
    const deg = Math.PI / 180;
    const headPitch = angleLerp(pt, e.xRotO, e.xRot) * deg;

    let bodyX = 0, bodyY = 16.5, bodyZ = -3.0;
    let headX = 0, headY = 15.69, headZ = -2.76, headRoll = 0;
    let tailXRot = 1.015, wingZ = 0.0873 + wingFlap, legY = 22.0, legZ = -1.05, legXRot = 0.6662;
    let bodyXRot = 0.4937;

    if (e.dancing) {
      const f = time * 0.3;
      const dx = Math.cos(time), dy = Math.sin(time);
      bodyX += dx * 0.4; bodyY += dy * 0.4;
      headX += dx * 0.4; headY += dy * 0.4;
      headRoll = Math.sin(f) * 0.4;
      wingZ = 0.0873 + Math.abs(Math.sin(time * 0.4)) * 0.6;
      tailXRot = 1.015 + Math.cos(time * 0.6662) * 0.3;
    } else if (!e.onGround) {
      const bob = Math.sin(time * 0.4) * 0.3;
      bodyY += bob; headY += bob;
      wingZ = 0.0873 + Math.min(1.8, wingFlap);
      tailXRot = 1.015 + Math.cos(time * 0.6662) * 0.3;
    } else if (e.sitting) {
      bodyY += 1.9; headY += 1.9; legY += 1.9;
      tailXRot = 1.5388988;
      legXRot = 1.5708;
    } else {
      tailXRot = 1.015 + Math.cos(time * 0.25) * 0.08;
    }

    const addPart = (px, py, pz, rx, ry, rz, cubes, mat) => {
      const partM = P.modelPart(root, px, py, pz, rx, ry, rz);
      cubes.forEach(c => P.modelCube(quads, partM, c[0], c[1], c[2], c[3], c[4], c[5], c[6], mat || look, c[7]));
    };

    // Body
    addPart(bodyX, bodyY, bodyZ, bodyXRot, 0, 0, [[-1.5, 0, -1.5, 3, 6, 3, [2, 8]]]);
    // Tail
    addPart(bodyX, bodyY + 4.57, bodyZ + 4.2, tailXRot, 0, 0, [[-1.5, -1, -1, 3, 4, 1, [22, 1]]]);
    // Left & Right wings
    addPart(bodyX + 1.5, bodyY + 0.44, bodyZ + 0.24, -0.6981, -Math.PI, -wingZ, [[-0.5, 0, -1.5, 1, 5, 3, [19, 8]]]);
    addPart(bodyX - 1.5, bodyY + 0.44, bodyZ + 0.24, -0.6981, -Math.PI, wingZ, [[-0.5, 0, -1.5, 1, 5, 3, [19, 8]]]);
    // Head + forehead + beak + crest feather
    const headM = P.modelPart(root, headX, headY, headZ, headPitch, 0, headRoll);
    P.modelCube(quads, headM, -1, -1.5, -1, 2, 3, 2, [2, 2], look);
    P.modelCube(quads, headM, -1, -2.5, -3, 2, 1, 4, [10, 0], look);
    P.modelCube(quads, headM, -0.5, -1.5, -1.9, 1, 2, 1, [11, 7], look);
    P.modelCube(quads, headM, -0.5, -1.5, -2.9, 1, 1.7, 1, [16, 7], look);
    const featherM = M.rotX(M.translate(headM, 0, -2.5, 0), -0.2214 * 180 / Math.PI);
    P.modelCube(quads, featherM, 0, -4, -2, 0, 5, 4, null, featherLook, { west: [2, 22, 6, 27] });
    // Legs
    addPart(bodyX + 1.0, legY, legZ, legXRot, 0, 0, [[-0.5, 0, -0.5, 1, 2, 1, [14, 18]]]);
    addPart(bodyX - 1.0, legY, legZ, legXRot, 0, 0, [[-0.5, 0, -0.5, 1, 2, 1, [14, 18]]]);

    return quads;
  }

  function fadeMatrix(e, base, pt) {
    const fade = e.fade.getValue(pt), v = e.fadeVec;
    return { m: v ? M.translate(base, v[0] * (fade - 1), v[1] * (fade - 1), v[2] * (fade - 1)) : base, light: P.lightFromFade(fade) };
  }

  class ParrotElement extends P.AnimatedSceneElement {
    constructor(location, pose) {
      super();
      this.location = location;
      this.initialPose = pose;
      this.pose = P.makeParrotPose(pose);
      this.entity = null;
    }
    reset(scene) {
      super.reset(scene);
      this.setPose(P.makeParrotPose(this.initialPose));
      const e = this.entity;
      if (!e) return;
      e.setPos(0, 0, 0);
      e.xo = e.yo = e.zo = e.xOld = e.yOld = e.zOld = 0;
      e.xRot = e.xRotO = 0;
      e.yRot = e.yRotO = 180;
      e.flap = e.oFlap = e.flapSpeed = e.oFlapSpeed = 0;
    }
    create(world) {
      this.entity = this.pose.create(world);
      this.entity.yRot = this.entity.yRotO = 180;
      this.entity.xOld = this.entity.yOld = this.entity.zOld = 0;
    }
    prepare() { PARROT_SKINS.forEach(P.preloadTexture); }
    tick(scene) {
      super.tick(scene);
      if (!this.entity) this.create(scene.world);
      const e = this.entity;
      e.tickCount++;
      e.oFlapSpeed = e.flapSpeed;
      e.oFlap = e.flap;
      e.onGround = true;
      e.xo = e.x; e.yo = e.y; e.zo = e.z;
      e.yRotO = e.yRot; e.xRotO = e.xRot;
      this.pose.tick(scene, e, this.location);
      e.xOld = e.x; e.yOld = e.y; e.zOld = e.z;
    }
    setPositionOffset(p, immediate) {
      const e = this.entity;
      if (!e) return;
      e.setPos(p[0], p[1], p[2]);
      if (immediate) { e.xo = p[0]; e.yo = p[1]; e.zo = p[2]; }
    }
    setRotation(r, immediate) {
      const e = this.entity;
      if (!e) return;
      e.xRot = r[0]; e.yRot = r[1];
      if (immediate) { e.xRotO = e.xRot; e.yRotO = e.yRot; }
    }
    getPositionOffset() { const e = this.entity; return e ? [e.x, e.y, e.z] : [0, 0, 0]; }
    getRotation() { const e = this.entity; return e ? [e.xRot, e.yRot, 0] : [0, 0, 0]; }
    setPose(pose) { this.pose = pose; }
    renderItems(scene, base, pt, blockPx) {
      if (!this.entity) this.create(scene.world);
      const e = this.entity, f = fadeMatrix(this, base, pt), l = this.location;
      let w = M.translate(M.id(), l[0] + P.lerp(pt, e.xo, e.x), l[1] + P.lerp(pt, e.yo, e.y), l[2] + P.lerp(pt, e.zo, e.z));
      w = M.rotY(w, angleLerp(pt, e.yRotO, e.yRot));
      const full = M.mul(f.m, w), centre = M.apply(full, 0, 0.35, 0);
      const size = Math.max(16, Math.round(blockPx * P.view.cssPerGui * 2));
      const quads = buildParrotQuads(e, pt);
      return [{ depth: centre[2], draw: d => P.drawModelQuads(d, full, quads, f.light, size, null, null, 0) }];
    }
  }

  // ---- MinecartElement (Java MinecartModel: 5 boards, 64x32 texture, plus optional carried block) ----
  const CONTENTS = {
    "minecraft:chest_minecart": ["minecraft:chest", 8], "minecraft:hopper_minecart": ["minecraft:hopper", 1],
    "minecraft:tnt_minecart": ["minecraft:tnt", 8], "minecraft:command_block_minecart": ["minecraft:command_block", 8],
  };

  class MinecartState extends P.PonderEntity {
    constructor(world, type, x, y, z) {
      super(world, x || 0, y || 0, z || 0);
      this.type = type || "minecraft:minecart";
      this.displayBlock = null;
      this.displayOffset = null;
    }
  }
  P.MinecartEntity = MinecartState;

  let minecartQuads = null;
  function getMinecartQuads() {
    if (minecartQuads) return minecartQuads;
    const look = { tex: MINECART_TEX, dim: true, solid: true };
    const quads = [];
    const root = M.scale(M.translate(M.id(), 0, 0.375, 0), -1, -1, 1);
    const q = Math.PI / 2;
    const add = (px, py, pz, rx, ry, rz, x, y, z, w, h, d, uv) => {
      P.modelCube(quads, P.modelPart(root, px, py, pz, rx, ry, rz), x, y, z, w, h, d, uv, look);
    };
    add(0, 4, 0, q, 0, 0, -10, -8, -1, 20, 16, 2, [0, 10]);
    add(-9, 4, 0, 0, 3 * q, 0, -8, -9, -1, 16, 8, 2, [0, 0]);
    add(9, 4, 0, 0, q, 0, -8, -9, -1, 16, 8, 2, [0, 0]);
    add(0, 4, -7, 0, Math.PI, 0, -8, -9, -1, 16, 8, 2, [0, 0]);
    add(0, 4, 7, 0, 0, 0, -8, -9, -1, 16, 8, 2, [0, 0]);
    minecartQuads = quads;
    return quads;
  }

  class MinecartElement extends P.AnimatedSceneElement {
    constructor(location, rotation, factory) {
      super();
      this.initialRotation = rotation;
      this.location = [location[0], location[1] + 1 / 16, location[2]];
      if (typeof factory === "string") {
        const type = factory;
        this.factory = (w, x, y, z) => new MinecartState(w, type, x, y, z);
      } else if (typeof factory === "function") {
        this.factory = factory;
      } else {
        this.factory = (w, x, y, z) => new MinecartState(w, "minecraft:minecart", x, y, z);
      }
      this.rotation = P.angular().startWithValue(rotation);
      this.entity = null;
    }
    reset(scene) {
      super.reset(scene);
      this.entity = null;
      this.rotation.startWithValue(this.initialRotation);
    }
    create(world) { this.entity = this.factory(world, 0, 0, 0); }
    prepare() {
      P.preloadTexture(MINECART_TEX.url);
      const d = { texturedQuad: P.preloadTexture, texturedQuadMap: P.preloadTexture };
      Object.values(CONTENTS).forEach(contents => {
        for (const sign of [1, -1]) P.drawBlockCube(d, M.rotY(M.rotX(M.id(), sign * 35), sign === 1 ? 45 : 225), contents[0], 16);
      });
    }
    tick(scene) {
      super.tick(scene);
      if (!this.entity) this.create(scene.world);
      const e = this.entity;
      e.tickCount++;
      e.onGround = true;
      e.xo = e.x; e.yo = e.y; e.zo = e.z;
    }
    setPositionOffset(p, immediate) {
      const e = this.entity;
      if (!e) return;
      e.setPos(p[0], p[1], p[2]);
      if (immediate) { e.xo = p[0]; e.yo = p[1]; e.zo = p[2]; }
    }
    setRotation(angle, immediate) {
      if (!this.entity) return;
      this.rotation.setValue(angle);
      if (immediate) this.rotation.startWithValue(angle);
    }
    getPositionOffset() { const e = this.entity; return e ? [e.x, e.y, e.z] : [0, 0, 0]; }
    getRotation() { return [0, this.rotation.getValue(), 0]; }
    renderItems(scene, base, pt, blockPx) {
      if (!this.entity) this.create(scene.world);
      const e = this.entity, f = fadeMatrix(this, base, pt), l = this.location;
      let w = M.translate(M.id(), l[0] + P.lerp(pt, e.xo, e.x), l[1] + P.lerp(pt, e.yo, e.y), l[2] + P.lerp(pt, e.zo, e.z));
      w = M.rotY(M.rotY(w, this.rotation.getValue(pt)), 180);
      const full = M.mul(f.m, w), centre = M.apply(full, 0, 0.375, 0);
      const size = Math.max(16, Math.round(blockPx * P.view.cssPerGui * 4));
      const quads = getMinecartQuads();
      const contents = e.displayBlock ? [e.displayBlock, e.displayOffset == null ? 8 : e.displayOffset] : CONTENTS[e.type];
      const out = [{ depth: centre[2], draw: d => P.drawModelQuads(d, full, quads, f.light, size, null, null, 0) }];
      if (contents) {
        let b = M.translate(w, 0, 0.375, 0);
        b = M.rotY(M.translate(M.scale(b, 0.75, 0.75, 0.75), -0.5, (contents[1] - 8) / 16, 0.5), 90);
        const c = M.translate(M.mul(f.m, b), 0.5, 0.5, 0.5), cPos = M.apply(c, 0, 0, 0);
        out.push({ depth: cPos[2] + 0.01, draw: d => P.drawBlockCube(d, c, contents[0], blockPx * 0.75) });
      }
      return out;
    }
  }

  P.ParrotElement = ParrotElement;
  P.MinecartElement = MinecartElement;
})();
