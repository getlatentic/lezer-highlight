// The published package must load and type-check like @lezer/highlight from
// both module systems: the same dist files, and the CommonJS entry exporting
// the same names as the ES module.

import {test} from "node:test"
import assert from "node:assert/strict"
import {readdirSync, readFileSync} from "node:fs"
import {createRequire} from "node:module"

const dist = new URL("../dist/", import.meta.url)

test("dist holds the files upstream publishes", () => {
  assert.deepEqual(readdirSync(dist).sort(), ["index.cjs", "index.d.cts", "index.d.ts", "index.js"])
})

test("the CommonJS types are the ES module types", () => {
  assert.equal(readFileSync(new URL("index.d.cts", dist), "utf8"), readFileSync(new URL("index.d.ts", dist), "utf8"))
})

test("the CommonJS entry exports what the ES module exports", async () => {
  let esm = await import("../dist/index.js")
  let cjs = createRequire(import.meta.url)("../dist/index.cjs")
  assert.deepEqual(Object.keys(cjs).filter(k => k != "__esModule").sort(), Object.keys(esm).sort())
  assert.equal(typeof cjs.highlightTree, "function")
})

test("the CommonJS entry is a plain exports object, as upstream's is", () => {
  // A transpiled default import reads `.default` from a module marked
  // __esModule, and the whole exports object from one that is not.
  let cjs = createRequire(import.meta.url)("../dist/index.cjs")
  assert.equal(Object.getOwnPropertyDescriptor(cjs, "__esModule"), undefined)
})
