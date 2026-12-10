# 来源与致谢

本项目已有代码和资源说明中记录的来源集中保存在此处；随资源包分发的独立许可证文件继续保留，代码注释仅说明功能。

## 来源索引

- Ponder / Create / Catnip：界面、场景 API、动画与交互的实现参照，以及标志和控件图片。
- Minecraft Java Edition 与 Bedrock Edition / Mojang Studios：模型、纹理、场景行为和原生界面接口的实现参照。
- 字体直接调用游戏已提供的 Minecraft Seven 和 Noto 系列，项目不分发字体文件；英文尺寸与字宽依据原生字体度量校准。
- EvilSlimeLabs / Scaffold：原版方块形状查找数据。
- PrismarineJS / minecraft-data 与 GeyserMC / mappings：物品数据和 Java 至基岩版方块状态映射。
- RFC 1951 / RFC 1952：DEFLATE 与 gzip 格式参照。
- Amanatides & Woo：逐格射线遍历算法参照。

## 现有资源来源及许可证全文

以下原文保留原有版本、路径、作者与许可信息。

### src/RP/hbui/ponder/assets/NOTICE.txt

```text
widgets.png and logo.png are copied unchanged from Ponder
(https://github.com/Creators-of-Create/Ponder, assets/ponder/textures/gui/).
water_overlay.png is this project's own: one flat colour, as Java Edition's water_overlay is,
which Bedrock Edition does not have.

glint_entity.png and glint_item.png are derived from Minecraft Java Edition 1.21.1's
assets/minecraft/textures/misc/enchanted_glint_entity.png and enchanted_glint_item.png.
Their RGB is squared for additive compositing, matching GL_SRC_COLOR, GL_ONE.
Client archive SHA-1: 30c73b1c5da787909b2f73340419fdf13b9def88.
end_gateway_beam.png is copied unchanged from the same archive's
assets/minecraft/textures/entity/end_gateway_beam.png. Rebuild these assets with
node tools/adapter/generate-assets.js.
items/*.png are the same client's item layers without an identical Bedrock image.
Layers also present in Bedrock use pack:// references, and empty layers are omitted.
Particle sprites with identical Bedrock pixels use the native sheets directly.
particles/*.png contains only the remaining Java sprites, including bubble pops,
critical hits, damage indicators and nautilus particles.
Rebuild the remaining item layers and client data with
node tools/adapter/generate-client-data.js (Java 21 or newer).
These Minecraft textures belong to Mojang Studios; the MIT notices below do not
apply to them.

The Bedrock item stack limits and data-driven item components in vanilla_blocks.json
are derived from PrismarineJS/minecraft-data, data/bedrock/1.26.51/items.json,
commit bd8b5c6048e5af9694374b83f25f5b4aade619cc. Its README declares the MIT licence.
The pinned source and upstream notice are in tools/data/bedrock-1.26.51/.

MIT License

Copyright (c) 2022 The Create Team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

../level/structure/java_blocks.json maps Java Edition 1.21.1 block states to Bedrock Edition
block states at runtime for direct .nbt structure loading. It is derived from
PrismarineJS/minecraft-data (MIT) and GeyserMC/mappings (MIT):

The MIT License

Copyright (c) 2019-2020 GeyserMC. http://geysermc.org

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### src/RP/hbui/ponder/blocks/vanilla_shapes_LICENSE.txt

```text
The block shapes in vanilla_blocks.json ("shapes") are converted from the lookup tables of
Scaffold, https://github.com/EvilSlimeLabs/Scaffold (scaffold/lookups/), under its licence:

MIT License

Copyright (c) 2021 camerin
Copyright (c) 2026 Matt Kwiecien (EvilSlimeLabs)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 从代码注释迁移的来源与实现参照

以下原文按原文件和迁移前行号保留，包含与功能说明混写的实现参照。

### src/BP/scripts/index.js

原位置：第 52 行。

```text
// Java's /ponder: indexes, or a ResourceLocation and optional target players.
```


### src/RP/hbui/gameplay.html

原位置：第 2 行。

```text
<!-- The line above is vanilla 1.26.51's gameplay.html (its bundle names change every version). Ponder below. -->
```


### src/RP/hbui/ponder/blocks/block_entity_models.js

原位置：第 1 行。

```text
// Beds and banners, which the game draws with a block entity renderer (BedRenderer,
// BannerRenderer, 1.21.1): their model parts in Java's frame and pose, on Bedrock's own entity
// textures (vanilla_blocks.json's blockEntities). A bed's colour and a banner's base, patterns and
// ominous look come from the block's block entity data (P.blockNbt), as Bedrock saves it; a block
// without any looks like a new one (BLANK).
```

原位置：第 20 行。

```text
// DyeColor.getTextureDiffuseColor, white to black.
```

原位置：第 25 行。

