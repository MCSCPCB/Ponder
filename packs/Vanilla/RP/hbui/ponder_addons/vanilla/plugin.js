// Vanilla Ponder 场景包：
// 1. minecraft:spyglass       —— 坐标空间（debug/scene_1.nbt）
// 2. minecraft:chest_minecart —— 使用漏斗卸载矿车
(function () {
  const P = window.Ponder;

  // ---- 场景 1：Coordinate Space（debug/scene_1.nbt） ----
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

  // ---- 场景 2：Unloading Minecarts with Hoppers ----
  const railEW = P.block("minecraft:rail", { rail_direction: 1 });
  const poweredRail = on => P.block("minecraft:golden_rail", { rail_direction: 1, rail_data_bit: !!on });
  const detectorRail = on => P.block("minecraft:detector_rail", { rail_direction: 1, rail_data_bit: !!on });
  const lever = on => P.block("minecraft:lever", { lever_direction: "up_east_west", open_bit: !!on });
  const water = P.block("minecraft:water", { liquid_depth: 0 });

  const unloadingStation = {
    size: { x: 9, y: 5, z: 5 },
    fill(world) {
      // 9x5 棋盘底板，中段开一条小水渠
      for (let x = 0; x < 9; x++) for (let z = 0; z < 5; z++) {
        world.setBlock(x, 0, z, (x + z) % 2 === 0 ? "minecraft:snow" : "minecraft:light_gray_terracotta");
      }
      world.setBlock(4, 0, 1, water);
      world.setBlock(4, 0, 2, water);
      world.setBlock(4, 0, 3, water);
      world.setBlock(4, 0, 4, "minecraft:glass");

      // 铁轨路基（y=1, z=2）：出发台、木桥、卸货漏斗（指向北侧收货箱）
      world.setBlock(0, 1, 2, "minecraft:stone_bricks");
      world.setBlock(1, 1, 2, "minecraft:stone_bricks");
      world.setBlock(2, 1, 2, "minecraft:stone_bricks");
      world.setBlock(3, 1, 2, "minecraft:oak_planks");
      world.setBlock(4, 1, 2, "minecraft:oak_planks");
      world.setBlock(5, 1, 2, "minecraft:oak_planks");
      world.setBlock(6, 1, 2, P.block("minecraft:hopper", { facing_direction: 2 }));
      world.setBlock(7, 1, 2, "minecraft:stone_bricks");
      world.setBlock(8, 1, 2, "minecraft:stone_bricks");

      // 铁轨线（y=2, z=2）与两端挡块
      world.setBlock(0, 2, 2, "minecraft:stone_bricks");
      world.setBlock(1, 2, 2, poweredRail(false));
      world.setBlock(2, 2, 2, railEW);
      world.setBlock(3, 2, 2, railEW);
      world.setBlock(4, 2, 2, railEW);
      world.setBlock(5, 2, 2, detectorRail(false));
      world.setBlock(6, 2, 2, railEW);
      world.setBlock(7, 2, 2, poweredRail(false));
      world.setBlock(8, 2, 2, "minecraft:stone_bricks");

      // 西侧发车控制柱、站牌与指示灯
      world.setBlock(1, 1, 3, "minecraft:polished_andesite");
      world.setBlock(1, 2, 3, lever(false));
      world.setBlock(1, 1, 1, "minecraft:redstone_lamp");
      world.setBlock(0, 1, 1, P.block("minecraft:standing_sign", { ground_sign_direction: 0 }, {
        nbt: { id: "Sign", FrontText: { Text: "TRACK 1" + String.fromCharCode(10) + "UNLOADING" + String.fromCharCode(10) + "STATION", SignTextColor: -16777216, IgnoreLighting: 0 } },
      }));

      // 站台装饰：营火、树叶与旗帜
      world.setBlock(3, 1, 3, P.block("minecraft:campfire", { "minecraft:cardinal_direction": "south" }, {
        nbt: { Item1: { Name: "minecraft:cooked_salmon", Count: 1 } },
      }));
      world.setBlock(2, 1, 1, "minecraft:oak_leaves");
      world.setBlock(3, 1, 1, P.block("minecraft:standing_banner", { ground_sign_direction: 0 }, {
        nbt: { id: "Banner", Base: 14, Patterns: [{ Color: 4, Pattern: "mc" }, { Color: 15, Pattern: "bo" }] },
      }));

      // 东侧卸货站：收货箱、到站指示灯、唱片机与到站铃
      world.setBlock(6, 1, 1, P.block("minecraft:chest", { "minecraft:cardinal_direction": "south" }));
      world.setBlock(5, 1, 1, "minecraft:redstone_lamp");
      world.setBlock(7, 1, 1, "minecraft:jukebox");
      world.setBlock(7, 1, 3, "minecraft:oak_fence");
      world.setBlock(7, 2, 3, P.block("minecraft:bell", { direction: 0, attachment: "standing" }));
      world.setBlock(8, 1, 1, "minecraft:oak_planks");
      world.setBlock(8, 1, 3, "minecraft:oak_planks");
    },
  };

  function minecartUnloadingScene(scene, util) {
    scene.title("minecart_unloading", "Unloading Minecarts with Hoppers");
    scene.configureBasePlate(0, 0, 9);
    scene.scaleSceneView(0.8);
    scene.showBasePlate();
    scene.idle(8);

    // 分层展现轨道与两侧站台设施
    scene.world().showSection(util.select().fromTo(0, 1, 2, 8, 2, 2), "DOWN");
    scene.idle(8);
    scene.world().showSection(util.select().fromTo(0, 1, 1, 3, 2, 1).add(util.select().fromTo(1, 1, 3, 3, 2, 3)), "DOWN");
    scene.idle(8);
    scene.world().showSection(util.select().fromTo(5, 1, 1, 8, 2, 1).add(util.select().fromTo(7, 1, 3, 8, 2, 3)), "DOWN");
    scene.idle(10);

    // 唱片机上的鹦鹉与西侧发车台上的运输矿车
    const birbHome = util.vector().topOf(7, 1, 1);
    const birb = scene.special().createBirb(birbHome, P.ParrotPose.FacePointOfInterestPose);
    const cart = scene.special().createCart(util.vector().topOf(1, 1, 2), 0, "minecraft:chest_minecart");
    scene.special().movePointOfInterest(util.vector().centerOf(1, 2, 2));
    scene.idle(12);

    // 1. 拉下拉杆，给动力铁轨充能发车
    scene.overlay().showText(55)
      .text("Powering a Powered Rail launches stationary Minecarts along the track")
      .pointAt(util.vector().topOf(1, 2, 3))
      .placeNearTarget()
      .attachKeyFrame();
    scene.overlay().showControls(util.vector().topOf(1, 2, 3), "DOWN", 25).rightClick();
    scene.idle(18);

    scene.world().setBlock(util.grid().at(1, 2, 3), lever(true), false);
    scene.world().setBlock(util.grid().at(1, 2, 2), poweredRail(true), false);
    scene.world().setBlock(util.grid().at(1, 1, 1), "minecraft:lit_redstone_lamp", false);
    scene.effects().indicateRedstone(util.grid().at(1, 2, 3));

    scene.special().moveCart(cart, util.vector().of(4, 0, 0), 32);
    scene.idle(10);
    scene.special().movePointOfInterest(util.vector().centerOf(3.5, 2, 2));
    scene.idle(12);
    scene.special().movePointOfInterest(util.vector().centerOf(5.5, 2, 2));
    scene.idle(10);

    // 2. 经过探测铁轨输出信号
    scene.world().setBlock(util.grid().at(5, 2, 2), detectorRail(true), false);
    scene.world().setBlock(util.grid().at(5, 1, 1), "minecraft:lit_redstone_lamp", false);
    scene.world().modifyBlockEntity(util.grid().at(7, 2, 3), P.BellBlockEntity, be => be.onHit("NORTH"));
    scene.overlay().showText(48)
      .text("Passing over a Detector Rail emits a Redstone signal to adjacent blocks...")
      .pointAt(util.vector().centerOf(5, 2, 2))
      .placeNearTarget()
      .attachKeyFrame();
    scene.special().moveCart(cart, util.vector().of(1, 0, 0), 10);
    scene.idle(10);
    scene.world().setBlock(util.grid().at(5, 2, 2), detectorRail(false), false);
    scene.idle(35);

    // 3. 停在漏斗上方，货物提取入箱
    scene.overlay().showOutline(P.Palette.GREEN, "unload", util.select().fromTo(6, 1, 1, 6, 1, 2), 65);
    scene.overlay().showText(65)
      .text("...while stopping over a Hopper extracts its cargo into connected storage")
      .pointAt(util.vector().centerOf(6, 1, 1))
      .placeNearTarget();

    scene.world().modifyBlockEntity(util.grid().at(6, 1, 1), P.ChestBlockEntity, be => be.startOpen());
    scene.special().movePointOfInterest(util.vector().centerOf(6, 1, 1));
    const cargo1 = scene.world().createItemEntity(util.vector().of(6.5, 2.55, 2.5), [0, 0.08, -0.05],
      P.itemStack("minecraft:enchanted_golden_apple", 1));
    scene.idle(12);
    const cargo2 = scene.world().createItemEntity(util.vector().of(6.5, 2.55, 2.5), [0.02, 0.1, -0.06],
      P.itemStack("minecraft:spyglass", 1));
    scene.idle(20);
    scene.world().modifyEntity(cargo1, e => e.discard());
    scene.world().modifyEntity(cargo2, e => e.discard());
    scene.effects().emitParticles(util.vector().of(6.5, 1.9, 1.5),
      scene.effects().simpleParticleEmitter(P.ParticleTypes.HAPPY_VILLAGER, [0, 0.06, 0]), 3, 10);
    scene.idle(16);
    scene.world().modifyBlockEntity(util.grid().at(6, 1, 1), P.ChestBlockEntity, be => be.stopOpen());
    scene.idle(18);

    // 4. 唱片机旁随音乐起舞的鹦鹉
    scene.overlay().showControls(util.vector().topOf(7, 1, 1), "DOWN", 25)
      .rightClick()
      .withItem("minecraft:music_disc_cat");
    scene.idle(10);
    scene.special().changeBirbPose(birb, P.ParrotPose.DancePose);
    scene.effects().emitParticles(util.vector().of(7.5, 2.4, 1.5),
      scene.effects().simpleParticleEmitter(P.ParticleTypes.NOTE, [0.3, 0.05, 0]), 1, 18);
    scene.overlay().showText(55)
      .colored(P.Palette.GREEN)
      .text("Playing a record nearby will certainly keep any supervising Parrots entertained")
      .pointAt(util.vector().of(7.5, 2.4, 1.5))
      .placeNearTarget()
      .attachKeyFrame();
    scene.idle(60);

    // 5. 东侧返程铁轨充能，矿车返航、鹦鹉起飞跟随
    scene.world().setBlock(util.grid().at(7, 2, 2), poweredRail(true), false);
    scene.world().setBlock(util.grid().at(1, 2, 3), lever(false), false);
    scene.world().setBlock(util.grid().at(1, 2, 2), poweredRail(false), false);
    scene.world().setBlock(util.grid().at(1, 1, 1), "minecraft:redstone_lamp", false);
    scene.world().setBlock(util.grid().at(5, 1, 1), "minecraft:redstone_lamp", false);

    scene.special().changeBirbPose(birb, P.ParrotPose.FlappyPose);
    scene.special().rotateParrot(birb, 0, 270, 0, 6);
    scene.special().moveParrot(birb, util.vector().of(-1, 0.85, 1), 16);
    scene.overlay().showText(50)
      .colored(P.Palette.BLUE)
      .text("Powering the return rail sends the Minecart back for another round")
      .pointAt(util.vector().of(4.5, 3.0, 2.5))
      .placeNearTarget();
    scene.idle(16);

    scene.special().moveCart(cart, util.vector().of(-5, 0, 0), 36);
    scene.special().moveParrot(birb, util.vector().of(-5, 0.6, 0), 36);
    scene.idle(40);
    scene.special().hideElement(birb, "UP");
    scene.idle(15);
    scene.markAsFinished();
  }

  P.addPlugin({
    getModId() { return "vanilla"; },
    name: "Minecraft",
    registerTags(helper) {
      helper.registerTag("rail_logistics")
        .title("Rail Logistics")
        .description("Components and blocks used to transport and transfer items along rails")
        .item("minecraft:chest_minecart", true, true)
        .addToIndex()
        .register();
      helper.addToTag("rail_logistics")
        .add("minecraft:chest_minecart")
        .add("minecraft:spyglass");
    },
    registerScenes(helper) {
      helper.addStoryBoard("minecraft:spyglass", "debug/scene_1", coordinateScene).highlightAllTags();
      helper.addStoryBoard("minecraft:chest_minecart", unloadingStation, minecartUnloadingScene).highlightAllTags();
    },
  });
})();
