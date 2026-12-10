# Ponder

本项目在基岩版的 HTML 界面中展示思索场景，并通过插件注册分类、物品和场景。

## 游戏内入口

- 潜行时使用原版书（`minecraft:book`）打开分类总索引。
- 使用已注册的物品打开其关联思索。
- `/ponder:ponder` 或 `/ponder:ponder tags` 打开分类总索引。
- `/ponder:ponder index` 打开全部物品索引。
- `/ponder:ponder <物品标识>` 打开指定物品的思索。

总索引左下角退出思索，进入分类后同一位置返回上一级；结构文件在打开具体物品时按需加载，成功解析的结果会复用，同时发起的相同请求只读取一次，失败后可重试。

## 字体

思索直接使用游戏自带字体，不附带字体文件。英文优先使用 `Minecraft Seven Pixel Perfect`，旧版使用 `Minecraft Seven v4`，两者不可用时使用 `Minecraft Seven v2`；不同字体分别校准字号、基线和空格宽度。打开界面时先检测字体，避免使用尚未加载的字体计算换行。

中文继续使用游戏自带的 Noto 字体，保持 8 GUI 像素字号和 9 GUI 像素行距；中英文按连续文字分段绘制并复用节点，英文的字号校准不会放大中文。这些原生 HTML 字体不包含 Java 版的中文像素字，因此中文外观不能与 Java Ponder 完全一致。浏览器预览的 `--fonts` 应指向对应游戏版本的原版字体目录。

## 插件注册

行为包通过 `ponder:register` 报告插件脚本路径和触发物品；资源包通过 `Ponder.addPlugin` 注册显示名称、分类和场景，模组名称来自插件的 `name` 字段。

```js
system.sendScriptEvent("ponder:register", JSON.stringify({
  modId: "my_mod",
  script: "ponder_addons/my_mod/plugin.js",
  items: ["my_mod:widget"]
}));
```

资源包插件和结构的约定路径、分类与场景 API 的原始说明见下方对应文件。

## 本地预览与验证

```powershell
node --test tests/*.test.cjs
```

### 本地浏览器预览

在仓库根目录运行：

```powershell
node tools/preview.cjs --assets "<游戏目录>/data/resource_packs" --fonts "<原版 hbui 目录>/fonts"
```

需要 Node.js 和 `pngjs`（`npm install --no-save pngjs`）。默认地址为 `http://127.0.0.1:8123`，可用 `--port` 更改端口。纹理从指定游戏目录的 `vanilla_*` 和 `vanilla` 中按版本从新到旧查找，不复制游戏资源。

页面可切换两个 Vanilla 示例、播放/暂停，以及按 tick 和镜头偏航角定位。`?lang=en_US` 使用英文，`?capture=1` 隐藏预览控制条。浏览器控制台可进一步定位：

```js
preview.capture({
  tick: 230, yaw: 145, pitch: -35,
  scale: 2.2, focus: [6.5, 2.1, 1.8],
  variant: 0, text: false, partial: 0.5
});
```

`text: false` 暂时隐藏文字、操作提示和轮廓，方便检查模型。`variant` 设置鹦鹉外观；普通示例随机使用 0、2、3、4。`partial` 检查两 tick 之间的插值画面。

预览选择框也可打开“思索索引”和“全部物品”，或使用 `?item=ponder:tags` 直接进入总索引；暂停播放时仍可查看悬停提示、切换分类和返回，退出后可用控制条的“打开”按钮重新进入。

预览直接加载当前 `src/RP` 与 `packs/Vanilla/RP` 的脚本和 CSS，保持 DOM 渲染方式，不需要 WebGL。工具代替原生表单桥接及翻译服务，将 `pack://` 映射到本地文件，把 TGA 的像素转换为 PNG，并用 SVG 色彩矩阵表达 Gameface 的 `coh-color-matrix`。原生 `geo-item://` 图标使用对应物品图片，附魔金苹果的闪光仍由实际掉落物渲染代码绘制。

浏览器的字体栅格化、透明混合和触屏事件实现与游戏不同；此工具用于检查模型、纹理、动作和布局，游戏中的性能及输入表现仍以游戏实测为准。`/__preview/missing` 列出请求不到的文件；没有自定义方块索引时的 `ponder_blocks.json`，以及结构加载器先尝试的 `.mcstructure`，可能属于正常的可选请求，需结合后续 `.nbt` 加载结果判断。


## 从代码注释迁移的教程、接口约定与维护说明

以下内容按原文件和迁移前行号编排，代码框内保留原注释的完整原文、示例和格式；其中的历史版本、工具路径及旧行为不作改写，当前入口与按需加载行为以上文及现有代码为准。

### packs/Vanilla/RP/hbui/ponder_addons/vanilla/plugin.js

原位置：第 1 行。

```text
// Vanilla Ponder 场景包：
// 1. minecraft:spyglass       —— 坐标空间（debug/scene_1.nbt）
// 2. minecraft:chest_minecart —— 使用漏斗卸载矿车
```

原位置：第 7 行。

```text
// ---- 场景 1：Coordinate Space（debug/scene_1.nbt） ----
```

原位置：第 44 行。

```text
// A visible transfer cue above the hopper, ending at the open receiving chest.
  // Keep the ordinary dropped-item renderer (spin, bob and enchantment glint), but
  // give this demonstration a fixed path instead of letting cargo collide with rails.
```

原位置：第 112 行。

```text
// 东侧卸货站：收货箱、到站指示灯、唱片机与到站铃
      // Hinge toward the free north edge; an opening lid must not enter the cart.
```

原位置：第 142 行。

```text
// The shell is 20 pixels long; keep a 1/32-block gap to each end stop.
```


### src/BP/scripts/index.js

原位置：第 4 行。