```text
// ModelPart.Cube: the box at (x, y, z) of size (w, h, d) pixels, under matrix m. Its faces'
  // texture rectangles [u0, v0, u1, v1] are `rects`, else a box's laid out from `uv` (texOffs);
  // a face `rects` leaves out is not drawn. Corners and texture corners as Polygon has them.
```

原位置：第 48 行。

```text
// ModelPart.translateAndRotate with a part's pose (pixels, radians), then the pixels its cubes
  // measure in.
```

原位置：第 59 行。

```text
// BedRenderer.renderPiece: the block's piece (head or foot) turned to the bed's facing, Bedrock's
  // `direction` (0 south, 1 west, 2 north, 3 east, Direction.toYRot over 90). Java's head and
  // foot layers are each a 16 by 16 by 6 box and two legs; Bedrock's texture lays the mattress out
  // as one box from head to foot (geometry.bed: texOffs 0, 0 at 16 by 32 by 6), so each piece
  // reads its half, and the faces where the two halves meet, which that box has none for, are left
  // out. Bedrock's legs are at 0, 38 and 12, 38 (head) and 0, 44 and 12, 44 (foot).
```

原位置：第 85 行。

```text
// BannerRenderer.render: a standing banner turned by its ground_sign_direction (ROTATION, 22.5
  // degrees a step), a wall banner against the wall behind its facing_direction, its pole hidden;
  // pole and bar in banner_base, the flag in banner_base tinted the base colour and then each
  // pattern (at most 16) in its colour. Bedrock numbers colours the other way (0 black, 15 white)
  // and draws an ominous banner (Type 1) all in banner_illager. The flag sways with the game time
  // (`moving`).
```


### src/RP/hbui/ponder/blocks/block_models.js

原位置：第 118 行。

```text
// The piece of the image a look reads, as fractions [x0, y0, x1, y1]: the frame an animation
  // is on; else a `window`'s 16 by 16 pixels (from the top left when the image has no room for
  // it, as Scaffold reads it); else, with `crop`, the top left 16 by 16; else all of it.
```

原位置：第 189 行。

```text
// A face as the game's code makes them (LiquidBlockRenderer, ModelPart.Polygon): `pts` (3 or 4,
  // block space, under matrix m) wound so that (p1 - p0) x (pLast - p0) points out of it, with the
  // tile fractions `uvs` at them. Shaded by the side it faces most.
```


### src/RP/hbui/ponder/blocks/blocks.js

原位置：第 64 行。

```text
// RedStoneWireBlock.getColorForPower
```

原位置：第 73 行。

```text
// Vanilla's look, from hbui/ponder/blocks/vanilla_blocks.json, which tools/adapter writes from
  // the game's blocks.json, terrain_texture.json and textures, and Scaffold's shapes: textures
  // { path: { file, w, h, frames, tick, seq, tint, alpha, under } } (P.textureOf), cubes { block:
  // path or { face: path } }, liquids { block: { still, flow } } (liquid_models.js), blockEntities
  // { bed: [path by colour], banner: { base, illager, patterns: { code: path } } }
  // (block_entity_models.js) and shapes (vanilla_models.js). (pack://blocks.json gives only the
  // topmost pack's file, which another pack can hide.) A pack not run through tools/adapter has
  // none of it.
```

原位置：第 210 行。

```text
// BlockBehaviour.OffsetType uses Mth.getSeed(x, 0, z), so stacked plants share an offset.
  // Four 16-bit limbs preserve Java's long overflow without rounding through a JS double.
```

原位置：第 243 行。

```text
// Whether an item is drawn as its block (Java: a block/* parent model) rather than a flat
  // icon (item/generated). Bedrock names block items tile.*; the non-cube ones stay flat.
```

原位置：第 258 行。

```text
// The item a block is picked as (getCloneItemFromBlockstate).
```

原位置：第 284 行。

```text
// toggleRedstonePower in Bedrock terms. Java's POWER is redstone_signal (0 <-> 15). POWERED
  // and LIT are bit states, or the id itself where Bedrock keeps them in it. A lever's open_bit
  // is its POWERED; a door's open_bit is OPEN, which Java leaves alone.
```

原位置：第 324 行。

```text
// Direction.getShade, as the block renderer shades faces.
```


### src/RP/hbui/ponder/blocks/liquid_models.js

原位置：第 1 行。

```text
// Water and lava. Their block models name only a particle texture (Java's water.json, lava.json);
// the game draws them in code, and this is LiquidBlockRenderer.tesselate: the top's corners at
// the liquid's height averaged with its neighbours', in the still texture or the flowing one
// turned along the flow; the sides up to those corners in the flowing texture; the bottom; each
// face left out against the same liquid or a block that covers it. The neighbours are the
// section's (PonderLevel masks the world to it), outside it air; the water a waterlogged block
// holds (P.liquidOf) counts as water there, and is drawn in its cell the same way. The scene is
// viewed from outside: water shows its outward faces, so its reverse faces do not add moving
// ripples behind the visible surface. Bedrock's liquid_depth is Java's LEVEL: 0 a source, 1 to
// 7 flowing, 8 and up falling.
```

