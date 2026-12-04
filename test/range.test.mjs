// Highlighting a range must produce exactly the spans the published walk
// produces, for every kind of tree the walk handles: plain trees, balanced
// anonymous wrappers over long runs of siblings, zero-length nodes, overlay
// mounts with several gaps, and mounts without an overlay.

import {test} from "node:test"
import assert from "node:assert/strict"
import {IterMode, NodeProp} from "@lezer/common"
import {highlightTree} from "../dist/index.js"
import {referenceHighlightTree} from "./reference.mjs"
import {grammars, highlighters, javascriptDocument, markdownDocument, random, seedFor} from "./fixtures.mjs"

function spans(walk, tree, from, to, enter) {
  let out = []
  walk(tree, highlighters, (f, t, c) => out.push([f, t, c]), from, to, enter)
  return out
}

function assertSameAsPublished(tree, from, to) {
  assert.deepEqual(spans(highlightTree, tree, from, to), spans(referenceHighlightTree, tree, from, to),
                   `range ${from}-${to}`)
}

function treeFacts(tree) {
  let facts = {anonymous: 0, zeroLength: 0, overlayMounts: 0, plainMounts: 0}
  tree.iterate({
    mode: IterMode.IncludeAnonymous | IterMode.IgnoreMounts,
    enter(node) {
      if (node.type.isAnonymous) facts.anonymous++
      if (node.from == node.to && !node.type.isTop) facts.zeroLength++
      let mounted = node.tree && node.tree.prop(NodeProp.mounted)
      if (mounted) mounted.overlay ? facts.overlayMounts++ : facts.plainMounts++
    },
  })
  return facts
}

function classesOf(tree) {
  return new Set(spans(highlightTree, tree, 0, tree.length).flatMap(s => s[2].split(" ")))
}

const small = {
  javascript: javascriptDocument(6, 3),
  cssOverlay: "let a = `.x { color: red; margin: ${m}px; } .y { top: ${t}px }`; b",
  cssMount: "let a = `.x { color: red }`; let = ; c",
  markdown: "# T\n\nA *b* `c`\n\n```js\nlet q = 1 // z\n```\n\n```css\n.k { color: blue }\n```\n",
}

const large = {
  javascript: javascriptDocument(3000, 7),
  cssOverlay: javascriptDocument(3000, 11),
  cssMount: javascriptDocument(3000, 13),
  markdown: markdownDocument(3000, 17),
}

for (let [name, grammar] of Object.entries(grammars)) {
  test(`${name}: the documents exercise what the walk handles`, () => {
    let facts = treeFacts(grammar.parse(large[name]))
    assert.ok(facts.anonymous > 0, "balanced anonymous wrappers over long sibling runs")
    if (name != "markdown") assert.ok(facts.zeroLength > 0, "zero-length nodes")
    if (name == "cssOverlay" || name == "markdown") assert.ok(facts.overlayMounts > 0, "overlay mounts")
    if (name == "cssMount") assert.ok(facts.plainMounts > 0, "mounts without an overlay")
  })

  // The positive arm: two empty outputs would also compare equal.
  test(`${name}: the grammars' rules reach this build`, () => {
    let classes = classesOf(grammar.parse(large[name]))
    assert.ok(classes.has("tok-keyword") || classes.has("tok-heading"), [...classes].join(" "))
    if (name != "javascript") assert.ok(classes.has("css-property"), "the CSS-scoped highlighter")
  })

  test(`${name}: every range of a small document`, () => {
    let tree = grammar.parse(small[name])
    for (let from = 0; from <= tree.length; from++)
      for (let to = from; to <= tree.length; to++) assertSameAsPublished(tree, from, to)
  })

  test(`${name}: random ranges of a large document`, () => {
    let tree = grammar.parse(large[name]), next = random(seedFor(name))
    for (let i = 0; i < 1500; i++) {
      let from = Math.floor(next() * tree.length)
      let to = i % 7 == 0 ? from : Math.min(tree.length, from + 1 + Math.floor(next() * 4000))
      assertSameAsPublished(tree, from, to)
    }
    assertSameAsPublished(tree, tree.length - 200, tree.length)
  })
}

test("each grammar draws its own random ranges", () => {
  let names = Object.keys(grammars)
  assert.equal(new Set(names.map(seedFor)).size, names.length)
})

// The negative arm: a walk that enters one position too late must be caught,
// or the comparisons above prove nothing.
test("a wrong entry into the children is detected", () => {
  let wrong = (cursor, from) => cursor.childAfter(from + 1)
  let mismatches = 0
  for (let [name, grammar] of Object.entries(grammars)) {
    let tree = grammar.parse(small[name])
    for (let from = 0; from < tree.length; from++) {
      let to = Math.min(tree.length, from + 12)
      let expected = spans(referenceHighlightTree, tree, from, to)
      let actual = spans(referenceHighlightTree, tree, from, to, wrong)
      if (JSON.stringify(expected) != JSON.stringify(actual)) mismatches++
    }
  }
  assert.ok(mismatches > 0)
})
