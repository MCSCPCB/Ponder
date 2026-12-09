// StructureTemplate: the schematic a scene is built on, loaded like PonderScene's
// loadSchematic from hbui/ponder_addons/<modId>/structures/<path>.mcstructure or <path>.nbt.
// Both Bedrock .mcstructure (little-endian NBT) and Java .nbt (gzipped big-endian NBT) are
// supported directly at runtime; Java block states are mapped via java_blocks.json on demand.
(function () {
  const P = window.Ponder;
  const BASE = "/hbui/";
  const templates = new Map();

  const COLORS = ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray", "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"];
  const PATTERNS = {
    base: "b", square_bottom_left: "bl", square_bottom_right: "br", square_top_left: "tl", square_top_right: "tr",
    stripe_bottom: "bs", stripe_top: "ts", stripe_left: "ls", stripe_right: "rs", stripe_center: "cs", stripe_middle: "ms",
    stripe_downright: "drs", stripe_downleft: "dls", small_stripes: "ss", cross: "cr", straight_cross: "sc",
    triangle_bottom: "bt", triangle_top: "tt", triangles_bottom: "bts", triangles_top: "tts",
    diagonal_left: "ld", diagonal_up_right: "rd", diagonal_up_left: "lud", diagonal_right: "rud",
    circle: "mc", rhombus: "mr", half_vertical: "vh", half_horizontal: "hh", half_vertical_right: "vhr", half_horizontal_bottom: "hhb",
    border: "bo", curly_border: "cbo", gradient: "gra", gradient_up: "gru", bricks: "bri", globe: "glb",
    creeper: "cre", skull: "sku", flower: "flo", mojang: "moj", piglin: "pig", flow: "flw", guster: "gus",
  };

  let javaMapping = null, javaMappingPromise = null;
  function loadJavaMapping() {
    if (javaMapping) return Promise.resolve(javaMapping);
    if (!javaMappingPromise) {
      javaMappingPromise = P.readJson("/hbui/ponder/level/structure/java_blocks.json").then(data => {
        if (!data || !data.blocks || !data.palette) throw new Error("Missing java_blocks.json mapping table");
        javaMapping = data;
        return data;
      }).catch(error => {
        javaMappingPromise = null;
        throw error;
      });
    }
    return javaMappingPromise;
  }

  function decodePaletteEntry(mapping, idx) {
    const raw = mapping.palette[idx];
    const name = mapping.names[raw[0]], states = mapping.states[raw[1]] || {}, extra = raw[2];
    const out = { name, states };
    if (extra) {
      if (extra.w) out.waterlogged = true;
      if (extra.e) out.extended = true;
      if (extra.c != null) out.color = extra.c;
      if (extra.r != null) out.rotation = extra.r;
    }
    return out;
  }

  function mapJavaBlockState(mapping, block) {
    const def = mapping.blocks[block.Name];
    if (!def) return { name: block.Name, states: {} };
    const defaultIdx = def[0], propIds = def[1], values = def[2];
    const props = block.Properties || {}, defaults = {};
    let rem = defaultIdx;
    for (let i = propIds.length - 1; i >= 0; i--) {
      const pair = mapping.propDefs[propIds[i]], vals = pair[1];
      defaults[pair[0]] = vals[rem % vals.length];
      rem = Math.floor(rem / vals.length);
    }
    let index = 0;
    for (let i = 0; i < propIds.length; i++) {
      const pair = mapping.propDefs[propIds[i]], key = pair[0], vals = pair[1];
      const chosen = key in props ? String(props[key]) : defaults[key];
      const at = vals.indexOf(chosen);
      index = index * vals.length + (at >= 0 ? at : 0);
    }
    return decodePaletteEntry(mapping, values[index]);
  }

  function mapJavaBlockEntity(mapping, state, tag) {
    const out = tag ? { PonderJavaData: tag } : {};
    if (state.color != null) {
      const color = COLORS.indexOf(state.color);
      if (state.name === "minecraft:bed") Object.assign(out, { id: "Bed", color: color >= 0 ? color : 14 });
      else Object.assign(out, {
        id: "Banner", Base: color >= 0 ? 15 - color : 15, Type: 0,
        Patterns: ((tag && tag.patterns) || []).map(p => {
          const pat = PATTERNS[String(p.pattern || "").replace(/^minecraft:/, "")];
          const c = COLORS.indexOf(p.color);
          return pat && c >= 0 ? { Pattern: pat, Color: 15 - c } : null;
        }).filter(Boolean),
      });
    }
    if (state.rotation != null) out.Rotation = state.rotation;
    if (/^minecraft:(sticky_)?piston$/.test(state.name) && state.extended) out.State = 2;
    if (state.name === "minecraft:moving_block" && tag && tag.blockState) {
      const moved = mapJavaBlockState(mapping, tag.blockState);
      out.movingBlock = { name: moved.name, states: moved.states };
      const data = mapJavaBlockEntity(mapping, moved, null);
      if (data) out.movingBlockEntity = data;
    }
    return Object.keys(out).length ? out : null;
  }

  // Bedrock .mcstructure tag -> { size, blocks }.
  // block_indices[0] is the block layer, indexed z fastest, then y, then x; -1 is nothing.
  // block_indices[1] is the water a waterlogged block holds, and block_position_data holds NBT.
  function fromBedrockTag(tag) {
    const [sx, sy, sz] = tag.size, s = tag.structure, indices = s.block_indices[0], liquids = s.block_indices[1] || [];
    const palette = s.palette.default.block_palette.map(b => P.block(b.name, b.states)), data = s.palette.default.block_position_data || {};
    const blocks = [];
    for (let x = 0, i = 0; x < sx; x++) for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++, i++) {
      if (indices[i] < 0) continue;
      const entity = data[i] && data[i].block_entity_data;
      const liquid = liquids[i] >= 0 ? palette[liquids[i]] : null;
      blocks.push({ pos: [x, y, z], block: liquid || entity ? P.block(P.blockId(palette[indices[i]]), P.blockStates(palette[indices[i]]), { liquid, nbt: entity }) : palette[indices[i]] });
    }
    return { size: { x: sx, y: sy, z: sz }, blocks };
  }

  // Java .nbt StructureTemplate tag -> { size, blocks }.
  function fromJavaTag(tag, mapping) {
    const size = tag.size;
    if (!Array.isArray(size) || size.length !== 3) throw new Error("Invalid Java structure size");
    const sourcePalette = tag.palette || (tag.palettes && tag.palettes[0]);
    if (!Array.isArray(sourcePalette) || !Array.isArray(tag.blocks)) throw new Error("Missing Java structure palette or blocks");
    const converted = sourcePalette.map(b => mapJavaBlockState(mapping, b));
    const waterBlock = P.block("minecraft:water", { liquid_depth: 0 });
    const blocks = [];
    tag.blocks.forEach(b => {
      const state = converted[b.state];
      if (!state || state.name === "minecraft:air" || state.name === "minecraft:cave_air" || state.name === "minecraft:void_air") return;
      const liquid = state.waterlogged ? waterBlock : null;
      const nbt = mapJavaBlockEntity(mapping, state, b.nbt);
      if (nbt) Object.assign(nbt, { x: b.pos[0], y: b.pos[1], z: b.pos[2] });
      blocks.push({ pos: [b.pos[0], b.pos[1], b.pos[2]], block: P.block(state.name, state.states, { liquid, nbt }) });
    });
    return { size: { x: size[0], y: size[1], z: size[2] }, blocks };
  }

  P.structureFromTag = fromBedrockTag;
  P.structureFromJavaTag = (tag, mapping) => fromJavaTag(tag, mapping || javaMapping);

  function fetchBuffer(path) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("GET", BASE + path);
      xhr.responseType = "arraybuffer";
      xhr.onload = () => {
        try {
          if (xhr.status !== 200 && xhr.status !== 0) throw new Error("HTTP " + xhr.status + " loading " + path);
          let buffer = xhr.response;
          // Some Gameface bindings expose binary responses through this method.
          if ((!buffer || Object.prototype.toString.call(buffer) !== "[object ArrayBuffer]") && typeof xhr.responseArrayBuffer === "function") {
            buffer = xhr.responseArrayBuffer();
          }
          if (!buffer || Object.prototype.toString.call(buffer) !== "[object ArrayBuffer]" || !buffer.byteLength) {
            throw new Error("No binary structure data from " + path + " (responseType=" + xhr.responseType + ")");
          }
          resolve(buffer);
        } catch (error) { reject(error); }
      };
      xhr.onerror = () => reject(new Error("XHR error loading " + path));
      xhr.send();
    });
  }

  function decodeJava(buffer) {
    return loadJavaMapping().then(mapping => fromJavaTag(P.NBT.read(buffer, false), mapping));
  }

  function load(path) {
    if (path.endsWith(".nbt")) return fetchBuffer(path).then(decodeJava);
    if (path.endsWith(".mcstructure")) return fetchBuffer(path).then(buf => fromBedrockTag(P.NBT.read(buf, true)));
    // Bare path (no extension): try Bedrock .mcstructure first, fall back to Java .nbt.
    return fetchBuffer(path + ".mcstructure")
      .then(buf => fromBedrockTag(P.NBT.read(buf, true)))
      .catch(() => fetchBuffer(path + ".nbt").then(decodeJava));
  }

  // Reads every scene's structure before Ponder opens; compiling a scene stays synchronous.
  P.loadStructures = function (paths) {
    return Promise.all(paths.map(path => load(path).then(t => {
      templates.set(path, t);
      P.log("structure", path, `${t.size.x}x${t.size.y}x${t.size.z}`, t.blocks.length + " blocks");
      return null;
    }, e => {
      templates.delete(path);
      P.error("structure failed", path, e);
      return e;
    }))).then(results => {
      // Finish every request before opening a screen. A failed unrelated schematic
      // must not race a still-loading valid one.
      const failure = results.find(Boolean);
      if (failure) throw failure;
    });
  };

  // A missing schematic is an error, not a successful scene with zero blocks.
  P.structureTemplate = path => {
    if (!templates.has(path)) throw new Error("Structure not loaded: " + path);
    return templates.get(path);
  };

  // StructureTemplate.placeInWorld
  P.placeStructure = function (world, template) {
    template.blocks.forEach(b => world.setBlock(b.pos[0], b.pos[1], b.pos[2], b.block));
  };
})();