原位置：第 23 行。

```text
// A liquid's model has no quads of its own (liquidQuads makes them with its neighbours) and does
  // not fill its cell, so the faces round it show. `faces` are for its particles. Water's sides
  // against glass and leaves show water_overlay, which Bedrock does not have: Ponder's own (Java's
  // is one flat colour), tinted as the water.
```

原位置：第 43 行。

```text
// FlowingFluid.getOwnHeight: amount / 9, the amount 8 for a source or a falling liquid.
```

原位置：第 113 行。

```text
// FlowingFluid.isSolidFace for a side: a sturdy block that is not ice.
```

原位置：第 115 行。

```text
// FlowingFluid.getFlow: towards lower liquid beside it, or down past an edge where the liquid
  // goes on below; a falling liquid against a wall flows down.
```

原位置：第 148 行。

```text
// HalfTransparentBlock (glass, ice, slime, honey) and LeavesBlock, which water shows its overlay
  // against.
```

原位置：第 152 行。

```text
// Java's noOcclusion / noCollission blocks do not hide their own water. Scaffold can give
  // their cutout textures a closed box (rails and trapdoors), which is not a solid boundary.
```


### src/RP/hbui/ponder/blocks/vanilla_models.js

原位置：第 1 行。

```text
// Vanilla's blocks that are not a plain cube: levers, buttons, pistons, repeaters, stairs,
// fences... Their shapes are Scaffold's (github.com/EvilSlimeLabs/Scaffold), which tools/adapter
// puts into vanilla_blocks.json ("shapes", with Scaffold's licence beside it). A shape family has
// forms, each a few cubes in a .geo.json's frame (blocks from the cell's low corner, x mirrored,
// the block at rest facing north), and rules: which form a block's states pick, which state turns
// it (Minecraft's angles, shapes.rotations) and which entry of a texture list its faces read. A
// face reads what the block declares for it in blocks.json, unless it names a slot (what the
// block declares for another face) or a file.
```

原位置：第 14 行。

```text
// A state's value as Scaffold matches it: true and false as 1 and 0.
```

原位置：第 106 行。

```text
// Minecraft's angles about the form's centre, as the bone Scaffold writes would turn.
```

原位置：第 136 行。

```text
// Redstone dust's joins. Bedrock keeps none before 26.60 (redstone_<side> after), so they are
  // worked out from the blocks round it, as the game does when it draws and with Scaffold's
  // rules (shapes.dust): each side "none", "side" or "up", handed to the dust's family as the
  // states scaffold:dust_<side>.
```


### src/RP/hbui/ponder/bridge/bridge.js

原位置：第 1 行。

```text
// Talks to the server's data-driven form the way the vanilla bundle does (read from its
// 1.26.51 build): queries go over window.engine ("query:subscribe/<name>" -> "query:updated/<id>"),
// button presses through window.__commands__. The form the behavior pack opens carries the
// marker "ponder:<item id>#<stamp>;"; while it is up, Ponder covers it and vanilla's #root is
// hidden. The stamp is new for every form, so one opened right after another for the same item
// still reads as a new form.
```

原位置：第 18 行。

```text
// Vanilla 1.26.5x/6x subscription ids are uint32 numbers. Ours count down from the top.
```

原位置：第 40 行。

```text
// The display query's base + modifier is vanilla's GuiScaleProvider scale.
```

原位置：第 82 行。

```text
// Passed on as it came, the way vanilla does: the definition query checks its type.
```


### src/RP/hbui/ponder/content/base_plugin.js

原位置：第 1 行。

```text
// The built-in plugin, Java's BasePonderPlugin: Ponder's shared text.
```


### src/RP/hbui/ponder/entities/entity_elements.js

原位置：第 1 行。

```text
// ParrotElementImpl and MinecartElementImpl with ParrotPose: Ponder's own entities, a parrot
// (createBirb) and a minecart (createCart), built directly from Java's ParrotModel and
// MinecartModel parts over Bedrock's vanilla entity textures (no generic mob engine).
```

原位置：第 6 行。

```text
// PonderUI.ponderTicks
```

原位置：第 13 行。

```text
// Parrot textures (32x32, exact Java/Bedrock layout). Blue is omitted by Java's random pick.
```

原位置：第 24 行。

```text
// Lightweight parrot state (no AI; driven by ParrotPose / scene instructions).
```

原位置：第 79 行。

```text
// Java ParrotModel (32x32 texture, Y-down model coordinates scaled by 1/16, origin at y = 24 px).
```

原位置：第 85 行。

```text
// Java LivingEntityRenderer: rotY(180), scale(-1, -1, 1), translate(0, -1.501, 0).
    // Combined with rotY(yRot) from ParrotElement, beak (-Z in model) points to +Z when yRot=0.
```

原位置：第 217 行。

