"use client";

const GUARD_INSTALLED_KEY = "__voxora_dom_translation_guard_v1__";

declare global {
  interface Window {
    [GUARD_INSTALLED_KEY]?: boolean;
  }
}

/**
 * Protects React's DOM reconciliation (`Node.prototype.removeChild` and
 * `Node.prototype.insertBefore`) against third-party DOM mutations caused by
 * browser translators (such as Chrome / Google Translate translating zh-CN to
 * zh-TW) and browser extensions that wrap bare text nodes in `<font>` tags.
 *
 * Without this guard, when a translated page re-renders a component that swaps
 * an element before a text node (e.g. rotating announcement banner icons or
 * button loading spinners), React calls `insertBefore(newNode, textNode)` on
 * the original parent and throws:
 *   `NotFoundError: Failed to execute 'insertBefore' on 'Node': The node
 *    before which the new node is to be inserted is not a child of this node.`
 *
 * Ref: https://github.com/facebook/react/issues/11538
 */
export function installDomTranslationGuard(): void {
  if (typeof window === "undefined" || typeof Node === "undefined") {
    return;
  }
  if (window[GUARD_INSTALLED_KEY]) {
    return;
  }
  window[GUARD_INSTALLED_KEY] = true;

  const originalRemoveChild = Node.prototype.removeChild;
  const originalInsertBefore = Node.prototype.insertBefore;

  Node.prototype.removeChild = function patchedRemoveChild<T extends Node>(
    child: T
  ): T {
    if (child && child.parentNode !== this) {
      // If a translator wrapped `child` inside a descendant (e.g. <font>),
      // detach it from its actual parent and prune empty <font> wrappers so
      // stale text does not remain visible.
      if (child.parentNode && this.contains(child)) {
        try {
          const actualParent = child.parentNode;
          originalRemoveChild.call(actualParent, child);

          let wrapper: Node | null = actualParent;
          while (
            wrapper &&
            wrapper !== this &&
            wrapper.nodeName === "FONT" &&
            wrapper.childNodes.length === 0 &&
            wrapper.parentNode
          ) {
            const nextParent: Node = wrapper.parentNode;
            originalRemoveChild.call(nextParent, wrapper);
            wrapper = nextParent;
          }
        } catch {
          // Ignore if already detached concurrently
        }
      }
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  Node.prototype.insertBefore = function patchedInsertBefore<T extends Node>(
    newNode: T,
    referenceNode: Node | null
  ): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      // Walk up from `referenceNode` to find the wrapper element (such as
      // Google Translate's `<font>`) that is a direct child of `this`, so
      // `newNode` is still inserted in the exact intended DOM position.
      let directChild: Node | null = referenceNode.parentNode;
      while (directChild && directChild.parentNode !== this) {
        directChild = directChild.parentNode;
      }
      if (directChild && directChild.parentNode === this) {
        return originalInsertBefore.call(this, newNode, directChild) as T;
      }

      // If `referenceNode` is no longer inside `this` at all, append `newNode`
      // instead of throwing NotFoundError and crashing the React tree.
      try {
        return originalInsertBefore.call(this, newNode, null) as T;
      } catch {
        return newNode;
      }
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}
