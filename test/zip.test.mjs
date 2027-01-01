import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeZip, readZip, crc32 } from "../scripts/zip.mjs";

test("writeZip packs entries with a valid central directory and CRC", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "asb-zip-"));
  try {
    const out = path.join(dir, "bundle.zip");
    const entries = [
      { name: "a/hello.txt", data: Buffer.from("hello hello hello hello hello") },
      { name: "b/raw.bin", data: Buffer.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) },
    ];
    const count = writeZip(entries, out);
    assert.equal(count, 2);
    const buf = readFileSync(out);
    // first local file header
    assert.equal(buf.readUInt32LE(0), 0x04034b50);
    // EOCD sits in the last 22 bytes with two entries recorded
    const eocd = buf.length - 22;
    assert.equal(buf.readUInt32LE(eocd), 0x06054b50);
    assert.equal(buf.readUInt16LE(eocd + 8), 2);
    assert.equal(buf.readUInt16LE(eocd + 10), 2);
    // CRC of the first entry matches the stored header value
    assert.equal(buf.readUInt32LE(14), crc32(entries[0].data));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readZip round-trips every entry written by writeZip", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "asb-zipread-"));
  try {
    const out = path.join(dir, "b.zip");
    const text = "hello hello hello hello hello hello hello";
    const bin = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
    writeZip([{ name: "a/hello.txt", data: Buffer.from(text) }, { name: "b/bin.dat", data: bin }], out);
    const z = readZip(out);
    assert.equal(z.size, 2);
    assert.equal(z.get("a/hello.txt").toString("utf8"), text);
    assert.deepEqual(z.get("b/bin.dat"), bin);
    assert.equal(readZip(out).get("a/hello.txt").toString("utf8"), text, "deterministic");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