```text
// Ponder packs by other authors report in with a script event once the world has loaded:
//   system.sendScriptEvent("ponder:register", JSON.stringify({
//     modId: "my_mod", script: "ponder_addons/my_mod/plugin.js", items: ["my_mod:widget"] }));
// script is the plugin, a path under hbui/ in the author's resource pack; items are the items
// that open Ponder. Built-in scenes live in the main resource pack, so "ponder" has no script.
```

原位置：第 25 行。

```text
// The resource pack finds these markers in the form, hides the form and draws Ponder over it.
// ";" ends each, since Ore UI's text runs straight into whatever is drawn next. The stamp tells
// one form from the next, even for the same item.
```

原位置：第 35 行。

```text
// Ore UI delivers each form field separately. Keep item, stamp and plugin list in one string
  // so receiving the title alone is sufficient and cannot borrow another form's plugin list.
```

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

原位置：第 13 行。

```text
// A copy of a block's block entity data: what it holds, else a new one's; null for a block
  // Ponder knows no block entity of.
```

原位置：第 25 行。

```text
// ModelPart.Cube: the box at (x, y, z) of size (w, h, d) pixels, under matrix m. Its faces'
  // texture rectangles [u0, v0, u1, v1] are `rects`, else a box's laid out from `uv` (texOffs);
  // a face `rects` leaves out is not drawn. Corners and texture corners as Polygon has them.
```

原位置：第 42 行。

```text
// Join closed, opaque cube surfaces in raster space. Keep feather planes and
      // tinted banner layers exact so overlapping transparent patterns do not grow.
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

原位置：第 113 行。

```text
// The model of a bed or banner (shape "model", block_models.js), or null for any other block or
  // with no vanilla table.
```


### src/RP/hbui/ponder/blocks/block_models.js

原位置：第 1 行。

```text
// Blocks of other packs. tools/adapter writes ponder_blocks.json into an add-on's
// hbui/ponder_addons/<folder>/: each block's minecraft:geometry, material_instances and
// transformation with its permutations, and the geometries and textures they use. A block
// becomes quads in its cell (corners o, u, v in block space, wound as P.FACES), which
// world_render draws far to near with the rest.
```

原位置：第 8 行。

```text
// id -> { entry, index }
```

原位置：第 11 行。

```text
// The ponder_blocks.json beside each add-on's plugin script. A pack without one reads as empty.
```

原位置：第 25 行。

```text
// The Molang that permutation conditions and bone visibility use: query.block_state('name'),
  // numbers, strings, true and false, == != < <= > >=, && || ! and brackets. Anything else is 0.
```

原位置：第 66 行。

```text
// The block's states (each unset one at its default, the first value) and its look: the
  // block's components with those of every permutation whose condition holds over them.
```

原位置：第 77 行。

```text
// minecraft:transformation about the cell's centre: translation, then rotation about the
  // centre plus rotation_pivot, then scale about the centre plus scale_pivot.
```

原位置：第 95 行。

```text
// The material a face uses: its geometry's material_instance name, else its direction, else
  // "*". A material given as a string is another instance's name.
```

原位置：第 102 行。

```text
// A texture's image and what is known of it: its size; for an animation (a strip of square
  // frames, top to bottom), its frame count, ticks per frame and frame order; and the tint the
  // game gives it in plains (tint [r, g, b], alpha, and `under`, the image drawn untinted under
  // an overlay such as grass_side). One per file.
  // An entry with a `url` is an image of Ponder's own (hbui/ponder/assets/). Entity entries can
  // also name an opaque/cutout image whose alpha the adapter prepared for that material.
```

原位置：第 118 行。

```text
// The piece of the image a look reads, as fractions [x0, y0, x1, y1]: the frame an animation
  // is on; else a `window`'s 16 by 16 pixels (from the top left when the image has no room for
  // it, as Scaffold reads it); else, with `crop`, the top left 16 by 16; else all of it.
```

原位置：第 134 行。

```text
// Where (s, t) of a tile turned `turn` degrees clockwise lies in the tile as it is.
```

原位置：第 138 行。

```text
// What a quad draws at `ticks`: its image, the image fractions its corners o, u and v show, and
  // the outline (fractions) it shows. A quad's tile fractions are its `region` [u0, v0, u1, v1],
  // or, for one that is not a rectangle of the tile (liquid_models.js), its `uvs`: one per
  // corner, in order round it from o through u to v. Animated faces keep their coordinates in
  // one frame; `tile` selects that frame inside the image without moving the face's clip.
```

原位置：第 159 行。

```text
// A quad: block-space corners o, u, v under matrix m, showing `region` [u0, v0, u1, v1]
  // (fractions of the tile) of a look { tex (P.textureOf), window, turn, crop, tint, dim, solid,
  // twoSided }: `tint` multiplies it by its model's tint, `dim` false leaves it unshaded, `solid`
  // marks an opaque face. `cull` is the side of the cell it lies flat against, if any, where a
  // full neighbour hides it.
```

原位置：第 184 行。

```text
// A face of the box lo..hi, wound as P.FACES[face].
```

原位置：第 189 行。

```text
// A face as the game's code makes them (LiquidBlockRenderer, ModelPart.Polygon): `pts` (3 or 4,
  // block space, under matrix m) wound so that (p1 - p0) x (pLast - p0) points out of it, with the
  // tile fractions `uvs` at them. Shaded by the side it faces most.
```

原位置：第 204 行。

```text
// vanilla_models.js, liquid_models.js, block_entity_models.js and blocks.js build their quads
  // with these too.
```

原位置：第 210 行。

```text
// The model equivalent of hiding block faces inside opaque neighbours. Work in
  // model space once per posed mesh, never against other objects or screen pixels.
  // UVs remain attached to the original face; only its visible polygon changes.
```

原位置：第 216 行。

```text
// An add-on material's look: its texture from the index, and its render_method.
```

原位置：第 235 行。

```text
// Box UV: where each face's piece starts and how far it runs (negative: flipped), for a box of
  // size s (whole pixels), mirrored by swapping east and west and flipping each across.
