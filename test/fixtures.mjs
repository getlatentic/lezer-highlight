// Grammars and documents for the range tests and the benchmark. The grammars
// resolve `@lezer/highlight` to this package (see `pnpm.overrides`), so their
// highlighting rules are the ones `dist/` reads.

import {parseMixed} from "@lezer/common"
import {parser as jsParser} from "@lezer/javascript"
import {parser as cssParser} from "@lezer/css"
import {parser as markdownBase, parseCode} from "@lezer/markdown"
import {classHighlighter, tagHighlighter, tags} from "../dist/index.js"

// classHighlighter everywhere, plus one highlighter scoped to CSS so the
// per-language filtering of mounted trees is exercised.
export const highlighters = [
  classHighlighter,
  tagHighlighter([{tag: tags.propertyName, class: "css-property"}],
                 {scope: type => type.name == "StyleSheet"}),
]

function templateText(node) {
  let ranges = [], pos = node.from + 1
  for (let child = node.node.firstChild; child; child = child.nextSibling) {
    if (child.name != "Interpolation") continue
    if (child.from > pos) ranges.push({from: pos, to: child.from})
    pos = child.to
  }
  if (node.to - 1 > pos) ranges.push({from: pos, to: node.to - 1})
  return ranges
}

export const grammars = {
  javascript: jsParser,
  // CSS inside template strings, with the `${}` interpolations cut out: an
  // overlay mount with several gaps.
  cssOverlay: jsParser.configure({wrap: parseMixed(node => {
    if (node.name != "TemplateString") return null
    let overlay = templateText(node)
    return overlay.length ? {parser: cssParser, overlay} : null
  })}),
  // CSS mounted over the whole template string: a mount without an overlay.
  cssMount: jsParser.configure({wrap: parseMixed(node =>
    node.name == "TemplateString" ? {parser: cssParser} : null)}),
  markdown: markdownBase.configure(parseCode({
    codeParser: info => info == "js" ? jsParser : info == "css" ? cssParser : null,
  })),
}

// The seed for a grammar's random ranges.
export function seedFor(name) {
  let seed = 0
  for (let ch of name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  return seed
}

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const jsPieces = [
  i => `function f${i}(a, b) { return a + b * ${i} }\n`,
  i => `let s${i} = "text ${i}" // comment ${i}\n`,
  i => `const css${i} = \`.c${i} { color: red; margin: \${i}px; } .d${i} { padding: 0 }\`\n`,
  i => `if (x${i} > ${i}) { obj.prop${i} = [1, 2, null, true] }\n`,
  i => `/* block ${i} */ class K${i} extends Base { m() { return this.v } }\n`,
  () => `let = ;\n`,
  () => `\n`,
]

export function javascriptDocument(statements, seed = 1) {
  let next = random(seed), out = ""
  for (let i = 0; i < statements; i++) out += jsPieces[Math.floor(next() * jsPieces.length)](i)
  return out
}

const markdownPieces = [
  i => `# Heading ${i}\n\n`,
  i => `Some *emphasis* and **strong** text with \`code ${i}\` and a [link](https://x.org/${i}).\n\n`,
  i => `- item ${i}\n- item with _em_\n  - nested\n\n`,
  i => `> quote ${i}\n> more\n\n`,
  i => "```js\n" + `function g${i}() { return "s" + ${i} } // c\n` + "```\n\n",
  i => "```css\n" + `.k${i} { color: blue; }\n` + "```\n\n",
  i => `| a | b |\n|---|---|\n| ${i} | x |\n\n`,
]

export function markdownDocument(blocks, seed = 1) {
  let next = random(seed), out = ""
  for (let i = 0; i < blocks; i++) out += markdownPieces[Math.floor(next() * markdownPieces.length)](i)
  return out
}

export function markdownOfSize(chars, seed = 1) {
  let out = "", i = 0
  while (out.length < chars) out += markdownDocument(200, seed + i++)
  return out
}