```text
// ---- MinecartElement (Java MinecartModel: 5 boards, 64x32 texture, plus optional carried block) ----
```


### src/RP/hbui/ponder/foundation/element/elements.js

原位置：第 1 行。

```text
// Scene elements (foundation/element) and PonderUI's base plate effects.
```

原位置：第 24 行。

```text
// WorldSectionElementImpl: the shown part of the world. `version` changes when it must be redrawn.
```

原位置：第 49 行。

```text
// WorldSectionElementImpl.reverseTransformVec uses X, Z, Y in this order.
```

原位置：第 69 行。

```text
// transformMS: offset, then rotation X, Y, Z about the centre, undone about the anchor.
```

原位置：第 87 行。

```text
// TextWindowElement: a box beside the scene, at `y` of a 0..200 window or pointing at `vec`.
```

原位置：第 166 行。

```text
// PonderUI.renderScene's "kool shadow fx" and finishing flash: on each of the 4 base plate
  // edges a curtain fading down (shadow) and, while flashing, a green glow rising.
```


### src/RP/hbui/ponder/foundation/outliner.js

原位置：第 1 行。

```text
// Outliner (catnip/outliner): outlines shown per tick by slot. An outline stays for as many
// ticks as it was last shown for, then fades over FADE_TICKS; refreshing a slot resets that.
// Edges are drawn as the cuboid lines of bufferCuboidLine (width 1/16 of a block by default).
```

原位置：第 8 行。

```text
// BlockClusterOutline.Cluster.include: the faces and edges that touch an odd number of blocks.
```

原位置：第 35 行。

```text
// AABBOutline of a box given as [min, max] in scene space.
```

原位置：第 40 行。

```text
// ChasingAABBOutline: moves halfway to its target box every tick.
```

原位置：第 85 行。

```text
// renderOutlines, in the scene's GUI space (the camera is at the origin there).
```

原位置：第 101 行。

```text
// BlockPos and Vec3 implement Java value equality; opaque scene slots retain their identity.
```

原位置：第 111 行。

```text
// bufferCuboidLine of a unit edge along `axis` starting at `p`.
```

原位置：第 135 行。

```text
// OutlinerElement: refreshes its outline every tick while it is shown and not fading out.
```

原位置：第 151 行。

```text
// OutlineSelectionInstruction
```

原位置：第 161 行。

```text
// TextInstruction with a selection: the text window plus an outline in its colour.
```

原位置：第 171 行。

```text
// ChaseAABBInstruction
```

原位置：第 181 行。

```text
// LineInstruction
```

原位置：第 191 行。

```text
// HighlightValueBoxInstruction: a white box chasing out of the point `vec` to `expands` around it.
```


### src/RP/hbui/ponder/foundation/ponder_scene.js

原位置：第 1 行。

```text
// PonderScene and the instructions of its schedule (foundation/instruction).
```

原位置：第 212 行。

```text
// ShowInputInstruction: the input window fades in and out like a text window.
```

原位置：第 216 行。

```text
// Direction.getNormal scaled by .5, for elements sliding in or out of the scene.
```

原位置：第 328 行。

```text
// AnimateWorldSectionInstruction
```

原位置：第 334 行。

```text
// EmitParticlesInstruction: `runsPerTick` particles per tick, with the fraction as a chance of one more.
```


### src/RP/hbui/ponder/foundation/ponder_world_particles.js

原位置：第 1 行。

```text
// PonderWorldParticles and scene particle factories. Particles move in scene space and face
// the screen; vanilla motion and sprite selection follow the Java Ponder client.
```

原位置：第 7 行。

```text
// Particle: a 0.2 block box standing on (x, y, z).
```

原位置：第 23 行。

```text
// SingleQuadParticle
```

原位置：第 42 行。

```text
// Entity.collideBoundingBox: Y first, then the smaller of X and Z last.
```

原位置：第 82 行。

```text
// DustParticleBase: sprites generic_7..generic_0 (row 0 of particles.png, 8 px each) by age.
```

原位置：第 99 行。

```text
// TerrainParticle: a random 4x4 pixel piece of the block's texture, falling.
```

原位置：第 124 行。

```text
// SmokeParticle uses the generic fading sprite set.
```

原位置：第 400 行。

```text
// EvictingQueue.create(16384)
```


### src/RP/hbui/ponder/foundation/registration.js

原位置：第 1 行。

```text
// Plugin registration, after Java's PonderIndex and the helpers in
// api/registration (PonderPlugin, PonderSceneRegistrationHelper, PonderTagRegistrationHelper,
// MultiSceneBuilder, MultiTagBuilder, StoryBoardEntry, TagBuilder, SharedTextRegistrationHelper,
// IndexExclusionHelper). A plugin is { getModId(), name, registerScenes(helper), registerTags(helper),
// registerSharedText(helper), onPonderLevelRestore(level), indexExclusions(helper) }; everything
// is optional except getModId. `name` is the mod name the tag index shows (Java asks the mod loader;
// Bedrock has none), getModId() otherwise. Plugins are sorted "create" first, then by id, as Java does.
```

