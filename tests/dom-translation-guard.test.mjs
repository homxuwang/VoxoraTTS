import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import { installDomTranslationGuard } from "../lib/dom-translation-guard.ts";

/**
 * Minimal DOM Node implementation that faithfully mirrors the browser's
 * `NotFoundError` semantics for `insertBefore` and `removeChild`.
 */
class FakeNode {
  constructor(nodeName, textContent = "") {
    this.nodeName = nodeName;
    this.textContent = textContent;
    this.parentNode = null;
    this.childNodes = [];
  }

  contains(target) {
    let cursor = target;
    while (cursor) {
      if (cursor === this) return true;
      cursor = cursor.parentNode;
    }
    return false;
  }

  appendChild(child) {
    return this.insertBefore(child, null);
  }

  insertBefore(newNode, referenceNode) {
    if (referenceNode && referenceNode.parentNode !== this) {
      const err = new Error(
        "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node."
      );
      err.name = "NotFoundError";
      throw err;
    }
    if (newNode.parentNode) {
      newNode.parentNode.removeChild(newNode);
    }
    newNode.parentNode = this;
    if (!referenceNode) {
      this.childNodes.push(newNode);
    } else {
      const idx = this.childNodes.indexOf(referenceNode);
      this.childNodes.splice(idx, 0, newNode);
    }
    return newNode;
  }

  removeChild(child) {
    if (!child || child.parentNode !== this) {
      const err = new Error(
        "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node."
      );
      err.name = "NotFoundError";
      throw err;
    }
    const idx = this.childNodes.indexOf(child);
    if (idx !== -1) {
      this.childNodes.splice(idx, 1);
    }
    child.parentNode = null;
    return child;
  }
}

describe("dom-translation-guard", () => {
  const prevWindow = globalThis.window;
  const prevNode = globalThis.Node;

  beforeEach(() => {
    globalThis.window = {};
    globalThis.Node = FakeNode;
  });

  afterEach(() => {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
    if (prevNode === undefined) {
      delete globalThis.Node;
    } else {
      globalThis.Node = prevNode;
    }
  });

  it("handles insertBefore when Google Translate wraps reference text node in nested <font> tags", () => {
    installDomTranslationGuard();

    // Original React structure: <span><svg id="cpu" />重磅上新</span>
    const badgeSpan = new FakeNode("SPAN");
    const cpuIcon = new FakeNode("SVG", "cpu");
    const textNode = new FakeNode("#text", "重磅上新");
    badgeSpan.appendChild(cpuIcon);
    badgeSpan.appendChild(textNode);

    // Chrome Translate (zh-CN -> zh-TW) wraps the bare text node in <font><font>...</font></font>
    const outerFont = new FakeNode("FONT");
    const innerFont = new FakeNode("FONT");
    badgeSpan.removeChild(textNode);
    innerFont.appendChild(textNode);
    outerFont.appendChild(innerFont);
    badgeSpan.appendChild(outerFont);

    // 6.5s later, banner rotates: React removes <Cpu /> and inserts <Sparkles /> before textNode
    badgeSpan.removeChild(cpuIcon);
    const sparklesIcon = new FakeNode("SVG", "sparkles");

    assert.doesNotThrow(() => {
      badgeSpan.insertBefore(sparklesIcon, textNode);
    });

    // <Sparkles /> should be inserted right before the outer <font> wrapper
    assert.deepEqual(badgeSpan.childNodes, [sparklesIcon, outerFont]);
    assert.equal(sparklesIcon.parentNode, badgeSpan);
  });

  it("falls back to appending when referenceNode is completely detached from parent", () => {
    installDomTranslationGuard();

    const parent = new FakeNode("DIV");
    const existing = new FakeNode("SPAN", "existing");
    parent.appendChild(existing);

    const detachedRef = new FakeNode("#text", "gone");
    const newChild = new FakeNode("SPAN", "new");

    assert.doesNotThrow(() => {
      parent.insertBefore(newChild, detachedRef);
    });

    assert.deepEqual(parent.childNodes, [existing, newChild]);
  });

  it("handles removeChild when text node was wrapped in <font> and prunes empty <font> wrappers", () => {
    installDomTranslationGuard();

    const container = new FakeNode("BUTTON");
    const outerFont = new FakeNode("FONT");
    const innerFont = new FakeNode("FONT");
    const textNode = new FakeNode("#text", "生成語音");

    innerFont.appendChild(textNode);
    outerFont.appendChild(innerFont);
    container.appendChild(outerFont);

    assert.doesNotThrow(() => {
      const removed = container.removeChild(textNode);
      assert.equal(removed, textNode);
    });

    assert.equal(textNode.parentNode, null);
    assert.deepEqual(container.childNodes, []);
  });

  it("ignores removeChild safely when child was already detached", () => {
    installDomTranslationGuard();

    const parent = new FakeNode("DIV");
    const orphan = new FakeNode("SPAN");

    const result = parent.removeChild(orphan);
    assert.equal(result, orphan);
  });

  it("is idempotent across repeated install calls", () => {
    installDomTranslationGuard();
    const firstInsertBefore = FakeNode.prototype.insertBefore;
    const firstRemoveChild = FakeNode.prototype.removeChild;

    installDomTranslationGuard();
    assert.equal(FakeNode.prototype.insertBefore, firstInsertBefore);
    assert.equal(FakeNode.prototype.removeChild, firstRemoveChild);
  });
});