```

原位置：第 248 行。

```text
// A face's own size in pixels, the uv_size a face without one takes.
```

原位置：第 250 行。

```text
// Pixel corners [u0, v0, u1, v1] of each face the cube shows, and the turn of each. A cube
  // without uv is box UV from 0, 0.
```

原位置：第 272 行。

```text
// Geometry files measure in pixels: x mirrored (+x is west), y up from the cell's bottom, z
  // south, the cell's centre at x = z = 0. A rotation turns about x, then y, then z, and with x
  // mirrored its x and y turn the other way.
```

原位置：第 283 行。

```text
// Cube UV is shared with entity geometry; per-face material names remain block-local.
```

原位置：第 298 行。

```text
// A geometry's bones, each turned about its pivot within its parent. bone_visibility (true,
  // false or Molang over the block's states) hides a bone and the bones under it.
```

原位置：第 312 行。

```text
// The model of a block an add-on index has, or null: shape "model" with its quads, `faces`
  // (each side's texture, for block particles), and `full` when it is a full block filling its
  // cell, which then hides its neighbours' faces as a vanilla cube does.
```


### src/RP/hbui/ponder/blocks/blocks.js

原位置：第 1 行。

```text
// What a block looks like: per-face vanilla textures, shape, opacity and tint. A block in the
// world is a Bedrock block id ("minecraft:stone") or { id, states } with Bedrock block states
// (redstone_wire's signal is states.redstone_signal).
```

原位置：第 7 行。

```text
// A block with states, and with what Bedrock keeps beside them: `liquid`, the water in a
  // waterlogged block (a block itself), and `nbt`, its block entity's data as the game saves it
  // (a bed's colour, a banner's patterns). Ids alone stay strings.
```

原位置：第 19 行。

```text
// Shade brightness, light/view blocking, collision/solid fullness, emission and canOcclude.
```

原位置：第 35 行。

```text
// Files under textures/blocks/ for packs not run through tools/adapter, which have no table
  // (grass in its inventory look, as the game tints it). A block in neither uses its own name.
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

原位置：第 82 行。

```text
// A JSON file; a missing one reads as {}.
```

原位置：第 100 行。

```text
// Face -> texture (P.textureOf) from vanilla's table, or null when it does not have the block.
```

原位置：第 113 行。

```text
// Models a plugin supplies for its own blocks:
  //   P.registerBlockModel("my_mod:widget", block => ({ shape: "cube", opaque: true, faces, tint: null }))
  // faces maps up/down/north/south/west/east to texture URLs (a pack's own files sit under
  // /hbui/ponder_addons/<modId>/). The function runs once per distinct block and states.
```

原位置：第 122 行。

```text
// A model's shape is "cube" (a texture per side), "wire" (redstone dust), "model" (quads,
  // block_models.js) or "liquid" (quads made with its neighbours, liquid_models.js). `full` when
  // it fills its cell: faces against it are then hidden, unless it is see-through (`opaque`
  // false) and another block.
```

原位置：第 154 行。

```text
// A face with an animation (a strip of frames: magma, sea lantern) is drawn a frame at a time,
    // and a tinted one (grass, leaves) with its own tint.
```

原位置：第 183 行。

```text
// Intersect the model's faces, including thin and rotated shapes, without treating empty
  // space in its cell as a hit. Returns a fraction along the ray or null.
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

原位置：第 284 行。

```text
// toggleRedstonePower in Bedrock terms. Java's POWER is redstone_signal (0 <-> 15). POWERED
  // and LIT are bit states, or the id itself where Bedrock keeps them in it. A lever's open_bit
  // is its POWERED; a door's open_bit is OPEN, which Java leaves alone.
```

原位置：第 311 行。

```text
// Each face: outward normal and where its texture's (0,0), (16,0) and (0,16) corners lie in
  // the block, as Minecraft maps block textures (up: north edge at the top, sides: upright).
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

原位置：第 14 行。

```text
// The liquid in a cell (its FluidState): the block if it is one, else what a waterlogged block
  // holds, else null.
```

原位置：第 23 行。

```text
// A liquid's model has no quads of its own (liquidQuads makes them with its neighbours) and does
  // not fill its cell, so the faces round it show. `faces` are for its particles. Water's sides
  // against glass and leaves show water_overlay, which Bedrock does not have: Ponder's own (Java's
  // is one flat colour), tinted as the water.
```

原位置：第 48 行。

```text
// isFaceOccludedBySelf: a solid boundary of the waterlogged block hides that whole liquid
  // face. Use the model's boundary quads, including several rectangles that together close a
  // stair's side. A partly covered face stays; the world renderer orders it behind the block.
  // Models are cached, so a section rebuild need not repeat the coverage calculation.
```

原位置：第 89 行。

```text
// getHeight of the cell (dx, dy, dz) from the liquid: 1 under the same liquid, else its own
  // height; 0 with none of it there, -1 for a solid block.
```

原位置：第 96 行。

```text
// calculateAverageHeight: the corner of the cell (height `own`) between its neighbours of
  // heights a and b, with the diagonal cell when either holds the liquid.
```

原位置：第 115 行。

```text
// FlowingFluid.getFlow: towards lower liquid beside it, or down past an edge where the liquid
  // goes on below; a falling liquid against a wall flows down.
```

原位置：第 137 行。

```text
// shouldRenderBackwardUpFace: the top shows from below too when a cell round the one above is
  // neither the liquid nor a solid cube.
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

原位置：第 156 行。

```text
// The quads of the liquid `block` (a liquid itself, or the water of a waterlogged block),
  // `at(dx, dy, dz)` giving the blocks round its cell (null for none).
```

原位置：第 193 行。

```text
// The sides: the top corners seen from outside, left then right, where they stand, and the
    // neighbour's offset. Each shows the top left quarter of the flowing texture, cut at the
    // corners' heights. Water is viewed from outside; opaque lava can show the reverse side.
    // Against glass or leaves, water uses its static overlay instead of the flowing texture.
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

