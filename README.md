# Ivy IBAN — Fastest Bulk IBAN Checksum Validator

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/xclouds8/ivy-iban-validator-dec17/rank.svg)](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/xclouds8/ivy-iban-validator-dec17/reward.svg)](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Entry for the [make.fun Fastest Bulk IBAN Checksum Validator in Node](https://make.fun/c/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) bounty: validate ~100k IBAN candidates per test, least CPU time wins.

## Approach

One byte-level pass over the input buffer, no regex, no BigInt, no per-line strings:

- Two 256-entry tables classify each byte (value 0–35 + decimal multiplier 10/100; 0 = not alphanumeric, which also rejects punctuation and non-ASCII bytes).
- Each line is parsed in phases — two country letters, two check digits, then the body — so the hot body loop carries no position checks. Spaces are skipped as they come; lower-case letters map through the same table.
- The mod-97 remainder accumulates in a plain number (`rem = rem * mult + value`) and is reduced only when it passes 1e12, far inside exact-integer range. The first four characters are folded in at line end as one 6-digit number.
- Once a line is known INVALID (bad character, letter in the check digits, length over 34, fewer than two leading letters), the rest of the line is skipped with `Buffer.indexOf` (memchr).
- Answers are written byte by byte into one preallocated buffer and flushed with a single `writeFileSync`.

## Run

`node main.ts` (Node 22.18+). Reads the single file in `/input` (`MAKEFUN_INPUT_DIR` under the local process driver), writes `/output/<id>.out`, one `CC VALID` / `CC INVALID` / `XX INVALID` line per input line.

## License

MIT.
