/**
 * Pure text-segmentation & MP3 concatenation helpers for Google Cloud TTS.
 *
 * Google Cloud TTS (especially Chirp 3: HD on CJK languages) enforces a strict
 * per-sentence length limit and returns HTTP 400 INVALID_ARGUMENT:
 *   "This request contains sentences that are too long. Consider splitting up
 *    long sentences with sentence ending punctuation e.g. periods."
 *
 * Notice that Chinese/Japanese clauses separated only by `，` / `；` / `：`
 * without `。` / `！` / `？` / `\n` can easily exceed ~200 UTF-8 bytes and fail
 * on Chirp 3: HD even when the total request is only ~120 characters.
 */

const textEncoder = new TextEncoder();

export const CHIRP3_MAX_SENTENCE_BYTES = 180;
export const STANDARD_GOOGLE_MAX_SENTENCE_BYTES = 380;

export function utf8ByteLength(str: string): number {
  return textEncoder.encode(str).byteLength;
}

/**
 * Detects Google Cloud TTS 400 errors caused by overly long sentences.
 */
export function isGoogleSentenceTooLongError(message: string): boolean {
  return /sentences?\s+(that\s+are\s+)?too\s+long/i.test(message);
}

/**
 * Splits a string into segments where each segment ends right after a matched
 * delimiter (preserving punctuation on the left segment).
 */
function splitKeepingDelimiter(text: string, delimiterRegex: RegExp): string[] {
  const parts: string[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(delimiterRegex)) {
    const idx = match.index ?? 0;
    const end = idx + match[0].length;
    const seg = text.slice(lastIndex, end).trim();
    if (seg) parts.push(seg);
    lastIndex = end;
  }

  const tail = text.slice(lastIndex).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Hard-splits a single oversized token (with no punctuation or spaces) into
 * pieces whose UTF-8 byte length does not exceed `maxBytes`, respecting
 * Unicode code point boundaries (`for...of`).
 */
function splitByMaxBytes(text: string, maxBytes: number): string[] {
  const pieces: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const ch of text) {
    const chBytes = utf8ByteLength(ch);
    if (current && currentBytes + chBytes > maxBytes) {
      pieces.push(current.trim());
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.trim()) {
    pieces.push(current.trim());
  }
  return pieces;
}

/**
 * Greedily merges small adjacent segments so each resulting piece stays within
 * `maxBytes` UTF-8 bytes, preserving natural phrasing without over-fragmenting.
 */
function packSegments(
  segments: string[],
  maxBytes: number,
  joiner = ""
): string[] {
  const packed: string[] = [];
  let current = "";

  for (const seg of segments) {
    const clean = seg.trim();
    if (!clean) continue;

    if (!current) {
      current = clean;
      continue;
    }

    const candidate = joiner ? `${current}${joiner}${clean}` : `${current}${clean}`;
    if (utf8ByteLength(candidate) <= maxBytes) {
      current = candidate;
    } else {
      packed.push(current);
      current = clean;
    }
  }

  if (current) packed.push(current);
  return packed;
}

/**
 * Recursively breaks a single overly long sentence into natural sub-clauses,
 * each <= `maxBytes` UTF-8 bytes, preferring stronger pauses first:
 *   1. Semicolons & colons (`；`, `;`, `：`, `:`)
 *   2. Commas, enumeration commas & dashes (`，`, `,`, `、`, `—`, `–`)
 *   3. Closing brackets/quotes (`）`, `)`, `】`, `]`, `」`, `》`)
 *   4. Whitespace
 *   5. Code-point boundary fallback
 */
function breakLongSentence(sentence: string, maxBytes: number): string[] {
  const trimmed = sentence.trim();
  if (!trimmed) return [];
  if (utf8ByteLength(trimmed) <= maxBytes) return [trimmed];

  const splitStages: RegExp[] = [
    /[；;：:]+/g,
    /[，,、—–]+/g,
    /[）)】\]」』》]+/g,
    /\s+/g,
  ];

  for (const regex of splitStages) {
    const rawParts = splitKeepingDelimiter(trimmed, regex);
    if (rawParts.length <= 1) continue;

    const refined: string[] = [];
    for (const part of rawParts) {
      if (utf8ByteLength(part) <= maxBytes) {
        refined.push(part);
      } else {
        // Recurse on still-oversized sub-clauses using remaining/finer delimiters
        const nextStageIdx = splitStages.indexOf(regex) + 1;
        if (nextStageIdx < splitStages.length) {
          refined.push(...breakWithStages(part, maxBytes, splitStages.slice(nextStageIdx)));
        } else {
          refined.push(...splitByMaxBytes(part, maxBytes));
        }
      }
    }

    return packSegments(refined, maxBytes, regex.source === "\\s+" ? " " : "");
  }

  return splitByMaxBytes(trimmed, maxBytes);
}