原位置：第 56 行。

```text
// item(item) uses it as both icon and main item, as Java's single-argument overload does.
```

原位置：第 62 行。

```text
// PonderTagRegistry.registerTag plus PonderLocalization.registerTag. Lang keys are
    // <namespace>.ponder.tag.<path>[.description], with the builder's strings as English defaults.
```

原位置：第 80 行。

```text
// StoryBoardEntry. The scene id is the schematic's path, as PonderSceneBuilder.title sets it.
```

原位置：第 137 行。

```text
// Tags and components are linked through PonderTagRegistry's componentTagMap; a tag id is
  // "namespace:path" (a bare path takes the plugin's namespace), a component an item id.
```

原位置：第 173 行。

```text
// PonderIndex.registerAll + gatherSharedText. Called once, after every plugin has been added.
  // Rebuild the registries when another pack's plugins arrive.
```

原位置：第 193 行。

```text
// PonderLocalization.getShared: <namespace>.ponder.shared.<path>.
```

原位置：第 199 行。

```text
// SceneRegistryAccess: index exclusions affect listing only, never whether a scene opens.
```

原位置：第 208 行。

```text
// TagRegistryAccess.getListedTags, grouped by the plugin that added them (PonderTagIndexScreen).
```

原位置：第 226 行。

```text
// PonderSceneRegistry.compile plus PonderUI.orderScenes. Scene order is registration order, except
  // where an entry's orderBefore/orderAfter says otherwise; a cycle throws, as Java's sort does.
```

原位置：第 259 行。

```text
// Graph nodes are inserted in reverse; a cycle leaves the scenes unordered, as Java does.
```

原位置：第 275 行。

```text
// Every scene owns its selection bounds; vectors and positions keep Java's chainable API.
```

原位置：第 320 行。

```text
// PonderLocalization.getSpecific: <namespace>.ponder.<scene>.header, text_1, text_2...
```

原位置：第 435 行。

```text
// BlockEntityDataInstruction passes Java-shaped NBT and only rebuilds block geometry when
    // explicitly requested. Block entity renderers read their live objects each frame.
```

原位置：第 500 行。

```text
// MovePoiInstruction; a block position means its centre.
```

原位置：第 503 行。

```text
// A parrot at `location` in a ParrotPose (P.ParrotPose.FacePointOfInterestPose, ...),
    // fading in from above.
```

原位置：第 537 行。

```text
// TextElementBuilder
```

原位置：第 549 行。

```text
// Value box highlights. `side` is a Direction name ("UP", "NORTH", ...).
```


### src/RP/hbui/ponder/level/ponder_block_entity.js

原位置：第 1 行。

```text
// Client block entities owned by PonderLevel. Structures store Bedrock NBT; scene callbacks
// use typed objects and CompoundTag, as BlockEntityDataInstruction does on Java.
```

原位置：第 162 行。

```text
// PonderLevel has no nearby player: the book stays shut and slowly turns.
```

原位置：第 230 行。

```text
// SchematicLevel has no nearby players, so BaseSpawner remains inactive.
```


### src/RP/hbui/ponder/level/ponder_entity.js

原位置：第 34 行。

```text
// Block.updateEntityAfterFallOn
```

原位置：第 54 行。

```text
// getDefaultGravity
```

原位置：第 58 行。

```text
// getFriction of a full cube
```

原位置：第 67 行。

```text
// ItemEntityRenderer.render: bob, then spin about Y. The item itself is drawn by the caller.
```

原位置：第 70 行。

```text
// getSpin, in degrees
```

原位置：第 128 行。

```text
// getSeedForItemStack seeds the copies' offsets with Item.getId, a Java registry number
  // Bedrock has no counterpart for; a hash of the id keeps them fixed per item the same way.
```

原位置：第 135 行。

```text
// getRenderedAmount: how many copies a stack draws.
```

原位置：第 138 行。

```text
// EntityElement: tracks an entity and is valid while it is alive.
```


### src/RP/hbui/ponder/level/ponder_level.js

原位置：第 81 行。

```text
// Selection: a set of block positions.
```

原位置：第 105 行。

```text
// Compound.getCenter: the mean of the blocks' corners, plus half a block.
```

原位置：第 116 行。

```text
// PonderLevel: blocks by position ("minecraft:stone" or { id, states }), restorable.
```

原位置：第 123 行。

```text
// blockBreakingProgressions: position key -> destroy stage 0..8
```

原位置：第 151 行。

```text
// PonderLevel.restoreBlocks: only positions the schematic held go back.
```

原位置：第 160 行。

```text
// PonderLevel.restore: every plugin's onPonderLevelRestore runs after the world is rebuilt.
```

原位置：第 163 行。

```text
// PonderLevel.tick: particles, then every entity; one below y -0.5 is discarded.
```

