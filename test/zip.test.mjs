import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeZip, crc32 } from "../scripts/zip.mjs";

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
