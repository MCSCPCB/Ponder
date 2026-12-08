// 原版 Java Ponder 的默认思索案例（DebugScenes.java，共 8 个场景，绑定在望远镜 minecraft:spyglass 上）。
// 场景 1（Coordinate Space）100% 与原版 debug/scene_1.nbt 一致；
// 场景 2～8 完整复刻 Java DebugScenes 的节奏、文字、描边、流体、粒子、操作提示、鹦鹉与独立区块动画，
// 原结构里少量仅作占位用的 Create 方块以原版方块替代，以便不依赖任何其他模组直接测试。
(function () {
  const P = window.Ponder;

  function fillChecker(world, sx, sz, blockA, blockB) {
    const a = blockA || "minecraft:snow", b = blockB || "minecraft:white_concrete";
    for (let x = 0; x < sx; x++) for (let z = 0; z < sz; z++) {
      world.setBlock(x, 0, z, (x + z) % 2 === 0 ? a : b);
    }
  }

  // ---- 场景 1：Coordinate Space（debug/scene_1.nbt） ----
  const scene1 = {
    size: { x: 6, y: 5, z: 6 },
    fill(world) {
      fillChecker(world, 6, 6);
      world.setBlock(1, 1, 1, "minecraft:white_stained_glass");
      for (let i = 2; i <= 4; i++) {
        world.setBlock(i, 1, 1, "minecraft:red_stained_glass");
        world.setBlock(1, i, 1, "minecraft:lime_stained_glass");
        world.setBlock(1, 1, i, "minecraft:blue_stained_glass");
      }
    },
  };

  function coordinateScene(scene, util) {
    scene.title("debug_coords", "Coordinate Space");
    scene.showBasePlate();
    scene.idle(10);
    scene.world().showSection(util.select().layersFrom(1), "DOWN");

    const xAxis = util.select().fromTo(2, 1, 1, 4, 1, 1);
    const yAxis = util.select().fromTo(1, 2, 1, 1, 4, 1);
    const zAxis = util.select().fromTo(1, 1, 2, 1, 1, 4);

    scene.idle(10);
    scene.overlay().showOutlineWithText(xAxis, 20)
      .colored(P.Palette.RED)
      .text("Das X axis");
    scene.idle(20);
    scene.overlay().showOutlineWithText(yAxis, 20)
      .colored(P.Palette.GREEN)
      .text("Das Y axis");
    scene.idle(20);
    scene.overlay().showOutlineWithText(zAxis, 20)
      .colored(P.Palette.BLUE)
      .text("Das Z axis");
    scene.idle(10);
    scene.markAsFinished();
  }

  // ---- 场景 2：Changing Blocks（debug/scene_2.nbt） ----
  const scene2 = {
    size: { x: 6, y: 3, z: 6 },
    fill(world) {
      fillChecker(world, 6, 6);
      world.setBlock(3, 1, 1, "minecraft:hay_block");
      for (let x = 1; x <= 2; x++) for (let y = 1; y <= 2; y++) for (let z = 3; z <= 4; z++) {
        world.setBlock(x, y, z, "minecraft:polished_deepslate");
      }
    },
  };

  function blocksScene(scene, util) {
    scene.title("debug_blocks", "Changing Blocks");
    scene.showBasePlate();
    scene.scaleSceneView(0.75);
    scene.idle(10);
    scene.world().showSection(util.select().layersFrom(1), "DOWN");
    scene.idle(10);
    scene.overlay().showText(1000)
      .independent(10)
      .text("Blocks can be modified");
    scene.idle(20);
    scene.world().replaceBlocks(util.select().fromTo(1, 1, 3, 2, 2, 4), "minecraft:white_concrete", true);
    scene.idle(10);
    scene.addKeyframe();
    scene.world().replaceBlocks(util.select().position(3, 1, 1), P.block("minecraft:redstone_wire", { redstone_signal: 15 }), true);
    scene.rotateCameraY(180);

    for (let i = 0; i < 20; i++) {
      scene.world().incrementBlockBreakingProgress(util.grid().at(3, 1, 1));
      scene.idle(10);
    }

    scene.markAsFinished();
  }

  // ---- 场景 3：Showing Fluids（debug/scene_3.nbt） ----
  const scene3 = {
    size: { x: 6, y: 6, z: 6 },
    fill(world) {
      fillChecker(world, 6, 6);
      // 左侧瀑布水流（对应 scene_3.nbt 的水柱与流动水）
      const water = d => P.block("minecraft:water", { liquid_depth: d });
      world.setBlock(1, 5, 4, water(0));
      world.setBlock(1, 4, 4, water(8));
      world.setBlock(1, 4, 5, water(1));
      world.setBlock(1, 3, 5, water(8));
      world.setBlock(1, 2, 5, water(8));
      world.setBlock(1, 1, 5, water(8));
      world.setBlock(1, 1, 4, water(1));
      world.setBlock(1, 1, 3, water(2));
      world.setBlock(1, 1, 2, water(3));
      // 水流旁的玻璃与右侧熔岩流（以原版方块替代 create:fluid_pipe 与 create:honey）
      world.setBlock(1, 2, 4, "minecraft:glass");
      const lava = d => P.block("minecraft:lava", { liquid_depth: d });
      world.setBlock(3, 3, 2, lava(0));
      world.setBlock(3, 3, 1, lava(2));
      world.setBlock(3, 2, 1, lava(8));
      world.setBlock(3, 1, 1, lava(8));
      for (const [x, y, z] of [[3, 1, 2], [3, 2, 2], [3, 1, 3], [3, 1, 4], [3, 2, 4], [3, 3, 4], [3, 1, 5]]) {
        world.setBlock(x, y, z, "minecraft:copper_block");
      }
    },
  };

  function fluidsScene(scene, util) {
    scene.title("debug_fluids", "Showing Fluids");
    scene.showBasePlate();
    scene.idle(10);
    const parrotPos = util.vector().topOf(1, 0, 1);
    scene.special().createBirb(parrotPos, P.ParrotPose.FacePointOfInterestPose);
    scene.world().showSection(util.select().layersFrom(1), "DOWN");
    scene.overlay().showText(1000)
      .text("Fluid rendering test.")
      .pointAt(util.vector().of(1, 2.5, 4.5));
    scene.markAsFinished();

    const outlineSlot = {};
    const vec1 = util.vector().topOf(1, 0, 0);
    const vec2 = util.vector().topOf(0, 0, 1);
    const boundingBox1 = new P.AABB(vec1, vec1).expandTowards(0, 2.5, 0).inflate(0.15, 0, 0.15);
    const boundingBox2 = new P.AABB(vec2, vec2).expandTowards(0, 0.125, 0).inflate(0.45, 0, 0.45);
    const poi1 = boundingBox1.getCenter();
    const poi2 = boundingBox2.getCenter();

    for (let i = 0; i < 10; i++) {
      scene.overlay().chaseBoundingBoxOutline(P.Palette.RED, outlineSlot, i % 2 === 0 ? boundingBox1 : boundingBox2, 15);
      scene.idle(3);
      scene.special().movePointOfInterest(i % 2 === 0 ? poi1 : poi2);
      scene.idle(12);
    }

    scene.idle(12);
    scene.special().movePointOfInterest(util.grid().at(-4, 5, 4));
    scene.overlay().showText(40)
      .colored(P.Palette.RED)
      .text("wut?")
      .pointAt(parrotPos.add(-0.25, 0.25, 0.25));
  }

  // ---- 场景 4：Out of bounds / configureBasePlate（debug/scene_4.nbt） ----
  const scene4 = {
    size: { x: 9, y: 4, z: 6 },
    fill(world) {
      fillChecker(world, 9, 6);
      world.setBlock(0, 0, 1, "minecraft:stripped_oak_log");
      world.setBlock(0, 1, 2, "minecraft:stripped_oak_log");
      world.setBlock(1, 1, 2, "minecraft:oak_planks");
      world.setBlock(2, 1, 2, "minecraft:oak_planks");
      for (const [x, y, z] of [[6, 1, 4], [6, 1, 5], [6, 2, 5], [6, 3, 5], [7, 3, 5], [8, 3, 5], [8, 2, 5], [8, 1, 5], [8, 0, 5]]) {
        world.setBlock(x, y, z, "minecraft:copper_block");
      }
    },
  };

  function offScreenScene(scene, util) {
    scene.title("debug_baseplate", "Out of bounds / configureBasePlate");
    scene.configureBasePlate(1, 0, 6);
    scene.showBasePlate();

    const out1 = util.select().fromTo(7, 0, 0, 8, 0, 5);
    const out2 = util.select().fromTo(0, 0, 0, 0, 0, 5);
    const blocksExceptBasePlate = util.select().layersFrom(1).add(out1).add(out2);

    scene.addKeyframe();
    scene.idle(10);
    scene.world().showSection(blocksExceptBasePlate, "DOWN");
    scene.idle(10);
    scene.addKeyframe();
    scene.idle(20);
    scene.addKeyframe();
    scene.idle(20);
    scene.addKeyframe();

    scene.overlay().showOutlineWithText(out1, 100)
      .colored(P.Palette.BLACK)
      .text("Blocks outside of the base plate do not affect scaling");
    scene.overlay().showOutlineWithText(out2, 100)
      .colored(P.Palette.BLACK)
      .text("configureBasePlate() makes sure of that.");
    scene.markAsFinished();
  }

  // ---- 场景 5：Emitting particles（debug/scene_5.nbt） ----
  const scene5 = {
    size: { x: 5, y: 2, z: 5 },
    fill(world) {
      fillChecker(world, 5, 5);
      world.setBlock(2, 1, 2, "minecraft:copper_block");
    },
  };

  function particleScene(scene, util) {
    scene.title("debug_particles", "Emitting particles");
    scene.showBasePlate();
    scene.idle(10);
    scene.world().showSection(util.select().layersFrom(1), "DOWN");
    scene.idle(10);

    const emitterPos = util.vector().of(2.5, 2.25, 2.5);
    const emitter = scene.effects().simpleParticleEmitter(P.ParticleTypes.LAVA, util.vector().of(0, 0.1, 0));
    const smoke = scene.effects().simpleParticleEmitter(P.ParticleTypes.SMOKE, util.vector().of(0, 0.1, 0));

    scene.overlay().showText(20)
      .text("Incoming...")
      .pointAt(emitterPos);
    scene.idle(30);
    scene.effects().emitParticles(emitterPos, emitter, 1, 60);
    scene.effects().emitParticles(emitterPos, smoke, 10, 2);
    scene.idle(30);
    scene.rotateCameraY(180);
    scene.idle(20);
    scene.markAsFinished();
  }

  // ---- 场景 6：Basic player interaction（debug/scene_6.nbt） ----
  const scene6 = {
    size: { x: 5, y: 5, z: 5 },
    fill(world) {
      fillChecker(world, 5, 5);
      world.setBlock(3, 1, 1, "minecraft:andesite");
      for (let x = 1; x <= 3; x++) world.setBlock(x, 1, 3, "minecraft:oak_log");
      for (let x = 1; x <= 3; x++) for (let y = 2; y <= 3; y++) world.setBlock(x, y, 3, "minecraft:polished_andesite");
      world.setBlock(1, 4, 3, "minecraft:polished_andesite");
    },
  };

  function controlsScene(scene, util) {
    scene.title("debug_controls", "Basic player interaction");
    scene.showBasePlate();
    scene.idle(10);
    scene.world().showSection(util.select().layer(1), "DOWN");
    scene.idle(4);
    scene.world().showSection(util.select().layer(2), "DOWN");
    scene.idle(4);
    scene.world().showSection(util.select().layer(3), "DOWN");
    scene.idle(10);

    const shaftPos = util.grid().at(3, 1, 1);
    const shaftSelection = util.select().position(shaftPos);
    scene.overlay().showControls(util.vector().topOf(shaftPos), "DOWN", 40)
      .rightClick()
      .whileSneaking()
      .withItem("minecraft:salmon");
    scene.idle(20);
    scene.world().replaceBlocks(shaftSelection, "minecraft:birch_standing_sign", true);

    scene.idle(20);
    scene.world().hideSection(shaftSelection, "UP");

    scene.idle(20);
    scene.overlay().showControls(util.vector().of(1, 4.5, 3.5), "LEFT", 20)
      .rightClick()
      .withItem("minecraft:polished_andesite");
    scene.world().showSection(util.select().layer(4), "DOWN");

    scene.idle(40);

    const chassis = util.grid().at(1, 1, 3);
    const chassisSurface = util.vector().blockSurface(chassis, "NORTH");

    const chassisValueBoxHighlight = {};
    const chassisEffectHighlight = {};

    const point = new P.AABB(chassisSurface, chassisSurface);
    const expanded = point.inflate(1 / 4, 1 / 4, 1 / 16);

    const singleBlock = util.select().position(1, 2, 3);
    const twoBlocks = util.select().fromTo(1, 2, 3, 1, 3, 3);
    const threeBlocks = util.select().fromTo(1, 2, 3, 1, 4, 3);

    const singleRow = util.select().fromTo(1, 2, 3, 3, 2, 3);
    const twoRows = util.select().fromTo(1, 2, 3, 3, 3, 3);
    const threeRows = twoRows.copy().add(threeBlocks);

    scene.overlay().chaseBoundingBoxOutline(P.Palette.GREEN, chassisValueBoxHighlight, point, 1);
    scene.idle(1);
    scene.overlay().chaseBoundingBoxOutline(P.Palette.GREEN, chassisValueBoxHighlight, expanded, 120);
    scene.overlay().showControls(chassisSurface, "UP", 40)
      .scroll()
      .withItem("minecraft:salmon");

    const white = P.Palette.WHITE;
    scene.overlay().showOutline(white, chassisEffectHighlight, singleBlock, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, twoBlocks, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, threeBlocks, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, twoBlocks, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, singleBlock, 10);
    scene.idle(10);

    scene.idle(30);
    scene.overlay().showControls(chassisSurface, "UP", 40)
      .whileCTRL()
      .scroll()
      .withItem("minecraft:salmon");

    scene.overlay().showOutline(white, chassisEffectHighlight, singleRow, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, twoRows, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, threeRows, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, twoRows, 10);
    scene.idle(10);
    scene.overlay().showOutline(white, chassisEffectHighlight, singleRow, 10);
    scene.idle(10);

    scene.markAsFinished();
  }

  // ---- 场景 7：Birbs（debug/scene_7.nbt） ----
  const scene7 = {
    size: { x: 5, y: 3, z: 5 },
    fill(world) {
      fillChecker(world, 5, 5);
      world.setBlock(1, 0, 3, "minecraft:andesite");
      world.setBlock(0, 1, 2, "minecraft:copper_block");
      world.setBlock(1, 1, 3, "minecraft:stone_bricks");
      world.setBlock(1, 2, 3, "minecraft:stone_bricks");
      world.setBlock(3, 1, 3, "minecraft:smooth_stone_slab");
    },
  };

  function birbScene(scene, util) {
    scene.title("debug_birbs", "Birbs");
    scene.showBasePlate();
    scene.idle(10);
    scene.world().showSection(util.select().layersFrom(1), "DOWN");
    scene.idle(10);

    const pos = util.grid().at(1, 2, 3);
    scene.special().createBirb(util.vector().blockSurface(pos, "UP"), P.ParrotPose.FaceCursorPose);
    scene.overlay().showText(100)
      .colored(P.Palette.GREEN)
      .text("More birbs = More interesting")
      .pointAt(util.vector().topOf(pos));

    scene.idle(10);
    scene.special().createBirb(util.vector().topOf(0, 1, 2), P.ParrotPose.DancePose);
    scene.idle(10);

    scene.special().createBirb(util.vector().centerOf(3, 1, 3).add(0, 0.25, 0), P.ParrotPose.FacePointOfInterestPose);
    scene.idle(20);

    const poi1 = util.grid().at(4, 1, 0);
    const poi2 = util.grid().at(0, 1, 4);

    scene.world().setBlock(poi1, "minecraft:gold_block", true);
    scene.special().movePointOfInterest(poi1);
    scene.idle(20);

    scene.world().setBlock(poi2, "minecraft:gold_block", true);
    scene.special().movePointOfInterest(poi2);
    scene.overlay().showText(20)
      .text("Point of Interest")
      .pointAt(util.vector().centerOf(poi2));
    scene.idle(20);

    scene.world().destroyBlock(poi1);
    scene.special().movePointOfInterest(poi1);
    scene.idle(20);

    scene.world().destroyBlock(poi2);
    scene.special().movePointOfInterest(poi2);
    scene.idle(10);
    scene.markAsFinished();
  }

  // ---- 场景 8：Sections（debug/scene_8.nbt） ----
  const scene8 = {
    size: { x: 6, y: 2, z: 6 },
    fill(world) {
      fillChecker(world, 6, 6);
      for (const [x, y, z] of [
        [1, 1, 1], [3, 1, 1],
        [1, 1, 2], [2, 1, 2], [3, 1, 2], [4, 1, 2],
        [1, 1, 3], [3, 1, 3],
        [1, 1, 4], [2, 1, 4], [3, 1, 4], [4, 1, 4],
      ]) {
        world.setBlock(x, y, z, "minecraft:copper_block");
      }
    },
  };

  function sectionsScene(scene, util) {
    scene.title("debug_sections", "Sections");
    scene.showBasePlate();
    scene.idle(10);
    scene.rotateCameraY(95);

    const mergePos = util.grid().at(1, 1, 1);
    const independentPos = util.grid().at(3, 1, 1);
    const toMerge = util.select().position(mergePos);
    const independent = util.select().position(independentPos);
    const start = util.select().layersFrom(1).substract(toMerge).substract(independent);

    scene.world().showSection(start, "DOWN");
    scene.idle(20);

    scene.world().showSection(toMerge, "DOWN");
    const link = scene.world().showIndependentSection(independent, "DOWN");

    scene.idle(20);

    scene.overlay().showText(40)
      .colored(P.Palette.GREEN)
      .text("This Section got merged to base.")
      .pointAt(util.vector().topOf(mergePos));
    scene.idle(10);
    scene.overlay().showText(40)
      .colored(P.Palette.RED)
      .text("This Section renders independently.")
      .pointAt(util.vector().topOf(independentPos));

    scene.idle(40);

    scene.world().hideIndependentSection(link, "DOWN");
    scene.world().hideSection(util.select().fromTo(mergePos, util.grid().at(1, 1, 4)), "DOWN");

    scene.idle(20);

    const hiddenReplaceArea = util.select().fromTo(2, 1, 2, 4, 1, 4)
      .substract(util.select().position(4, 1, 3))
      .substract(util.select().position(2, 1, 3));

    scene.world().hideSection(hiddenReplaceArea, "UP");
    scene.idle(20);
    scene.world().setBlocks(hiddenReplaceArea, "minecraft:black_concrete", false);
    scene.world().showSection(hiddenReplaceArea, "DOWN");
    scene.idle(20);
    scene.overlay().showOutlineWithText(hiddenReplaceArea, 30)
      .colored(P.Palette.BLUE)
      .text("Seamless substitution of blocks");

    scene.idle(40);

    const helicopter = scene.world().makeSectionIndependent(hiddenReplaceArea);
    scene.world().rotateSection(helicopter, 50, 5 * 360, 0, 60);
    scene.world().moveSection(helicopter, util.vector().of(0, 4, 5), 50);
    scene.overlay().showText(30)
      .colored(P.Palette.BLUE)
      .text("Up, up and away.")
      .independent(30);

    scene.idle(40);
    scene.world().hideIndependentSection(helicopter, "UP");
    scene.idle(10);
    scene.markAsFinished();
  }

  P.addPlugin({
    getModId() { return "vanilla"; },
    name: "Ponder Default",
    registerTags(helper) {
      helper.registerTag("ponder_debug")
        .title("Ponder Showcase")
        .description("Default Ponder demonstration scenes ported from Java Ponder DebugScenes")
        .item("minecraft:spyglass", true, true)
        .addToIndex()
        .register();
      helper.addToTag("ponder_debug").add("minecraft:spyglass");
    },
    registerScenes(helper) {
      const stories = [
        [scene1, coordinateScene],
        [scene2, blocksScene],
        [scene3, fluidsScene],
        [scene4, offScreenScene],
        [scene5, particleScene],
        [scene6, controlsScene],
        [scene7, birbScene],
        [scene8, sectionsScene],
      ];
      stories.forEach(([schematic, storyboard]) => {
        helper.addStoryBoard("minecraft:spyglass", schematic, storyboard).highlightAllTags();
      });
    },
  });
})();
