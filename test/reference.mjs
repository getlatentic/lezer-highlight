// The range walk as published in @lezer/highlight 1.2.5, rebuilt on the public
// API so that it reads the same highlighting rules as the build under test.
// (Importing the published package instead would load a second
// `ruleNodeProp`, under which the grammars' rules are invisible, and every
// comparison would pass on two empty outputs.)
//
// `enterChildren` is the one point of variation: the published walk enters
// with `firstChild()`; the tests also run a deliberately wrong entry to prove
// that a comparison can fail.

import {NodeProp} from "@lezer/common"
import {getStyleTags} from "../dist/index.js"

export const publishedEntry = (cursor) => cursor.firstChild()

export function referenceHighlightTree(tree, highlighter, putStyle, from = 0, to = tree.length,
                                       enterChildren = publishedEntry) {
  let highlighters = Array.isArray(highlighter) ? highlighter : [highlighter]
  let builder = new ReferenceBuilder(from, highlighters, putStyle, enterChildren)
  builder.highlightRange(tree.cursor(), from, to, "", highlighters)
  builder.flush(to)
}

function highlightTags(highlighters, tags) {
  let result = null
  for (let highlighter of highlighters) {
    let value = highlighter.style(tags)
    if (value) result = result ? result + " " + value : value
  }
  return result
}

class ReferenceBuilder {
  constructor(at, highlighters, span, enterChildren) {
    this.at = at
    this.class = ""
    this.highlighters = highlighters
    this.span = span
    this.enterChildren = enterChildren
  }

  startSpan(at, cls) {
    if (cls != this.class) {
      this.flush(at)
      if (at > this.at) this.at = at
      this.class = cls
    }
  }

  flush(to) {
    if (to > this.at && this.class) this.span(this.at, to, this.class)
  }

  highlightRange(cursor, from, to, inheritedClass, highlighters) {
    let {type, from: start, to: end} = cursor
    if (start >= to || end <= from) return
    if (type.isTop) highlighters = this.highlighters.filter(h => !h.scope || h.scope(type))

    let cls = inheritedClass
    let rule = getStyleTags(cursor) || {tags: [], opaque: false, inherit: false}
    let tagCls = highlightTags(highlighters, rule.tags)
    if (tagCls) {
      if (cls) cls += " "
      cls += tagCls
      if (rule.inherit) inheritedClass += (inheritedClass ? " " : "") + tagCls
    }

    this.startSpan(Math.max(from, start), cls)
    if (rule.opaque) return

    let mounted = cursor.tree && cursor.tree.prop(NodeProp.mounted)
    if (mounted && mounted.overlay) {
      let inner = cursor.node.enter(mounted.overlay[0].from + start, 1)
      let innerHighlighters = this.highlighters.filter(h => !h.scope || h.scope(mounted.tree.type))
      let hasChild = this.enterChildren(cursor, from)
      for (let i = 0, pos = start;; i++) {
        let next = i < mounted.overlay.length ? mounted.overlay[i] : null
        let nextPos = next ? next.from + start : end
        let rangeFrom = Math.max(from, pos), rangeTo = Math.min(to, nextPos)
        if (rangeFrom < rangeTo && hasChild) {
          while (cursor.from < rangeTo) {
            this.highlightRange(cursor, rangeFrom, rangeTo, inheritedClass, highlighters)
            this.startSpan(Math.min(rangeTo, cursor.to), cls)
            if (cursor.to >= nextPos || !cursor.nextSibling()) break
          }
        }
        if (!next || nextPos > to) break
        pos = next.to + start
        if (pos > from) {
          this.highlightRange(inner.cursor(), Math.max(from, next.from + start), Math.min(to, pos),
                              "", innerHighlighters)
          this.startSpan(Math.min(to, pos), cls)
        }
      }
      if (hasChild) cursor.parent()
    } else if (this.enterChildren(cursor, from)) {
      if (mounted) inheritedClass = ""
      do {
        if (cursor.to <= from) continue
        if (cursor.from >= to) break
        this.highlightRange(cursor, from, to, inheritedClass, highlighters)
        this.startSpan(Math.min(to, cursor.to), cls)
      } while (cursor.nextSibling())
      cursor.parent()
    }
  }
}
