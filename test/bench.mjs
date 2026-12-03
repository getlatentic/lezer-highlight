// Time to highlight one screenful (3,000 characters) at different depths of a
// large document, published walk against this build. Run: pnpm bench

import {highlightTree} from "../dist/index.js"
import {referenceHighlightTree} from "./reference.mjs"
import {grammars, highlighters, javascriptDocument, markdownOfSize} from "./fixtures.mjs"

const WINDOW = 3000, RUNS = 200

function median(walk, tree, from) {
  let to = Math.min(tree.length, from + WINDOW), times = []
  for (let i = 0; i < RUNS; i++) {
    let start = performance.now()
    walk(tree, highlighters, () => {}, from, to)
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  return times[RUNS >> 1] * 1000
}

const documents = [
  ["markdown, 1 MB", grammars.markdown, markdownOfSize(1 << 20)],
  ["markdown, 2 MB", grammars.markdown, markdownOfSize(2 << 20)],
  ["javascript, 1 MB", grammars.javascript, javascriptDocument(22000, 5)],
]

console.log("| document | window at | published (µs) | this build (µs) |")
console.log("|---|---|---|---|")
for (let [name, grammar, text] of documents) {
  let tree = grammar.parse(text)
  for (let [label, at] of [["start", 0], ["50%", 0.5], ["95%", 0.95]]) {
    let from = Math.floor(tree.length * at)
    // Warm both paths before timing either.
    median(referenceHighlightTree, tree, from); median(highlightTree, tree, from)
    let before = median(referenceHighlightTree, tree, from), after = median(highlightTree, tree, from)
    console.log(`| ${name} | ${label} | ${before.toFixed(0)} | ${after.toFixed(0)} |`)
  }
}
