// Ivy IBAN — bulk IBAN checksum validator, one byte-level pass.
//
// Reads the single /input/<id>.in file (MAKEFUN_INPUT_DIR under the local
// process driver), writes one answer per input line to /output/<id>.out.
// Per line: strip U+0020 spaces, upper-case a-z, require ^[A-Z]{2}\d{2}[A-Z0-9]+$
// and length 15..34, then the rotated number (first 4 chars moved to the end,
// letters as 10..35) must be 1 mod 97. Anything else is INVALID; when the
// first two stripped characters are not both ASCII letters the code is XX.
//
// Speed notes: no regex, no BigInt, no per-line strings. Two 256-entry tables
// classify each byte (value + decimal multiplier; 0 multiplier = not
// alphanumeric). Each line is parsed in phases (country letters, check
// digits, body) so the hot body loop carries no position checks. The
// remainder accumulates in a plain number, reduced mod 97 only when large.
// Once a line's answer is known to be INVALID the rest of the line is
// skipped with Buffer.indexOf (memchr in C).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const VAL = new Int16Array(256); // digit 0..9, letter 10..35
const MULT = new Uint8Array(256); // 10 digit, 100 letter, 0 other
for (let c = 48; c <= 57; c++) { VAL[c] = c - 48; MULT[c] = 10; }
for (let c = 65; c <= 90; c++) { VAL[c] = c - 55; MULT[c] = 100; }
for (let c = 97; c <= 122; c++) { VAL[c] = c - 87; MULT[c] = 100; }

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

// Worst case output is 11 bytes per input line and every line is at least
// 1 input byte (its LF), so 11 bytes per input byte always fits.
const out = Buffer.allocUnsafe(11 * n + 11);
let op = 0;
let i = 0;

while (i < n) {
  let cc0 = 88; // 'X'
  let cc1 = 88;
  let head = 0; // first 4 chars as a 6-digit number, appended at line end
  let rem = 0; // running value over body characters (position 4 on)
  let body = 0; // body characters seen; total length = 4 + body
  let bad = 0;
  let done = 0; // line already ended by LF/EOF inside a phase

  // Phase 1: two leading letters (spaces skipped).
  for (let k = 0; k < 2 && !bad && !done; k++) {
    for (;;) {
      if (i >= n) { done = 1; break; }
      const b = buf[i++];
      if (b === 10) { done = 1; break; }
      if (b === 32) continue;
      if (MULT[b] !== 100) { bad = 1; break; }
      if (k === 0) cc0 = b & ~32; else cc1 = b & ~32;
      head = head * 100 + VAL[b];
      break;
    }
    if (bad || done) { cc0 = 88; cc1 = 88; }
  }

  // Phase 2: two check digits.
  for (let k = 0; k < 2 && !bad && !done; k++) {
    for (;;) {
      if (i >= n) { done = 1; break; }
      const b = buf[i++];
      if (b === 10) { done = 1; break; }
      if (b === 32) continue;
      if (MULT[b] !== 10) { bad = 1; break; }
      head = head * 10 + VAL[b];
      break;
    }
  }

  // Phase 3: body, alphanumeric only, at most 30 chars (total <= 34).
  while (!bad && !done) {
    if (i >= n) break;
    const b = buf[i++];
    if (b === 10) break;
    if (b === 32) continue;
    const m = MULT[b];
    if (m === 0) { bad = 1; break; }
    rem = rem * m + VAL[b];
    if (rem > 1e12) rem %= 97;
    if (++body > 30) { bad = 1; break; }
  }

  if (bad) {
    // Answer is fixed; skip to just past this line's LF.
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
  }

  // Valid: pattern held, length 15..34 (body 11..30), rotated number 1 mod 97.
  const valid = !bad && body >= 11 && ((rem % 97) * 1000000 + head) % 97 === 1;

  out[op++] = cc0;
  out[op++] = cc1;
  out[op++] = 32;
  if (valid) {
    out[op++] = 86; out[op++] = 65; out[op++] = 76; out[op++] = 73; out[op++] = 68;
  } else {
    out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
    out[op++] = 76; out[op++] = 73; out[op++] = 68;
  }
  out[op++] = 10;
}

writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), out.subarray(0, op));
