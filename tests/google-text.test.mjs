import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHIRP3_MAX_SENTENCE_BYTES,
  concatMp3Buffers,
  isGoogleSentenceTooLongError,
  prepareGoogleTTSText,
  splitTextIntoGoogleChunks,
  utf8ByteLength,
} from "../lib/tts/google-text.ts";

const PROD_FAILING_120_CHAR_SENTENCE =
  "量子化学计算是材料研究的常用手段，但 Gaussian 16（Linux 版，可在 WSL2 下运行）本体只以命令行方式运行：输入文件靠手写，容易出错；任务靠人工排期，多人共用一台工作站时常出现扎堆和内存超限；算完还要逐个翻输出文件找结果。";

const PROD_FAILING_176_CHAR_TEXT =
  `${PROD_FAILING_120_CHAR_SENTENCE}本作品源于申报者做科研计算时的这些困扰，目标是把「输入编辑—队列执行—结果分析」整条流程装进一个装好即用的软件。`;

describe("google cloud tts text splitting & mp3 concatenation", () => {
  it("leaves short texts unchanged", () => {
    const short = "哈喽大家好！今天来实测一下最新一代高清语音模型，听听效果怎么样。";
    assert.equal(prepareGoogleTTSText(short, { isChirp3HD: true }), short);
    assert.deepEqual(splitTextIntoGoogleChunks(short, { isChirp3HD: true }), [short]);
  });

  it("splits the production failing 120-char Chirp 3 HD sentence within safe UTF-8 byte limits", () => {
    const prepared = prepareGoogleTTSText(PROD_FAILING_120_CHAR_SENTENCE, {
      isChirp3HD: true,
    });
    const lines = prepared.split("\n");
    assert.ok(lines.length >= 2, "Expected long Chinese sentence to be split into multiple lines");
    for (const line of lines) {
      assert.ok(
        utf8ByteLength(line) <= CHIRP3_MAX_SENTENCE_BYTES,
        `Line exceeded ${CHIRP3_MAX_SENTENCE_BYTES} bytes: ${utf8ByteLength(line)} (${line})`
      );
    }
    // Verify no spoken content was lost
    assert.equal(lines.join(""), PROD_FAILING_120_CHAR_SENTENCE);
  });

  it("splits multi-sentence production failing text into safe chunks without losing characters", () => {
    const chunks = splitTextIntoGoogleChunks(PROD_FAILING_176_CHAR_TEXT, {
      isChirp3HD: true,
    });
    assert.ok(chunks.length >= 2);
    for (const chunk of chunks) {
      assert.ok(
        utf8ByteLength(chunk) <= CHIRP3_MAX_SENTENCE_BYTES,
        `Chunk exceeded ${CHIRP3_MAX_SENTENCE_BYTES} bytes: ${utf8ByteLength(chunk)}`
      );
    }
    assert.equal(
      chunks.join("").replace(/\n/g, ""),
      PROD_FAILING_176_CHAR_TEXT
    );
  });

  it("handles punctuation-free long CJK text cleanly on code-point boundaries", () => {
    const noPunct = "量".repeat(120);
    const chunks = splitTextIntoGoogleChunks(noPunct, { isChirp3HD: true });
    assert.ok(chunks.length >= 2);
    for (const chunk of chunks) {
      assert.ok(utf8ByteLength(chunk) <= CHIRP3_MAX_SENTENCE_BYTES);
    }
    assert.equal(chunks.join(""), noPunct);
  });

  it("does not split decimal numbers or dot-joined tokens as sentence endings", () => {
    const text = "Version 2.5 runs on Node.js with pi equal to 3.14159.";
    assert.equal(prepareGoogleTTSText(text, { isChirp3HD: true }), text);
  });

  it("detects Google Cloud TTS sentence-too-long 400 errors accurately", () => {
    const prodError =
      'Google Cloud TTS REST error on google-key-1 (400): {\n  "error": {\n    "code": 400,\n    "message": "This request contains sentences that are too long. Consider splitting up long sentences with sentence ending punctuation e.g. periods. Sentence starting with: \\"⟪量子⧸l\\" is too long.",\n    "status": "INVALID_ARGUMENT"\n  }\n}\n';
    assert.equal(isGoogleSentenceTooLongError(prodError), true);
    assert.equal(
      isGoogleSentenceTooLongError("Google Cloud TTS REST error (429): Quota exceeded"),
      false
    );
  });

  it("concatenates MP3 buffers while stripping intermediate ID3v2/ID3v1 tags", () => {
    // Build fake ID3v2 header (10 bytes header + 4 bytes payload = 14 bytes)
    const id3v2 = Buffer.from([
      0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x04,
      0xaa, 0xbb, 0xcc, 0xdd,
    ]);
    const frame1 = Buffer.from([0xff, 0xfb, 0x90, 0x00, 0x01, 0x02]);
    const frame2 = Buffer.from([0xff, 0xfb, 0x90, 0x00, 0x03, 0x04]);
    const id3v1 = Buffer.alloc(128, 0x00);
    id3v1[0] = 0x54; // 'T'
    id3v1[1] = 0x41; // 'A'
    id3v1[2] = 0x47; // 'G'

    const part1 = Buffer.concat([id3v2, frame1, id3v1]);
    const part2 = Buffer.concat([id3v2, frame2]);

    const merged = concatMp3Buffers([part1, part2]);
    // Keeps leading ID3v2 from part1, strips trailing ID3v1 from part1 and leading ID3v2 from part2
    assert.deepEqual(merged, Buffer.concat([id3v2, frame1, frame2]));
  });
});