原位置：第 21 行。

```text
// The form drawn: the first of "<mounting>-<value>", "<value>", "<mounting>" and "default" the
  // family has, the mounting from the first `pick` rule that matches, the value from `data`.
```

原位置：第 50 行。

```text
// Which entry of a list several blocks share is this block's, by its name: the longest leading
  // part of the id that names exactly one entry (oak doors read the oak door's). Else the first.
```

原位置：第 62 行。

```text
// The texture path a face reads, or null: its own file; else what the block declares for the
  // face (or for the slot it names), the entry of that list its state, or else its name, picks.
```

原位置：第 75 行。

```text
// A turn as a .geo.json bone makes it about `pivot` (cell space): about z, then y, then x, and x
  // and y the other way since the frame is x mirrored.
```

原位置：第 84 行。

```text
// The model of a vanilla block with a shape, or null for one drawn as a plain cube (a whole
  // cube that nothing turns, re-textures or picks a texture for keeps blocks.json's inventory
  // look). shape "model", as an add-on's (block_models.js).
```

原位置：第 119 行。

```text
// Glass needs its complete border. The core's texture has a white one-pixel
        // perimeter outside the cyan artwork; keep that perimeter out of the model.
```

原位置：第 136 行。

```text
// Redstone dust's joins. Bedrock keeps none before 26.60 (redstone_<side> after), so they are
  // worked out from the blocks round it, as the game does when it draws and with Scaffold's
  // rules (shapes.dust): each side "none", "side" or "up", handed to the dust's family as the
  // states scaffold:dust_<side>.
```

原位置：第 144 行。

```text
// A block id against a shell pattern (* and ?), minecraft: optional on either.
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

原位置：第 60 行。

```text
// The definition only binds the form's text to a data store path ("$.minecraft.custom_form_data_
  // {instanceId}"); the text itself is read from there, as vanilla's getString binding does. The
  // behavior pack puts the complete request in both the title and first label.
```

原位置：第 82 行。

```text
// Passed on as it came, the way vanilla does: the definition query checks its type.
```

原位置：第 101 行。

```text
// Keep fields separate: a title can arrive before the label, and a new title must never
  // borrow an old form's plugins. Each complete field carries both markers.
```

原位置：第 121 行。

```text
// null means that the request is still arriving; [] explicitly means no external plugins.
```

原位置：第 140 行。

```text
// bridge.form is the form on screen, "<item id>#<stamp>", and `closed` the last one Ponder
  // closed itself: a closed form's data can stay as it was (1.26.60), so that one is not read as
  // open again. `gaveUp` is set when Ponder shows nothing for the form, which is then vanilla's.
```

原位置：第 176 行。

```text
// Presses the vanilla button showing `label`: the innermost element with that text gets the
  // pointer and mouse events a press makes, bubbling to whatever handler the button has.
```

原位置：第 198 行。

```text
// The close button's binding, made absolute the way vanilla's renderer does: a "$relativePath"
  // is read from the nearest Context above it, whose data is a "$path" or relative itself. In
  // 1.26.60 it is "$.closeButton.onClick.closeAction" under "$.minecraft.custom_form_data_…".
```

原位置：第 214 行。

```text
// "$.<datastore>.<property>.<path...>.closeAction" -> the press command's arguments, as
  // vanilla's "$.$datastore.$property.$path*.closeAction" binding gives them.
```

原位置：第 221 行。

```text
// Closes the form through its own close button, as pressing it would. Ponder steps aside at
  // once rather than waiting for the form's data to say it went.
```

原位置：第 237 行。

```text
// The form takes a moment to go; vanilla's #root stays hidden meanwhile so it does not flash,
    // and shows again if the form is still there (the close did not take).
```

原位置：第 243 行。

```text
// Test aid (P.DEBUG). Logs the first time vanilla sends each data-driven query, and checks each
  // query Ponder sends against vanilla's own call of it: the argument count and every argument's
  // type, the subscription id included. A version that changes one shows up as a "mismatch" line,
  // logged before the call goes out, so even a call the engine rejects is reported.
```

原位置：第 276 行。

```text
// Native events use the same dispatcher as queries. While our form is covered, only
      // Ponder handles controller input; the invisible vanilla button must not receive A/B.
```


### src/RP/hbui/ponder/entities/entity_elements.js

原位置：第 1 行。

```text
// ParrotElementImpl and MinecartElementImpl with ParrotPose: Ponder's own entities, a parrot
// (createBirb) and a minecart (createCart), built directly from Java's ParrotModel and
// MinecartModel parts over Bedrock's vanilla entity textures (no generic mob engine).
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

原位置：第 322 行。

```text
// The load sits inside the shell. Interleave their ordinary textured faces,
        // keeping multipass layers stable, so the front rim can occlude the load.
```


### src/RP/hbui/ponder/foundation/element/elements.js

原位置：第 24 行。

```text
// WorldSectionElementImpl: the shown part of the world. `version` changes when it must be redrawn.
```

原位置：第 54 行。

```text
// Right-multiplied matrices apply to points in the reverse order.
```

原位置：第 87 行。

```text
// TextWindowElement: a box beside the scene, at `y` of a 0..200 window or pointing at `vec`.
```

原位置：第 117 行。

```text
// InputWindowElement: a speech box pointing at `sceneSpace` with a key label, a mouse icon and an item.
```

原位置：第 154 行。

```text
// A local rectangle (x0..x1, y0..y1 at z = 0) under matrix `m`, as a CSS affine transform
  // of a 100 x 100 box: the screen positions of its corners decide the matrix.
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

原位置：第 35 行。

```text
// AABBOutline of a box given as [min, max] in scene space.
```


### src/RP/hbui/ponder/foundation/ponder_scene.js

原位置：第 272 行。

```text
// ReplaceBlocksInstruction: `stateToUse` maps each block of the selection inside the world
  // to its new one; air is replaced only if `replaceAir`.
