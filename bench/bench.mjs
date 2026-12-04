// Time to highlight one screenful (3,000 characters) at different depths of a
// large document: the published @lezer/highlight 1.2.5 (installed in
// bench/upstream) against this build. Each side loads its own grammars, so
// each highlighter reads rules its grammars registered. Run: pnpm bench

import {createRequire} from "module"
import {fileURLToPath} from "url"
import {dirname, join} from "path"
import {readFileSync} from "fs"
import {javascriptDocument, markdownOfSize} from "../test/fixtures.mjs"

const WINDOW = 3000, RUNS = 200
const here = dirname(fileURLToPath(import.meta.url))

function side(dir, highlighter) {
  let require = createRequire(join(dir, "package.json"))
  let entry = require.resolve(highlighter)
  let {highlightTree, classHighlighter} = require(entry)
  let {parser: javascript} = require("@lezer/javascript")
  let {parser: markdown, parseCode} = require("@lezer/markdown")
  return {
    highlightTree, classHighlighter,
    version: JSON.parse(readFileSync(join(dirname(entry), "../package.json"), "utf8")).version,
    grammars: {
      javascript,
      markdown: markdown.configure(parseCode({codeParser: info => info == "js" ? javascript : null})),
    },
  }
}

// The grammars here resolve `@lezer/highlight` to this package's dist/index.cjs.
const upstream = side(join(here, "upstream"), "@lezer/highlight"), fork = side(join(here, ".."), "./dist/index.cjs")
if (upstream.version != "1.2.5") throw new Error(`bench/upstream loads @lezer/highlight ${upstream.version}`)

function styles({highlightTree, classHighlighter}, tree, from) {
  let count = 0
  highlightTree(tree, classHighlighter, () => count++, from, Math.min(tree.length, from + WINDOW))
  return count
}

function median({highlightTree, classHighlighter}, tree, from) {
  let to = Math.min(tree.length, from + WINDOW), times = []
  for (let i = 0; i < RUNS; i++) {
    let start = performance.now()
    highlightTree(tree, classHighlighter, () => {}, from, to)
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  return times[RUNS >> 1] * 1000
}

const documents = [
  ["Markdown, 1 MB", "markdown", markdownOfSize(1 << 20)],
  ["Markdown, 2 MB", "markdown", markdownOfSize(2 << 20)],
  ["JavaScript, 1 MB", "javascript", javascriptDocument(22000, 5)],
]

console.log("| document | window at | upstream 1.2.5 (µs) | this build (µs) |")
console.log("|---|---|---|---|")
for (let [name, grammar, text] of documents) {
  let trees = [upstream.grammars[grammar].parse(text), fork.grammars[grammar].parse(text)]
  for (let [label, at] of [["start", 0], ["50%", 0.5], ["95%", 0.95]]) {
    let from = Math.floor(text.length * at)
    // Both sides must colour the window the same, or the timings compare nothing.
    let counts = [styles(upstream, trees[0], from), styles(fork, trees[1], from)]
    if (counts[0] == 0 || counts[0] != counts[1]) throw new Error(`${name} at ${label}: ${counts[0]} styles upstream, ${counts[1]} here`)
    // Warm both sides before timing either.
    median(upstream, trees[0], from); median(fork, trees[1], from)
    let before = median(upstream, trees[0], from), after = median(fork, trees[1], from)
    console.log(`| ${name} | ${label} | ${before.toFixed(0)} | ${after.toFixed(0)} |`)
  }
}
