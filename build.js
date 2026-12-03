import {build, watch} from "@marijn/buildtool"
import {copyFileSync, readFileSync, writeFileSync} from "fs"
import {fileURLToPath} from "url"
import {dirname, join} from "path"

let tsOptions = {
  lib: ["es5", "es6"],
  target: "es6"
}

let root = dirname(fileURLToPath(import.meta.url))
let main = join(root, "src", "highlight.ts")

if (process.argv.includes("--watch")) {
  watch([main], [], {tsOptions})
} else if (await build(main, {tsOptions})) {
  // TypeScript resolves the types of dist/index.cjs from dist/index.d.cts,
  // which buildtool does not write. The declarations are the same.
  copyFileSync(join(root, "dist", "index.d.ts"), join(root, "dist", "index.d.cts"))
  // Upstream's index.cjs is a plain exports object; buildtool 0.1.3 marks it
  // __esModule, which changes what a transpiled default import receives.
  let cjs = join(root, "dist", "index.cjs")
  let marker = "Object.defineProperty(exports, '__esModule', { value: true });\n\n"
  let source = readFileSync(cjs, "utf8")
  if (!source.includes(marker)) throw new Error("index.cjs: the __esModule marker moved")
  writeFileSync(cjs, source.replace(marker, ""))
} else {
  process.exit(1)
}