原位置：第 197 行。

```text
// BoundingBox spans of the schematic.
```

原位置：第 203 行。

```text
// 4x4 matrices, row-major, for PoseStack-style transforms (each step right-multiplies).
```

原位置：第 214 行。

```text
// Axis.XP / YP / ZP .rotationDegrees: right-handed rotation about +X / +Y / +Z.
```

原位置：第 234 行。

```text
// LerpedFloat.angular().disableSmartAngleChasing()
```

原位置：第 244 行。

```text
// SceneTransform.apply as a matrix: scene space to GUI space (x, y in pixels, z depth).
```

原位置：第 253 行。

```text
// UIRenderHelper.flipForGuiRender
```


### src/RP/hbui/ponder/level/structure/nbt.js

原位置：第 1 行。

```text
// Named Binary Tag reader: Bedrock structures use little-endian; Java structures use
// big-endian and are usually gzip-compressed. Pure-JS RFC 1951/1952 inflate keeps .nbt
// loading zero-dependency inside Ore UI / Gameface.
```

原位置：第 7 行。

```text
// ---- RFC 1951 / 1952 gunzip ----
```

原位置：第 166 行。

```text
// Gameface does not provide every browser API. Decode NBT strings without TextDecoder;
    // Java's modified UTF-8 also permits encoded NUL and UTF-16 surrogate code units.
```


### src/RP/hbui/ponder/level/structure/structure_template.js

原位置：第 1 行。

```text
// StructureTemplate: the schematic a scene is built on, loaded like PonderScene's
// loadSchematic from hbui/ponder_addons/<modId>/structures/<path>.mcstructure or <path>.nbt.
// Both Bedrock .mcstructure (little-endian NBT) and Java .nbt (gzipped big-endian NBT) are
// supported directly at runtime; Java block states are mapped via java_blocks.json on demand.
```

原位置：第 113 行。

```text
// Java .nbt StructureTemplate tag -> { size, blocks }.
```

原位置：第 167 行。

```text
// Bare path (no extension): try Bedrock .mcstructure first, fall back to Java .nbt.
```

原位置：第 197 行。

```text
// StructureTemplate.placeInWorld
```


### src/RP/hbui/ponder/lib/client.js

原位置：第 1 行。

```text
// CClient preferences and Ponder's fixed keyboard shortcuts.
```


### src/RP/hbui/ponder/lib/core.js

原位置：第 1 行。

```text
// Ponder for Ore UI: a port of Create's Ponder screen (net.createmod.ponder) to the in-game
// HTML layer. Everything works in Java GUI pixels; `P.view` maps them to CSS pixels.
// Syntax stays at ES2017 (no ?. ?? or class fields): the vanilla bundle is transpiled below that.
```

原位置：第 8 行。

```text
// Java's automatic GUI scale (Window.calculateScale): the largest whole scale that keeps
  // the scaled screen at least 320x240 GUI pixels.
```

原位置：第 26 行。

```text
// Mth
```

原位置：第 31 行。

```text
// Java int casts truncate towards zero.
```

原位置：第 34 行。

```text
// catnip LerpedFloat with its chasers.
```

原位置：第 71 行。

```text
// Colours are [r, g, b, a] with 0..255 channels, like catnip Color.
  // `hasAlpha` false forces an opaque colour, as `new Color(rgb)` does in Java.
```

原位置：第 81 行。

```text
// Color.asVectorF: an rgb int as 0..1 channels.
```

原位置：第 91 行。

```text
// PonderUI.COLOR_IDLE
```

原位置：第 96 行。

```text
// PonderUI.COLOR_HOVER
```

原位置：第 99 行。

```text
// new Color(0x30_aa9999) without hasAlpha is opaque in Java.
```

原位置：第 104 行。

```text
// PonderPalette
```

原位置：第 115 行。

```text
// AnimationTickHolder: client ticks, counted while Ponder is open.
```

原位置：第 118 行。

```text
// Plays a sound the way vanilla's Ore UI does: soundCommandGroup.play(name, volume, pitch).
```


### src/RP/hbui/ponder/lib/draw.js

原位置：第 1 行。

```text
// Immediate-mode drawing onto pooled DOM nodes, so the screens can keep Java's render code
// shape: each frame re-issues its draw calls in order, a node is reused per call position and
// only touched when its style changed. Coordinates are GUI pixels; overlapping draws keep
// their order. Texture faces share a filter layer when compositing them together is equivalent.
```

原位置：第 48 行。

```text
// Java's 8 px font. Minecraft Seven v4 has the Java advances at 8 px (A = 6, i = 2, space = 4).
```

原位置：第 53 行。

```text
// Font.width: each character's advance, from its own span at 10x so sub-pixel advances add up
  // exactly. Gameface lays out once per frame and getBoundingClientRect returns that layout, so
  // a span's text never changes and it is read once laid out; until then Java's advances stand in.
```

原位置：第 90 行。