function breakWithStages(
  text: string,
  maxBytes: number,
  stages: RegExp[]
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (utf8ByteLength(trimmed) <= maxBytes) return [trimmed];

  for (let i = 0; i < stages.length; i++) {
    const regex = stages[i];
    const rawParts = splitKeepingDelimiter(trimmed, regex);
    if (rawParts.length <= 1) continue;

    const refined: string[] = [];
    for (const part of rawParts) {
      if (utf8ByteLength(part) <= maxBytes) {
        refined.push(part);
      } else if (i + 1 < stages.length) {
        refined.push(...breakWithStages(part, maxBytes, stages.slice(i + 1)));
      } else {
        refined.push(...splitByMaxBytes(part, maxBytes));
      }
    }

    return packSegments(refined, maxBytes, regex.source === "\\s+" ? " " : "");
  }

  return splitByMaxBytes(trimmed, maxBytes);
}

/**
 * Splits text into top-level sentences using sentence-ending punctuation
 * (`。`, `！`, `？`, `.`, `!`, `?`, `\n`) without breaking decimal numbers
 * (e.g. `3.14`) or dot-joined identifiers (e.g. `Node.js`).
 */
function splitIntoSentences(text: string): string[] {
  return splitKeepingDelimiter(
    text,
    /(?:[。！？\n]+|(?<!\d)[.!?]+(?=\s|$|[)"'”’】》」』]))/g
  );
}

/**
 * Breaks any overly long sentence into safe sub-lines (`<= maxSentenceBytes`
 * UTF-8 bytes) joined by `\n`. Short texts that already satisfy the limit are
 * returned unchanged.
 */
export function prepareGoogleTTSText(
  text: string,
  options: { isChirp3HD: boolean; maxSentenceBytes?: number }
): string {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const maxSentenceBytes =
    options.maxSentenceBytes ??
    (options.isChirp3HD
      ? CHIRP3_MAX_SENTENCE_BYTES
      : STANDARD_GOOGLE_MAX_SENTENCE_BYTES);

  const sentences = splitIntoSentences(trimmed);
  const needsSplit = sentences.some(
    (s) => utf8ByteLength(s) > maxSentenceBytes
  );
  if (!needsSplit) {
    return trimmed;
  }

  const lines: string[] = [];
  for (const sentence of sentences) {
    lines.push(...breakLongSentence(sentence, maxSentenceBytes));
  }
  return lines.join("\n");
}

/**
 * Splits text into independent synthesis chunks where every chunk is guaranteed
 * to be `<= maxChunkBytes` UTF-8 bytes (and every sentence within it is safe).
 * Used as an automatic fallback if Google Cloud TTS still returns HTTP 400
 * "This request contains sentences that are too long" on a single-shot request.
 */
export function splitTextIntoGoogleChunks(
  text: string,
  options: { isChirp3HD: boolean; maxChunkBytes?: number }
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const maxChunkBytes =
    options.maxChunkBytes ??
    (options.isChirp3HD
      ? CHIRP3_MAX_SENTENCE_BYTES
      : STANDARD_GOOGLE_MAX_SENTENCE_BYTES);

  if (utf8ByteLength(trimmed) <= maxChunkBytes) {
    return [trimmed];
  }

  const sentences = splitIntoSentences(trimmed);
  const safeSegments: string[] = [];

  for (const sentence of sentences) {
    safeSegments.push(...breakLongSentence(sentence, maxChunkBytes));
  }

  return packSegments(safeSegments, maxChunkBytes, "\n");
}

/**
 * Computes the byte offset past a leading ID3v2 header (if present).
 */
function getId3v2HeaderLength(buf: Buffer): number {
  if (
    buf.length >= 10 &&
    buf[0] === 0x49 && // 'I'
    buf[1] === 0x44 && // 'D'
    buf[2] === 0x33 // '3'
  ) {
    const flags = buf[5];
    const size =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    const hasFooter = (flags & 0x10) !== 0;
    const total = 10 + size + (hasFooter ? 10 : 0);
    return Math.min(total, buf.length);
  }
  return 0;
}

/**
 * Returns `buf` without a trailing 128-byte ID3v1 tag (`TAG...`), if present.
 */
function stripTrailingId3v1(buf: Buffer): Buffer {
  if (
    buf.length >= 128 &&
    buf[buf.length - 128] === 0x54 && // 'T'
    buf[buf.length - 127] === 0x41 && // 'A'
    buf[buf.length - 126] === 0x47 // 'G'
  ) {
    return buf.subarray(0, buf.length - 128);
  }
  return buf;
}

/**
 * Concatenates multiple MP3 buffers produced with the same Google Cloud TTS
 * voice and audioConfig, stripping intermediate ID3v2/ID3v1 metadata frames.
 */
export function concatMp3Buffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) return Buffer.alloc(0);
  if (buffers.length === 1) return buffers[0];

  const slices = buffers.map((buf, idx) => {
    const start = idx === 0 ? 0 : getId3v2HeaderLength(buf);
    const sliced = start > 0 ? buf.subarray(start) : buf;
    return idx < buffers.length - 1 ? stripTrailingId3v1(sliced) : sliced;
  });

  return Buffer.concat(slices);
}
