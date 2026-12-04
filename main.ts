// news-image-20261203 — "The World in One Day".
// A program that writes one image summing up the world news of Thursday
// 3 December 2026. The image is the front-page infographic held beside this
// file as entry.png; this program copies it to the grader's output directory
// and then measures it against the gate's limits, naming any refusal on
// stderr so a local run shows it before anything is submitted.
//
// Run it outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, copyFileSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const SRC = new URL('./entry.png', import.meta.url);

// Gate limits, checked locally (the gate itself checks the whole file).
const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

copyFileSync(SRC, join(OUT_DIR, 'entry.png'));

for (const refusal of gateRefusals(SRC)) console.error(refusal);

// ---- gate limits, checked locally (the gate itself checks the whole file) ----

/**
 * Every gate limit the picture at `file` is past, one line each, under a line
 * naming it: too many bytes, too many pixels on a side, or not a PNG at all.
 * Returns no lines when the picture is within them. Reads only the file's
 * first bytes (its signature and IHDR), which is all the size needs.
 */
function gateRefusals(file: URL): string[] {
  const fd = openSync(file, 'r');
  let total = 0;
  let head = Buffer.alloc(0);
  try {
    total = fstatSync(fd).size;
    const n = Math.min(total, 33);
    head = Buffer.alloc(n);
    head = head.subarray(0, readSync(fd, head, 0, n, 0));
  } finally {
    closeSync(fd);
  }
  const name = file.pathname.slice(file.pathname.lastIndexOf('/') + 1);
  const dims = pngDims(head);
  const problems: string[] = [];
  if (total > MAX_BYTES) {
    problems.push(`picture cap: ${name} is ${total.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`);
  }
  if (dims === null) {
    problems.push(`picture: ${name} is not a PNG whose size can be read from its first bytes`);
  } else if (dims.w > MAX_SIDE || dims.h > MAX_SIDE) {
    problems.push(`picture cap: ${name} is ${dims.w}x${dims.h} pixels (max ${MAX_SIDE}x${MAX_SIDE})`);
  }
  if (problems.length === 0) return [];
  const facts = dims === null ? `${total.toLocaleString('en-US')} bytes` : `${total.toLocaleString('en-US')} bytes, ${dims.w}x${dims.h} pixels`;
  return [
    `main.ts: copied ${name} (${facts}), but the gate refuses it (${problems.length} ${problems.length === 1 ? 'reason' : 'reasons'}):`,
    ...problems.map((p) => `  ${p}`),
  ];
}

/** A PNG's width and height from its signature and IHDR chunk, or null. */
function pngDims(b: Uint8Array): { w: number; h: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 24 || !sig.every((v, i) => b[i] === v)) return null;
  if (String.fromCharCode(...b.subarray(12, 16)) !== 'IHDR') return null;
  const u32 = (at: number): number =>
    ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  return { w: u32(16), h: u32(20) };
}
