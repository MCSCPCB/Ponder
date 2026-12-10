// 注册示例场景
(function () {
  const P = window.Ponder;

  // 演示坐标空间
  function coordinateScene(scene, util) {
    scene.title("debug_coords", "Coordinate Space");
    scene.showBasePlate();
    scene.idle(10);
    scene.world().showSection(util.select().layersFrom(1), "DOWN");

    const xAxis = util.select().fromTo(2, 1, 1, 4, 1, 1);
    const yAxis = util.select().fromTo(1, 2, 1, 1, 4, 1);
    const zAxis = util.select().fromTo(1, 1, 2, 1, 1, 4);

    scene.idle(10);
    scene.overlay().showOutlineWithText(xAxis, 30)
      .colored(P.Palette.RED)
      .text("Das X axis")
      .attachKeyFrame();
    scene.idle(40);
    scene.overlay().showOutlineWithText(yAxis, 30)
      .colored(P.Palette.GREEN)
      .text("Das Y axis")
      .attachKeyFrame();
    scene.idle(40);
    scene.overlay().showOutlineWithText(zAxis, 30)
      .colored(P.Palette.BLUE)
      .text("Das Z axis")
      .attachKeyFrame();
    scene.idle(40);
    scene.markAsFinished();
  }

  // 演示矿车卸货
  const railEW = P.block("minecraft:rail", { rail_direction: 1 });
  const poweredRail = on => P.block("minecraft:golden_rail", { rail_direction: 1, rail_data_bit: !!on });
  const detectorRail = on => P.block("minecraft:detector_rail", { rail_direction: 1, rail_data_bit: !!on });
  const lever = on => P.block("minecraft:lever", { lever_direction: "up_east_west", open_bit: !!on });
  const water = P.block("minecraft:water", { liquid_depth: 0 });

  // 沿固定路径运送货物
  class UnloadedItem extends P.ItemEntity {
    constructor(world, item) {
      super(world, 6.5, 3.25, 2.5, P.itemStack(item, 1));
      this.bobOffs = 0;
    }
    tick() {
      this.xo = this.x; this.yo = this.y; this.zo = this.z;
      this.tickCount++; this.age++;
      const t = Math.min(1, this.age / 32);
      this.setPos(6.5, P.lerp(t, 3.25, 1.6) + Math.sin(t * Math.PI) * 0.45, 2.5 - Math.min(1, t * 2));
      if (t === 1) this.discard();
    }
  }

  const unloadingStation = {
    size: { x: 9, y: 5, z: 5 },
    fill(world) {
      // 生成带水渠的棋盘底板
      for (let x = 0; x < 9; x++) for (let z = 0; z < 5; z++) {
        world.setBlock(x, 0, z, (x + z) % 2 === 0 ? "minecraft:snow" : "minecraft:light_gray_terracotta");
      }
      world.setBlock(4, 0, 1, water);
      world.setBlock(4, 0, 2, water);
      world.setBlock(4, 0, 3, water);
      world.setBlock(4, 0, 4, "minecraft:glass");

      // 铺设轨道路基
      world.setBlock(0, 1, 2, "minecraft:stone_bricks");
      world.setBlock(1, 1, 2, "minecraft:stone_bricks");
      world.setBlock(2, 1, 2, "minecraft:stone_bricks");
      world.setBlock(3, 1, 2, "minecraft:oak_planks");
      world.setBlock(4, 1, 2, "minecraft:oak_planks");
      world.setBlock(5, 1, 2, "minecraft:oak_planks");
      world.setBlock(6, 1, 2, P.block("minecraft:hopper", { facing_direction: 2 }));
      world.setBlock(7, 1, 2, "minecraft:stone_bricks");
      world.setBlock(8, 1, 2, "minecraft:stone_bricks");

      // 铺设铁轨和两端挡块
      world.setBlock(0, 2, 2, "minecraft:stone_bricks");
      world.setBlock(1, 2, 2, poweredRail(false));
      world.setBlock(2, 2, 2, railEW);
      world.setBlock(3, 2, 2, railEW);
      world.setBlock(4, 2, 2, railEW);
      world.setBlock(5, 2, 2, detectorRail(false));
      world.setBlock(6, 2, 2, railEW);
      world.setBlock(7, 2, 2, poweredRail(false));
      world.setBlock(8, 2, 2, "minecraft:stone_bricks");

      // 布置发车设施
      world.setBlock(1, 1, 3, "minecraft:polished_andesite");
      world.setBlock(1, 2, 3, lever(false));
      world.setBlock(1, 1, 1, "minecraft:redstone_lamp");
      world.setBlock(0, 1, 1, P.block("minecraft:standing_sign", { ground_sign_direction: 8 }, {
        nbt: { id: "Sign", FrontText: { Text: "TRACK 1" + String.fromCharCode(10) + "UNLOADING" + String.fromCharCode(10) + "STATION", SignTextColor: -16777216, IgnoreLighting: 0 } },
      }));

      // 放置站台装饰
      world.setBlock(3, 1, 3, P.block("minecraft:campfire", { "minecraft:cardinal_direction": "south" }, {
        nbt: { Item1: { Name: "minecraft:cooked_salmon", Count: 1 } },
      }));
      world.setBlock(2, 1, 1, "minecraft:oak_leaves");
      world.setBlock(3, 1, 1, P.block("minecraft:standing_banner", { ground_sign_direction: 0 }, {
        nbt: { id: "Banner", Base: 14, Patterns: [{ Color: 4, Pattern: "mc" }, { Color: 15, Pattern: "bo" }] },
      }));

      // 布置卸货设施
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
    scene.configureBasePlate(0, 0, 9, 5);
    scene.scaleSceneView(0.8);
    scene.showBasePlate();
    scene.idle(8);

    // 分层显示轨道和站台
    scene.world().showSection(util.select().fromTo(0, 1, 2, 8, 2, 2), "DOWN");
    scene.idle(8);
    scene.world().showSection(util.select().fromTo(0, 1, 1, 3, 2, 1).add(util.select().fromTo(1, 1, 3, 3, 2, 3)), "DOWN");
    scene.idle(8);
    scene.world().showSection(util.select().fromTo(5, 1, 1, 8, 2, 1).add(util.select().fromTo(7, 1, 3, 8, 2, 3)), "DOWN");
    scene.idle(10);

    // 生成鹦鹉和矿车
    const birbHome = util.vector().topOf(7, 1, 1);
    const birb = scene.special().createBirb(birbHome, P.ParrotPose.FacePointOfInterestPose);
    // 预留矿车与挡块间距
    const cartStart = 1 + 10 / 16 + 1 / 32, cartReturn = 8 - 10 / 16 - 1 / 32;
    const cart = scene.special().createCart(util.vector().of(cartStart, 2, 2.5), 0, "minecraft:chest_minecart");
    scene.special().movePointOfInterest(util.vector().centerOf(1, 2, 2));
    scene.idle(12);

    // 激活铁轨发车
    scene.overlay().showOutline(P.Palette.RED, "launch", util.select().position(1, 2, 3), 70);
    scene.overlay().showText(70)
      .text("Powering a Powered Rail launches stationary Minecarts along the track")
      .independent(48)
      .attachKeyFrame();
    scene.overlay().showControls(util.vector().topOf(1, 2, 3), "DOWN", 25).rightClick();
    scene.idle(30);

    scene.world().setBlock(util.grid().at(1, 2, 3), lever(true), false);
    scene.world().setBlock(util.grid().at(1, 2, 2), poweredRail(true), false);
    scene.world().setBlock(util.grid().at(1, 1, 1), "minecraft:lit_redstone_lamp", false);
    scene.effects().indicateRedstone(util.grid().at(1, 2, 3));

    scene.special().moveCart(cart, util.vector().of(4, 0, 0), 50);
    scene.idle(15);
    scene.special().movePointOfInterest(util.vector().centerOf(3.5, 2, 2));
    scene.idle(20);
    scene.special().movePointOfInterest(util.vector().centerOf(5.5, 2, 2));
    scene.idle(15);

    // 触发探测铁轨信号
    scene.world().setBlock(util.grid().at(5, 2, 2), detectorRail(true), false);
    scene.world().setBlock(util.grid().at(5, 1, 1), "minecraft:lit_redstone_lamp", false);
    scene.world().modifyBlockEntity(util.grid().at(7, 2, 3), P.BellBlockEntity, be => be.onHit("NORTH"));
    scene.overlay().showOutline(P.Palette.RED, "detector", util.select().position(5, 2, 2), 65);
    scene.overlay().showText(65)
      .text("Passing over a Detector Rail emits a Redstone signal to adjacent blocks...")
      .independent(48)
      .attachKeyFrame();
    scene.special().moveCart(cart, util.vector().of(6.5 - cartStart - 4, 0, 0), 12);
    scene.idle(12);
    scene.world().setBlock(util.grid().at(5, 2, 2), detectorRail(false), false);
    scene.world().setBlock(util.grid().at(5, 1, 1), "minecraft:redstone_lamp", false);
    scene.idle(63);

    // 停车卸货入箱
    scene.overlay().showOutline(P.Palette.GREEN, "unload", util.select().fromTo(6, 1, 1, 6, 1, 2), 80);
    scene.overlay().showText(80)
      .text("...while stopping over a Hopper extracts its cargo into connected storage")
      .independent(48)
      .attachKeyFrame();

    scene.world().modifyBlockEntity(util.grid().at(6, 1, 1), P.ChestBlockEntity, be => be.startOpen());
    scene.special().movePointOfInterest(util.vector().centerOf(6, 1, 1));
    scene.idle(10);
    scene.world().createEntity(world => new UnloadedItem(world, "minecraft:enchanted_golden_apple"));
    scene.idle(12);
    scene.world().createEntity(world => new UnloadedItem(world, "minecraft:spyglass"));
    scene.idle(32);
    scene.effects().emitParticles(util.vector().of(6.5, 1.9, 1.5),
      scene.effects().simpleParticleEmitter(P.ParticleTypes.HAPPY_VILLAGER, [0, 0.06, 0]), 3, 10);
    scene.idle(16);
    scene.world().modifyBlockEntity(util.grid().at(6, 1, 1), P.ChestBlockEntity, be => be.stopOpen());
    scene.idle(20);

    // 让鹦鹉随音乐起舞
    scene.overlay().showControls(util.vector().topOf(7, 1, 1), "DOWN", 25)
      .rightClick()
      .withItem("minecraft:music_disc_cat");
    scene.idle(10);
    scene.special().changeBirbPose(birb, P.ParrotPose.DancePose);
    scene.effects().emitParticles(util.vector().of(7.5, 2.4, 1.5),
      scene.effects().simpleParticleEmitter(P.ParticleTypes.NOTE, [0.3, 0.05, 0]), 1, 18);
    scene.overlay().showText(70)
      .colored(P.Palette.GREEN)
      .text("Playing a record nearby will certainly keep any supervising Parrots entertained")
      .independent(48)
      .attachKeyFrame();
    scene.idle(80);

    // 让矿车返航并引导鹦鹉跟随
    scene.overlay().showText(70)
      .colored(P.Palette.BLUE)
      .text("Powering the return rail sends the Minecart back for another round")
      .independent(48)
      .attachKeyFrame();
    scene.overlay().showOutline(P.Palette.BLUE, "return", util.select().position(7, 2, 2), 70);
    scene.special().moveCart(cart, util.vector().of(cartReturn - 6.5, 0, 0), 12);
    scene.idle(12);
    scene.world().setBlock(util.grid().at(7, 2, 2), poweredRail(true), false);
    scene.world().setBlock(util.grid().at(1, 2, 3), lever(false), false);
    scene.world().setBlock(util.grid().at(1, 2, 2), poweredRail(false), false);
    scene.world().setBlock(util.grid().at(1, 1, 1), "minecraft:redstone_lamp", false);
    scene.world().setBlock(util.grid().at(5, 1, 1), "minecraft:redstone_lamp", false);

    scene.special().changeBirbPose(birb, P.ParrotPose.FlappyPose);
    scene.special().rotateParrot(birb, 0, 270, 0, 6);
    scene.special().moveParrot(birb, util.vector().of(-1, 0.85, 1), 16);
    scene.idle(16);

    scene.special().moveCart(cart, util.vector().of(cartStart - cartReturn, 0, 0), 45);
    scene.special().moveParrot(birb, util.vector().of(-5, 0.6, 0), 45);
    scene.idle(45);
    scene.world().setBlock(util.grid().at(7, 2, 2), poweredRail(false), false);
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
        .add("minecraft:chest_minecart");
      helper.registerTag("coordinate_space")
        .title("Coordinate Space")
        .description("Directions and positions in three-dimensional space")
        .item("minecraft:spyglass", true, true)
        .addToIndex()
        .register();
      helper.addToTag("coordinate_space").add("minecraft:spyglass");
    },
    registerScenes(helper) {
      helper.addStoryBoard("minecraft:spyglass", "debug/scene_1", coordinateScene).highlightAllTags();
      helper.addStoryBoard("minecraft:chest_minecart", unloadingStation, minecartUnloadingScene).highlightAllTags();
    },
  });
})();