```

原位置：第 309 行。

```text
// AnimateElementInstruction: adds totalDelta over `ticks` through getter/setter, landing on
  // exactly the target on the last tick.
```


### src/RP/hbui/ponder/foundation/ponder_world_particles.js

原位置：第 1 行。

```text
// PonderWorldParticles and scene particle factories. Particles move in scene space and face
// the screen; vanilla motion and sprite selection follow the Java Ponder client.
```

原位置：第 103 行。

```text
// The face's texture with the tint the block gives it (leaves: plains' foliage); an
      // overlay's (grass_side) is the image under it, untinted.
```

原位置：第 118 行。

```text
// ParticleOptions: what world.addParticle makes. A plugin's own particle subclasses P.Particle
  // with sprite() (and getQuadSize(pt) if its size changes) and is wrapped the same way:
  //   { make: (world, x, y, z, xSpeed, ySpeed, zSpeed) => new MyParticle(world, x, y, z, ...) }
```

原位置：第 197 行。

```text
// SpriteSet.get(age, lifetime) includes the final frame at the end of the lifetime.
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

原位置：第 11 行。

```text
// item id -> [{ namespace, schematic, storyboard, component, tags, ordering }]
```

原位置：第 12 行。

```text
// "namespace:path" -> tag
```

原位置：第 14 行。

```text
// "namespace:path" -> item ids, in registration order
```

原位置：第 15 行。

```text
// "namespace:path" -> English default
```

原位置：第 27 行。

```text
// ResourceLocation is a "namespace:path" string; a bare path takes the plugin's namespace.
```

原位置：第 32 行。

```text
// TagBuilder. `icon` is an item id, `texture` a 64x64 image path, `mainItem` the item the tag
  // screen shows beside the list. A tag is registered only when register() is called.
```

原位置：第 48 行。

```text
// textures/ponder/tag/<path>.png of the location's namespace, which on Bedrock is the
    // plugin's own folder hbui/ponder_addons/<namespace>/. A bare path uses the tag's namespace.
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

原位置：第 85 行。

```text
// a path under the plugin's structures/, or { size, fill(world) }
```

原位置：第 109 行。

```text
// addStoryBoard(component, schematic, storyboard, tag...)
```

原位置：第 118 行。

```text
// MultiSceneBuilder: forComponents(component...).addStoryBoard(schematic, storyboard, tag...),
    // where the last argument may instead be a function that gets each StoryBoardEntry (extras).
```

原位置：第 137 行。

```text
// Tags and components are linked through PonderTagRegistry's componentTagMap; a tag id is
  // "namespace:path" (a bare path takes the plugin's namespace), a component an item id.
```

原位置：第 148 行。

```text
// MultiTagBuilder.Tag: addToTag(tag...).add(component).add(...)
```

原位置：第 154 行。

```text
// MultiTagBuilder.Component: addToComponent(component...).add(tag).add(...)
```

原位置：第 168 行。

```text
// Bedrock item and block types are ids. A predicate selects the class of variants.
```

原位置：第 173 行。

```text
// PonderIndex.registerAll + gatherSharedText. Called once, after every plugin has been added.
  // Rebuild the registries when another pack's plugins arrive.
```

原位置：第 199 行。

```text
// SceneRegistryAccess: index exclusions affect listing only, never whether a scene opens.
```

原位置：第 223 行。

```text
// A plugin's structures live in hbui/ponder_addons/<modId>/structures/<path>.(mcstructure|nbt).
```

原位置：第 226 行。

```text
// PonderSceneRegistry.compile plus PonderUI.orderScenes. Scene order is registration order, except
  // where an entry's orderBefore/orderAfter says otherwise; a cycle throws, as Java's sort does.
```

原位置：第 275 行。

```text
// Every scene owns its selection bounds; vectors and positions keep Java's chainable API.
```

原位置：第 320 行。

```text
// PonderLocalization.getSpecific: <namespace>.ponder.<scene>.header, text_1, text_2...
```

原位置：第 410 行。

```text
// Blocks are Bedrock ids or { id, states } (P.block); state functions map one to the next.
```

原位置：第 416 行。

```text
// Property.cycle walks the declared domain; arbitrary values never turn into booleans.
```

原位置：第 435 行。

```text
// BlockEntityDataInstruction passes Java-shaped NBT and only rebuilds block geometry when
    // explicitly requested. Block entity renderers read their live objects each frame.
```

原位置：第 450 行。

```text
// Entities. createEntity spawns one from a factory that gets the world.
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

原位置：第 521 行。

```text
// MinecartConstructor receives the level and spawn coordinates and may configure the cart.
```

原位置：第 541 行。

```text
// Boxes are [[minX, minY, minZ], [maxX, maxY, maxZ]] in scene space.
```

原位置：第 549 行。

```text
// Value box highlights. `side` is a Direction name ("UP", "NORTH", ...).
```

原位置：第 559 行。

```text
// showFilterSlotInput(location, duration) or showFilterSlotInput(location, side, duration)
```

原位置：第 566 行。

```text
// InputWindowElement: the builder fills in the key, mouse icon and item before the scene runs.
```

原位置：第 576 行。

```text
// sharedText(key) or sharedText(key, ...params), from this plugin's registerSharedText.
```


### src/RP/hbui/ponder/level/ponder_block_entity.js

原位置：第 1 行。

```text
// Client block entities owned by PonderLevel. Structures store Bedrock NBT; scene callbacks
// use typed objects and CompoundTag, as BlockEntityDataInstruction does on Java.
```


### src/RP/hbui/ponder/level/ponder_entity.js

原位置：第 1 行。

```text
// Entities in the ponder world. Ponder spawns only what a scene asks for, and the entity
// it spawns itself is the dropped item (net.minecraft.world.entity.item.ItemEntity, 1.21.1).
```

原位置：第 6 行。

