const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const zlib = require("node:zlib");

const context = vm.createContext({ window: { Ponder: {} } });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/RP/hbui/ponder/level/structure/nbt.js"), "utf8"), context);
const NBT = context.window.Ponder.NBT;
const bufferOf = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

function stringTag(bytes, littleEndian = false) {
  const length = Buffer.alloc(2);
  length[littleEndian ? "writeUInt16LE" : "writeUInt16BE"](bytes.length);
  return Buffer.concat([Buffer.from([10, 0, 0, 8, littleEndian ? 1 : 0, littleEndian ? 0 : 1, 115]), length, bytes, Buffer.from([0])]);
}

test("NBT strings decode standard UTF-8 in both byte orders without browser APIs", () => {
  const expected = "Java 结构 Chest 箱子\u0000 café 😀";
  for (const littleEndian of [false, true]) {
    const raw = stringTag(Buffer.from(expected), littleEndian);
    assert.equal(NBT.read(bufferOf(raw), littleEndian).s, expected);
    assert.equal(NBT.read(bufferOf(zlib.gzipSync(raw)), littleEndian).s, expected);
  }
});

test("Java modified UTF-8 preserves encoded NUL and supplementary characters", () => {
  const raw = stringTag(Buffer.from([0xc0, 0x80, 0xed, 0xa0, 0xbd, 0xed, 0xb8, 0x80, ...Buffer.from(" Java 箱子")]));
  assert.equal(NBT.read(bufferOf(raw), false).s, "\u0000😀 Java 箱子");
});

test("malformed NBT roots, UTF-8 and truncated strings fail explicitly", () => {
  assert.throws(() => NBT.read(bufferOf(Buffer.from([1, 0, 0, 0])), false), /compound/i);
  for (const bytes of [[0xe4, 0xb8], [0xc1, 0x81], [0xe4, 0x20, 0xad], [0xf4, 0x90, 0x80, 0x80]]) {
    assert.throws(() => NBT.read(bufferOf(stringTag(Buffer.from(bytes))), false), /UTF-8/);
  }
  const raw = stringTag(Buffer.from("blocks"));
  assert.throws(() => NBT.read(bufferOf(raw.subarray(0, -3)), false), /Truncated NBT string/);
});
