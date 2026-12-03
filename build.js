import {build, watch} from "@marijn/buildtool"
import {copyFileSync} from "fs"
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
} else {
  process.exit(1)
}