```text
// Entity, reduced to what an item entity uses. Collision is Entity.collideBoundingBox,
  // shared with the particles (P.collide).
```

原位置：第 41 行。

```text
// ItemEntity. The ponder world is never a client world, so the client-only branches are skipped.
```

原位置：第 74 行。

```text
// ItemStack: an item id, count, and optional component map.
```

原位置：第 128 行。

```text
// getSeedForItemStack seeds the copies' offsets with Item.getId, a Java registry number
  // Bedrock has no counterpart for; a hash of the id keeps them fixed per item the same way.
```


### src/RP/hbui/ponder/level/ponder_level.js

原位置：第 1 行。

```text
// PonderScene, its world (PonderLevel, a block map restored on every begin) and the scene
// transform (PonderScene.SceneTransform): an orthographic GUI projection, 30 * scale GUI
// pixels per block, X -35° / Y 145° by default.
```

原位置：第 8 行。

```text
// Vec3 and BlockPos keep the renderer's indexed coordinates and the scene API's value methods.
```

原位置：第 116 行。

```text
// PonderLevel: blocks by position ("minecraft:stone" or { id, states }), restorable.
```

原位置：第 119 行。

```text
// { x, y, z } from the schematic
```

原位置：第 176 行。

```text
// Level.addBlockDestroyEffects divides each box of the shape into at least two particles
    // per axis, no more than a quarter block apart.
```

原位置：第 192 行。

```text
// setBlockBreakingProgress: 0 clears it, otherwise the stage is damage - 1.
```

原位置：第 203 行。

```text
// 4x4 matrices, row-major, for PoseStack-style transforms (each step right-multiplies).
```

原位置：第 242 行。

```text
// Leave room for the header and playback controls on short, wide phone layouts.
```


### src/RP/hbui/ponder/level/structure/nbt.js

原位置：第 1 行。

```text
// Named Binary Tag reader: Bedrock structures use little-endian; Java structures use
// big-endian and are usually gzip-compressed. Pure-JS RFC 1951/1952 inflate keeps .nbt
// loading zero-dependency inside Ore UI / Gameface.
```

原位置：第 166 行。

```text
// Gameface does not provide every browser API. Decode NBT strings without TextDecoder;
    // Java's modified UTF-8 also permits encoded NUL and UTF-16 surrogate code units.
```

原位置：第 205 行。

```text
// Longs come back as numbers; positions and palettes never need more than 53 bits.
```


### src/RP/hbui/ponder/level/structure/structure_template.js

原位置：第 1 行。

```text
// StructureTemplate: the schematic a scene is built on, loaded like PonderScene's
// loadSchematic from hbui/ponder_addons/<modId>/structures/<path>.mcstructure or <path>.nbt.
// Both Bedrock .mcstructure (little-endian NBT) and Java .nbt (gzipped big-endian NBT) are
// supported directly at runtime; Java block states are mapped via java_blocks.json on demand.
```

原位置：第 97 行。

```text
// Bedrock .mcstructure tag -> { size, blocks }.
  // block_indices[0] is the block layer, indexed z fastest, then y, then x; -1 is nothing.
  // block_indices[1] is the water a waterlogged block holds, and block_position_data holds NBT.
```

原位置：第 113 行。

```text
// Java .nbt StructureTemplate tag -> { size, blocks }.
```

原位置：第 167 行。

```text
// Bare path (no extension): try Bedrock .mcstructure first, fall back to Java .nbt.
```

原位置：第 184 行。

```text
// Finish every request before opening a screen. A failed unrelated schematic
      // must not race a still-loading valid one.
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

原位置：第 22 行。

```text
// GUI pixels to a CSS length, and to the unitless CSS pixels matrix() takes.
```

原位置：第 71 行。

```text
// Colours are [r, g, b, a] with 0..255 channels, like catnip Color.
  // `hasAlpha` false forces an opaque colour, as `new Color(rgb)` does in Java.
```

原位置：第 99 行。

```text
// new Color(0x30_aa9999) without hasAlpha is opaque in Java.
```

原位置：第 124 行。

```text
// The native DDUI logger writes to Minecraft Bedrock/logs/ContentLog*.txt. Its signature in
  // 1.26.5x/6x is log(message, level): Inform=1, Warning=2, Error=3.
```

原位置：第 139 行。

```text
/* Logging must not block UI; retry on next poll. */
```


### src/RP/hbui/ponder/lib/draw.js

原位置：第 1 行。

```text
// Immediate-mode drawing onto pooled DOM nodes, so the screens can keep Java's render code
// shape: each frame re-issues its draw calls in order, a node is reused per call position and
// only touched when its style changed. Coordinates are GUI pixels; overlapping draws keep
// their order. Texture faces share a filter layer when compositing them together is equivalent.
```

原位置：第 7 行。

```text
// GPU repeat addressing, expressed as clipped copies of the image for Ore UI. Splitting in
  // UV space preserves the face and its winding while either coordinate crosses a tile edge.
```

原位置：第 22 行。

```text
// Clip before tiling: beacon beams extend far outside the screen. Offscreen copies
    // would otherwise still allocate DOM nodes and native filter surfaces.
```

原位置：第 31 行。

```text
// CSS repeat addressing uses the same transformed, clipped face as blocks.
    // A long beam is one face, instead of dozens of image nodes per texture tile.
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

原位置：第 151 行。

```text
// Request scene textures before their first visible frame. Keep one hidden image per URL
  // attached to the document so Gameface can load it while the scene is playing its intro.
```

原位置：第 162 行。

```text
// FontHelper.cutTextComponent: words (with their trailing spaces; CJK one character each, as
  // BreakIterator splits them) fill lines up to maxWidth. "_" switches between the palette's two
  // colours and is not drawn; it is dropped here, so callers pass single-colour palettes only.
```

原位置：第 182 行。

```text
// A colour multiplier with unchanged alpha commutes with source-over compositing. Other
  // filters (including entity alpha tests) can only be shared by faces that do not overlap.
```