```text
// StringSplitter.splitLines: breaks at the last space that fits, or anywhere for text
  // without spaces (CJK), and at "\n".
```

原位置：第 162 行。

```text
// FontHelper.cutTextComponent: words (with their trailing spaces; CJK one character each, as
  // BreakIterator splits them) fill lines up to maxWidth. "_" switches between the palette's two
  // colours and is not drawn; it is dropped here, so callers pass single-colour palettes only.
```

原位置：第 254 行。

```text
// GuiGraphics.fillGradient: top colour to bottom colour.
```

原位置：第 260 行。

```text
// drawString: one line, top-left at (x, y); shadow adds Java's dark copy 1 px down-right.
```

原位置：第 288 行。

```text
// Text shown only inside x..x+clipW (RenderSystem.enableScissor), drawn at (x+dx, y+dy).
```

原位置：第 418 行。

```text
// GuiGameElement.of(item) at scale s (16 * s GUI pixels), as Ore UI draws item icons.
```


### src/RP/hbui/ponder/lib/lang.js

原位置：第 1 行。

```text
// I18n.get through the game's language table: coreTranslateCommandGroup.translate(key, args),
// as vanilla's Ore UI does. Ponder's strings are in RP/texts/*.lang under Java's keys
// (ponder.ui.*, <namespace>.ponder.<scene>.*); a missing key comes back as the key itself.
```

原位置：第 167 行。

```text
// Language.has: the table knows the key.
```

原位置：第 170 行。

```text
// PonderLocalization: use .lang translation when present, otherwise fall back to registered text.
```

原位置：第 226 行。

```text
// ItemStack.getHoverName: the vanilla name key, tile.* for blocks and item.* otherwise.
```


### src/RP/hbui/ponder/lib/ui_render_helper.js

原位置：第 1 行。

```text
// catnip's GUI helpers (UIRenderHelper, BoxElement) and PonderUI.renderSpeechBox, drawn
// with a DrawList `d`. Numbers and colours are Java's.
```

原位置：第 6 行。

```text
// PonderGuiTextures: 16x16 icons in widgets.png at (column, row).
```

原位置：第 11 行。

```text
// UIRenderHelper.streak: a band `breadth` wide, `length` long from (x, y) in direction `angle`
  // (0 = right, 180 = left), fading 0.625 -> 0.5 -> 0.0625 -> 0 at 0, 50, 75 and 100 %.
```

原位置：第 23 行。

```text
// BoxElement: flat background with notched corners and a 1 px gradient border,
  // `offset` (borderOffset, default 2) outside the w x h content at (x, y).
```

原位置：第 40 行。

```text
// UIRenderHelper.breadcrumbArrow: a chevron from (x - indent, y), `width` long (negative
  // points left), coloured c1 -> c2 along its length.
```

原位置：第 53 行。

```text
// widgets.png SPEECH_TOOLTIP_BACKGROUND (black funnel) and _COLOR (tinted V), 8x8, pointing down.
```

原位置：第 64 行。

```text
// PonderUI.renderSpeechBox. Returns the box's top-left.
```

原位置：第 78 行。

```text
// Menu background behind every Ponder screen (Screen.renderTransparentBackground: 0xc0101010 -> 0xd0101010).
```


### src/RP/hbui/ponder/main.js

原位置：第 1 行。

```text
// Mounts Ponder over the game: opens PonderUI for the item when the bridge sees our form,
// ticks at 20 Hz, renders every frame with partial ticks, and feeds pointer and keyboard input.
```


### src/RP/hbui/ponder/render/block_entity_render.js

原位置：第 1 行。

```text
// Live block entity parts share modelCube and DrawList with beds, banners and entities.
// Static block parts remain Scaffold's; the moving parts replace those in the same block.
```

原位置：第 30 行。

```text
// Chest parts are authored Y-up. The shared Java cube layout is Y-down: swap
    // the two horizontal atlas tiles so an open chest shows its dark interior.
```

原位置：第 104 行。

```text
// BookModel.setupAnim: both covers, page blocks, spine and the two turning leaves.
```

原位置：第 372 行。

```text
// BlockEntityWithoutLevelRenderer: item components supply the model's colour and contents.
```


### src/RP/hbui/ponder/render/world_render.js

原位置：第 1 行。

```text
// WorldSectionElementImpl rendering: the blocks of each visible section, every face drawn as
// a texture under the scene's orthographic transform. Faces facing a full block of the same
// section are culled (PonderLevel masks the world to the section), faces turned away are not
// drawn, and blocks are drawn far to near across all sections (painter's algorithm).
```

原位置：第 9 行。

```text
// LightTexture at block light `l` (sky 0, gamma 0), relative to full light: a section is
  // drawn at light lerp(fade, 5, 15) while it fades in.
```

原位置：第 82 行。

```text
// ModelBlockRenderer.AmbientOcclusionFace: the two edge neighbours and their diagonal
  // contribute to each corner. Partial faces interpolate those four cell-corner values.
```

