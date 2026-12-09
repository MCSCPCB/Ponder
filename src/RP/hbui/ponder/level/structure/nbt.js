// Named Binary Tag reader: Bedrock structures use little-endian; Java structures use
// big-endian and are usually gzip-compressed. Pure-JS RFC 1951/1952 inflate keeps .nbt
// loading zero-dependency inside Ore UI / Gameface.
(function () {
  const P = window.Ponder;

  // ---- RFC 1951 / 1952 gunzip ----
  const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function buildTree(lengths) {
    let maxBits = 0;
    for (let i = 0; i < lengths.length; i++) if (lengths[i] > maxBits) maxBits = lengths[i];
    const counts = new Int32Array(maxBits + 1);
    for (let i = 0; i < lengths.length; i++) if (lengths[i] > 0) counts[lengths[i]]++;
    const offsets = new Int32Array(maxBits + 1);
    let total = 0;
    for (let b = 1; b <= maxBits; b++) { offsets[b] = total; total += counts[b]; }
    const symbols = new Int32Array(total);
    for (let s = 0; s < lengths.length; s++) if (lengths[s] > 0) symbols[offsets[lengths[s]]++] = s;
    return { counts, symbols, maxBits };
  }

  const FIXED_LIT = (() => {
    const l = new Uint8Array(288);
    for (let i = 0; i <= 143; i++) l[i] = 8;
    for (let i = 144; i <= 255; i++) l[i] = 9;
    for (let i = 256; i <= 279; i++) l[i] = 7;
    for (let i = 280; i <= 287; i++) l[i] = 8;
    return buildTree(l);
  })();
  const FIXED_DIST = (() => {
    const l = new Uint8Array(32);
    l.fill(5);
    return buildTree(l);
  })();

  function inflateRaw(src, start) {
    let bytePos = start, bitBuf = 0, bitCnt = 0;
    const bits = n => {
      while (bitCnt < n) {
        if (bytePos >= src.length) throw new Error("Unexpected end of deflate stream");
        bitBuf |= src[bytePos++] << bitCnt;
        bitCnt += 8;
      }
      const v = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return v;
    };
    const decode = tree => {
      let code = 0, first = 0, index = 0;
      for (let len = 1; len <= tree.maxBits; len++) {
        code |= bits(1);
        const count = tree.counts[len];
        if (code - count < first) return tree.symbols[index + (code - first)];
        index += count;
        first = (first + count) << 1;
        code <<= 1;
      }
      throw new Error("Invalid Huffman code in deflate stream");
    };

    let out = new Uint8Array(Math.max(256, src.length * 4)), outPos = 0;
    const ensure = need => {
      if (outPos + need <= out.length) return;
      let next = out.length * 2;
      while (next < outPos + need) next *= 2;
      const grown = new Uint8Array(next);
      grown.set(out.subarray(0, outPos));
      out = grown;
    };

    let final = 0;
    while (!final) {
      final = bits(1);
      const btype = bits(2);
      if (btype === 0) {
        bitBuf = 0; bitCnt = 0;
        if (bytePos + 4 > src.length) throw new Error("Truncated stored deflate block");
        const len = src[bytePos] | (src[bytePos + 1] << 8);
        const nlen = src[bytePos + 2] | (src[bytePos + 3] << 8);
        if ((len ^ 0xffff) !== nlen) throw new Error("Invalid stored deflate block length");
        bytePos += 4;
        if (bytePos + len > src.length) throw new Error("Truncated stored deflate data");
        ensure(len);
        out.set(src.subarray(bytePos, bytePos + len), outPos);
        bytePos += len;
        outPos += len;
      } else if (btype === 1 || btype === 2) {
        let litTree = FIXED_LIT, distTree = FIXED_DIST;
        if (btype === 2) {
          const hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
          const clLens = new Uint8Array(19);
          for (let i = 0; i < hclen; i++) clLens[CL_ORDER[i]] = bits(3);
          const clTree = buildTree(clLens);
          const lengths = new Uint8Array(hlit + hdist);
          let i = 0;
          while (i < lengths.length) {
            const sym = decode(clTree);
            if (sym < 16) lengths[i++] = sym;
            else {
              let rep = 0, val = 0;
              if (sym === 16) { if (i === 0) throw new Error("Invalid repeat in Huffman table"); val = lengths[i - 1]; rep = 3 + bits(2); }
              else if (sym === 17) rep = 3 + bits(3);
              else rep = 11 + bits(7);
              if (i + rep > lengths.length) throw new Error("Huffman table overflow");
              while (rep--) lengths[i++] = val;
            }
          }
          litTree = buildTree(lengths.subarray(0, hlit));
          distTree = buildTree(lengths.subarray(hlit));
        }
        while (true) {
          const sym = decode(litTree);
          if (sym < 256) {
            ensure(1);
            out[outPos++] = sym;
          } else if (sym === 256) {
            break;
          } else {
            const li = sym - 257;
            if (li >= LEN_BASE.length) throw new Error("Invalid deflate length code: " + sym);
            const length = LEN_BASE[li] + (LEN_EXTRA[li] ? bits(LEN_EXTRA[li]) : 0);
            const di = decode(distTree);
            if (di >= DIST_BASE.length) throw new Error("Invalid deflate distance code: " + di);
            const dist = DIST_BASE[di] + (DIST_EXTRA[di] ? bits(DIST_EXTRA[di]) : 0);
            if (dist > outPos) throw new Error("Deflate back-reference out of range");
            ensure(length);
            for (let k = 0; k < length; k++) out[outPos + k] = out[outPos - dist + k];
            outPos += length;
          }
        }
      } else {
        throw new Error("Invalid deflate block type: " + btype);
      }
    }
    return out.buffer.slice(0, outPos);
  }

  function gunzip(buffer) {
    const u8 = new Uint8Array(buffer);
    if (u8.length < 18 || u8[0] !== 0x1f || u8[1] !== 0x8b) return buffer;
    if (u8[2] !== 8) throw new Error("Unsupported gzip compression method: " + u8[2]);
    const flg = u8[3];
    let pos = 10;
    if (flg & 4) { const xlen = u8[pos] | (u8[pos + 1] << 8); pos += 2 + xlen; }
    if (flg & 8) { while (pos < u8.length && u8[pos] !== 0) pos++; pos++; }
    if (flg & 16) { while (pos < u8.length && u8[pos] !== 0) pos++; pos++; }
    if (flg & 2) pos += 2;
    if (pos >= u8.length) throw new Error("Truncated gzip header");
    return inflateRaw(u8, pos);
  }

  function isGzip(buffer) {
    const u8 = new Uint8Array(buffer);
    return u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  }

  function read(buffer, littleEndian) {
    if (littleEndian === undefined) littleEndian = true;
    if (isGzip(buffer)) buffer = gunzip(buffer);
    // Gameface does not provide every browser API. Decode NBT strings without TextDecoder;
    // Java's modified UTF-8 also permits encoded NUL and UTF-16 surrogate code units.
    const view = new DataView(buffer);
    let at = 0;
    const u8 = () => view.getUint8(at++);
    const i16 = () => { const v = view.getInt16(at, littleEndian); at += 2; return v; };
    const i32 = () => { const v = view.getInt32(at, littleEndian); at += 4; return v; };
    const string = () => {
      const n = view.getUint16(at, littleEndian);
      at += 2;
      const end = at + n;
      if (end > view.byteLength) throw new RangeError("Truncated NBT string at " + at);
      let s = "";
      const continuation = () => {
        if (at >= end) throw new Error("Truncated NBT UTF-8 sequence");
        const b = u8();
        if ((b & 0xc0) !== 0x80) throw new Error("Invalid NBT UTF-8 continuation");
        return b & 0x3f;
      };
      while (at < end) {
        const b = u8();
        let code;
        if (b < 0x80) code = b;
        else if ((b & 0xe0) === 0xc0) {
          code = ((b & 0x1f) << 6) | continuation();
          if (code < 0x80 && !(b === 0xc0 && code === 0)) throw new Error("Invalid NBT UTF-8 sequence");
        } else if ((b & 0xf0) === 0xe0) {
          code = ((b & 0x0f) << 12) | (continuation() << 6) | continuation();
          if (code < 0x800) throw new Error("Invalid NBT UTF-8 sequence");
        } else if ((b & 0xf8) === 0xf0) {
          code = ((b & 7) << 18) | (continuation() << 12) | (continuation() << 6) | continuation();
          if (code < 0x10000 || code > 0x10ffff) throw new Error("Invalid NBT UTF-8 sequence");
        } else throw new Error("Invalid NBT UTF-8 lead byte");
        if (code <= 0xffff) s += String.fromCharCode(code);
        else { code -= 0x10000; s += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff)); }
      }
      return s;
    };
    const array = (n, next) => { if (!Number.isInteger(n) || n < 0 || n > view.byteLength - at) throw new RangeError("Invalid NBT array length at " + at); const a = new Array(n); for (let i = 0; i < n; i++) a[i] = next(); return a; };
    // Longs come back as numbers; positions and palettes never need more than 53 bits.
    const payload = type => {
      switch (type) {
        case 1: return view.getInt8(at++);
        case 2: return i16();
        case 3: return i32();
        case 4: { const a = i32(), b = i32(), hi = littleEndian ? b : a, lo = littleEndian ? a : b; return hi * 4294967296 + (lo >>> 0); }
        case 5: { const v = view.getFloat32(at, littleEndian); at += 4; return v; }
        case 6: { const v = view.getFloat64(at, littleEndian); at += 8; return v; }
        case 7: return array(i32(), () => view.getInt8(at++));
        case 8: return string();
        case 9: { const t = u8(); return array(i32(), () => payload(t)); }
        case 10: {
          const out = {};
          for (let t = u8(); t !== 0; t = u8()) { const name = string(); out[name] = payload(t); }
          return out;
        }
        case 11: return array(i32(), i32);
        case 12: return array(i32(), () => payload(4));
      }
      throw new Error("NBT tag type " + type + " at " + at);
    };
    const type = u8();
    if (type !== 10) throw new Error("NBT root must be a compound, got tag " + type);
    string(); // root name
    return payload(type);
  }

  P.NBT = { read, gunzip, isGzip };
})();