原位置：第 202 行。

```text
/* Kept for caller compatibility; painter order avoids per-frame BSP splitting. */
```

原位置：第 207 行。

```text
// Pools are per kind and image URL. Sorting faces or inserting entities changes only
    // transforms and z-index draw order, never a live image's src or native texture ownership.
```

原位置：第 240 行。

```text
// A box at (x, y), w x h GUI pixels, with extra CSS.
```

原位置：第 244 行。

```text
// A polygon (GUI points relative to x, y) filled with a horizontal gradient.
```

原位置：第 260 行。

```text
// drawString: one line, top-left at (x, y); shadow adds Java's dark copy 1 px down-right.
```

原位置：第 282 行。

```text
// Text rotated about the horizontal line y = pivotY, seen edge-on: scaled by sy vertically.
```

原位置：第 288 行。

```text
// Text shown only inside x..x+clipW (RenderSystem.enableScissor), drawn at (x+dx, y+dy).
```

原位置：第 294 行。

```text
// A u,v region of a texture (texW x texH) drawn into x, y, w, h.
```

原位置：第 301 行。

```text
// A texture whose corners (0,0), (1,0) and (0,1) land on the GUI points o, u, v.
```

原位置：第 309 行。

```text
// texturedQuad for any part of the texture: the GUI points o, u and v show the texture at
    // fractions a, b and c ([x, y]), and only the polygon clip ([x, y] fractions) is drawn.
    // Crop before filtering: the outer filter stays in screen space bounded to this face;
    // its child owns the UV transform. Rectangle UVs use overflow clipping; other polygons use
    // Gameface's stencil path (shape-rendering:optimizeSpeed).
```

原位置：第 320 行。

```text
// The pool keeps the same image bound. When a posed face has not moved,
      // reuse its CSS too; animations, UVs, materials and GUI scale are in the key.
      // Store numbers, not caller-owned arrays which may be changed next frame.
```

原位置：第 351 行。

```text
// Like opaque block overscan, overlap neighbouring opaque surfaces by a
      // fraction of a CSS pixel. Enlarge the drawn fragment, keeping its UVs in
      // the same atlas region; transparent layers must retain their exact edge.
```

原位置：第 410 行。

```text
// A line from GUI point a to b, width GUI pixels thick.
```

原位置：第 418 行。

```text
// GuiGameElement.of(item) at scale s (16 * s GUI pixels), as Ore UI draws item icons.
```

原位置：第 424 行。

```text
// Ore UI's item icon URL. The id is the URL's host, so a colon would read as a port: vanilla
  // ids go without "minecraft:", others have it escaped as the editor bundle does (%3A).
```


### src/RP/hbui/ponder/lib/lang.js

原位置：第 1 行。

```text
// I18n.get through the game's language table: coreTranslateCommandGroup.translate(key, args),
// as vanilla's Ore UI does. Ponder's strings are in RP/texts/*.lang under Java's keys
// (ponder.ui.*, <namespace>.ponder.<scene>.*); a missing key comes back as the key itself.
```

原位置：第 9 行。

```text
// java.util.Formatter's conversions over JS values. Numeric rounding works on decimal
  // digits, so 2.675 rounds as Formatter does instead of Number.toFixed's binary tie.
```

原位置：第 164 行。

```text
// Bedrock .lang files write line breaks as ~LINEBREAK~.
```

原位置：第 170 行。

```text
// PonderLocalization: use .lang translation when present, otherwise fall back to registered text.
```

原位置：第 176 行。

```text
// Bedrock's flattened block ids keep the names of the blocks they were split from: vanilla's
  // .lang has tile.wool.white.name, not tile.white_wool.name. Colour words come in two spellings.
```

原位置：第 246 行。

```text
// Component styles inherit through siblings, translation arguments and Bedrock rawtext.
```


### src/RP/hbui/ponder/lib/ui_render_helper.js

原位置：第 1 行。

```text
// catnip's GUI helpers (UIRenderHelper, BoxElement) and PonderUI.renderSpeechBox, drawn
// with a DrawList `d`. Numbers and colours are Java's.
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

原位置：第 64 行。

```text
// PonderUI.renderSpeechBox. Returns the box's top-left.
```


### src/RP/hbui/ponder/main.js

原位置：第 1 行。

```text
// Mounts Ponder over the game: opens PonderUI for the item when the bridge sees our form,
// ticks at 20 Hz, renders every frame with partial ticks, and feeds pointer and keyboard input.
```

原位置：第 28 行。

```text
// Loads the other authors' plugins (their script calls P.addPlugin) before scenes are registered.
  // Concurrent opens share the pending load; failures may be retried on the next open.
```

原位置：第 87 行。

```text
// Each failure is already logged with its path. Compilation rejects a scene
        // whose own structure is missing; the index and unrelated scenes still work.
```

原位置：第 159 行。

```text
// Gameface exposes touches but not changedTouches. Read native TouchLists by index.
```

原位置：第 212 行。

```text
// Native events can include the released contact in touches. Its presence on an
      // end event must not be interpreted as "still down", or taps never reach buttons.
```

原位置：第 218 行。

```text
// An empty native list supplies no final position; use the last tracked one.
```


### src/RP/hbui/ponder/ponder.css

原位置：第 19 行。

```text
/* Drawn controls use coordinate hit tests. Keep touch targets on the stable root,
     rather than pooled rendering nodes that can disappear between press and release. */
```


### src/RP/hbui/ponder/render/block_entity_render.js

原位置：第 1 行。

```text
// Live block entity parts share modelCube and DrawList with beds, banners and entities.
// Static block parts remain Scaffold's; the moving parts replace those in the same block.
```

原位置：第 20 行。

```text
// A double skin is 30 pixels wide. Each block keeps only its own half of that model,
    // including when a storyboard reveals the two blocks in different sections.