原位置：第 92 行。

```text
// AdjacencyInfo's first edge supplies the diagonal when both outward cells block it.
```

原位置：第 148 行。

```text
// renderBreakingTexture: destroy_stage_<progress> over the block's faces.
```

原位置：第 216 行。

```text
// ItemEntityRenderer.render + renderMultipleFromCount (1.21.1). The ground display transforms
  // are vanilla's: block.json translation (0, 3, 0) px, scale 0.25; item/generated.json
  // translation (0, 2, 0) px, scale 0.5. A flat item is one sprite of 1/16 thickness; its copies
  // step 0.09375 * scale along Z, a block's are spread by ±0.15 on all axes.
```

原位置：第 273 行。

```text
// ItemModelGenerator: front/back at 7.5/16 and 8.5/16, joined along sprite alpha spans.
```

原位置：第 311 行。

```text
// renderLast: the outline of the block identify mode points at (AABBOutline, colour 0xefefef).
```

原位置：第 337 行。

```text
// reverseTransformVec
```

原位置：第 339 行。

```text
// A liquid has no outline to hit (LiquidBlock.getShape).
```

原位置：第 352 行。

```text
// Amanatides & Woo grid traversal.
```


### src/RP/hbui/ponder/ui/index_screens.js

原位置：第 1 行。

```text
// PonderIndexScreen (every item with scenes) and PonderTagIndexScreen (every listed tag, by mod),
// with catnip's PaginationState. Opened by /ponder index and /ponder (tags).
```

原位置：第 19 行。

```text
// ResourceLocation.compareTo: path first, then namespace.
```

原位置：第 37 行。

```text
// PonderIndexScreen: every item that has scenes, paged.
```

原位置：第 80 行。

```text
// Java draws this caption and the page count as literal English, not through lang.
```

原位置：第 102 行。

```text
// PonderTagIndexScreen: listed tags grouped by the mod that registered them.
```


### src/RP/hbui/ponder/ui/ponder_button.js

原位置：第 1 行。

```text
// PonderButton (BoxWidget + ElementWidget fade) and PonderProgressBar.
```

原位置：第 29 行。

```text
// AbstractSimiWidget.setActive: an inactive button takes no clicks and shows COLOR_DISABLED.
```

原位置：第 85 行。

```text
// PonderTag.render at (x, y), scaled by `s`: a 64x64 texture at 1/4, or an item at 1.25 from (-2, -2).
```


### src/RP/hbui/ponder/ui/ponder_tooltip.js

原位置：第 1 行。

```text
// PonderTooltipHandler: hold the ponder key on any of Ponder's item tooltips.
```

原位置：第 183 行。

```text
// PonderTooltipHandler.makeProgressBar: DARK_GRAY text with the key/action inside [...] in GRAY.
```


### src/RP/hbui/ponder/ui/ponder_ui.js

原位置：第 1 行。

```text
// PonderUI: the scene screen of an item. State, layout (init), tick and actions here;
// drawing in ponder_ui_render.js.
```

原位置：第 127 行。

```text
// PonderUI.getPartialTicks: frozen in identify mode, slowed by comfy reading.
```


### src/RP/hbui/ponder/ui/ponder_ui_render.js

原位置：第 1 行。

```text
// PonderUI drawing: renderVisibleScenes, renderWidgets and their parts, in Java's order.
```

原位置：第 49 行。

```text
// Java re-wraps the lines as plain literals, so their GRAY/WHITE styles are lost.
```

原位置：第 76 行。

```text
// per frame, as in Java
```

原位置：第 139 行。

```text
// GuiGraphics.renderComponentTooltip: lines wrapped to `maxW`, 12 px right of and above the mouse.
```


### src/RP/hbui/ponder/ui/screens.js

原位置：第 1 行。

```text
// NavigatableSimiScreen and ScreenOpener: each screen draws into its own container; moving
// between screens zooms the old one away (scaled about where it was clicked) and the new one in.
```

原位置：第 48 行。

```text
// The back-track arrows (NavigatableSimiScreen.renderWindow), behind everything else.
```

原位置：第 136 行。

```text
// ScreenOpener.transitionTo, or a step back when the screen equals the last one.
```

原位置：第 160 行。

```text
// Scales a container about (px, py) and fades it, as the framebuffer copy is drawn in Java.
```


### src/RP/hbui/ponder/ui/settings_screen.js

原位置：第 1 行。

```text
// CClient's settings, reached from the Ponder screens because Bedrock has no mod list.
```


### src/RP/hbui/ponder/ui/tag_screen.js

原位置：第 1 行。

```text
// PonderTagScreen: a tag's items, its description, and a way into each item's scenes.
```

原位置：第 5 行。

```text
// LayoutHelper.centeredHorizontal
```

原位置：第 86 行。

```text
// The streaks are drawn last in Java but 200 behind the label (z), so first here.
```