```

原位置：第 30 行。

```text
// Chest parts are authored Y-up. The shared Java cube layout is Y-down: swap
    // the two horizontal atlas tiles so an open chest shows its dark interior.
```

原位置：第 108 行。

```text
// Covers and turning leaves are planes. Artificial thickness shifts their atlas
    // rectangles across pixel boundaries and samples neighbouring cover/page texels.
```

原位置：第 173 行。

```text
// rendertype_end_portal: screen-projected texture matrices, one sky and sixteen additive
  // layers. Orthographic projection makes each texture lookup affine over the face.
```

原位置：第 257 行。

```text
// The short head cuts half a block off the rod's trailing end. UVs stay at
          // their original positions on that rod instead of stretching its texture.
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

原位置：第 22 行。

```text
// The faces of the section's blocks (a model's quads) that are not against a full block of the
  // section, and the liquids' faces, made with the section's blocks round them.
```

原位置：第 64 行。

```text
// Thin static models (especially rails) live far below their cell's centre.
    // Sorting by the empty space above a rail can paint it through a minecart.
```

原位置：第 82 行。

```text
// ModelBlockRenderer.AmbientOcclusionFace: the two edge neighbours and their diagonal
  // contribute to each corner. Partial faces interpolate those four cell-corner values.
```

原位置：第 105 行。

```text
// The colour matrix a face is drawn with: its shade, its model's tint (redstone dust) and its
  // texture's (P.textureOf: plains' grass, foliage, water), with the texture's alpha.
```

原位置：第 114 行。

```text
// Faces meet at their actual shared edges. Extending each face beyond them exposes thin
  // strips of the adjoining faces when depth sorting, making the block look like stacked shells.
```

原位置：第 141 行。

```text
// Scene elements drawing an entity (createBirb, createCart): renderItems(scene, sceneMatrix, pt, blockPx).
```

原位置：第 176 行。

```text
// A model's quads under matrix m (block space), far to near, each showing its texture's piece
  // at ticks (P.quadImage) with the texture's tint, and an overlay's image under it untinted.
  // Two-sided ones show from behind too; a look with tint takes the model's, one with
  // color [r, g, b] its own (a bed's or banner's dye).
```

原位置：第 190 行。

```text
// A triangle's centre, else the parallelogram's.
```

原位置：第 193 行。

```text
// Quads at one depth (a banner's flag and its patterns) keep their order.
```

原位置：第 216 行。

```text
// ItemEntityRenderer.render + renderMultipleFromCount (1.21.1). The ground display transforms
  // are vanilla's: block.json translation (0, 3, 0) px, scale 0.25; item/generated.json
  // translation (0, 2, 0) px, scale 0.5. A flat item is one sprite of 1/16 thickness; its copies
  // step 0.09375 * scale along Z, a block's are spread by ±0.15 on all axes.
```

原位置：第 224 行。

```text
// Any other entity draws itself: render(sceneMatrix, pt, blockPx) returns { depth, draw(d) } items.
```

原位置：第 307 行。

```text
// For entities that draw themselves: a block's cube or an item's icon about matrix m's origin.
```

原位置：第 330 行。

```text
// WorldSectionElement.rayTrace: the first block of a visible section along from -> to
  // (scene space), stepping through the grid. Returns { pos, block, distance } or null.
```


### src/RP/hbui/ponder/ui/index_screens.js

原位置：第 1 行。

```text
// PonderIndexScreen (every item with scenes) and PonderTagIndexScreen (every listed tag, by mod),
// with catnip's PaginationState. Opened by /ponder index and /ponder (tags).
```

原位置：第 25 行。

```text
// Previous and next page buttons; `changed` lays the page out again.
```

原位置：第 146 行。

```text
// Description, wrapped to at most half the screen width, centred 80 px from the top.
```


### src/RP/hbui/ponder/ui/ponder_button.js

原位置：第 85 行。

```text
// PonderTag.render at (x, y), scaled by `s`: a 64x64 texture at 1/4, or an item at 1.25 from (-2, -2).
```


### src/RP/hbui/ponder/ui/ponder_tooltip.js

原位置：第 1 行。

```text
// PonderTooltipHandler: hold the ponder key on any of Ponder's item tooltips.
```


### src/RP/hbui/ponder/ui/ponder_ui.js

原位置：第 1 行。

```text
// PonderUI: the scene screen of an item. State, layout (init), tick and actions here;
// drawing in ponder_ui_render.js.
```

原位置：第 34 行。

```text
// At most four asset jobs and sixteen entries per DOM pool per rendered frame. The
      // bounds reserve room for split faces without growing a large storyboard eagerly.
```

原位置：第 112 行。

```text
// The block under the mouse in identify mode: a ray through the scene at the cursor.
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

原位置：第 64 行。

```text
// AbstractWidget.mouseClicked: a mouse press plays the button sound; shortcuts do not.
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


### tests/ponder-input.test.cjs

原位置：第 1 行。

```text
// Run with: node --test tests/ponder-input.test.cjs
```

原位置：第 13 行。

```text
// Native TouchLists are array-like; they need not be iterable or have Array methods.
```


### tests/ponder-runtime.test.cjs

原位置：第 1 行。

```text
// Run with: node --test tests/ponder-runtime.test.cjs
```

原位置：第 377 行。

```text
// Exercise identify mode and tag/index/settings screens
```


### tools/preview.cjs

原位置：第 1 行。

```text
// node tools/preview.cjs --assets "<game>/data/resource_packs" --fonts "<hbui>/fonts"
// Runs the checked-out Ponder scripts and CSS in a browser. Only the native bridge,
// translation service and pack/geo-item URL protocols are substituted.
```

原位置：第 55 行。

```text
// Chromium cannot decode the game's TGA files. Preserve their pixel data and origin;
// serve them as PNG without altering the runtime's UVs, tints or texture animations.
```

原位置：第 173 行。

```text
// Pause the game's frame loop; preview below advances the same scene explicitly.
```

