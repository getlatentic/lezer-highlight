# @latentic/lezer-highlight

A drop-in copy of [@lezer/highlight](https://code.haverbeke.berlin/lezer/highlight).
It highlights a range deep inside a large tree as fast as a range at the start.

| this package | upstream base | change |
|---|---|---|
| 1.0.0 | 1.2.5 | `highlightRange` enters a node's children at `childAfter(from)` |
| 1.0.1 | 1.2.5 | CommonJS types in `dist/index.d.cts`; `index.cjs` built as upstream builds it |

Upstream enters every node's children with `firstChild()` and steps over each
child that ends before the range. CodeMirror highlights the visible range on
every update, so in a long document the cost grows with the scroll position.
`childAfter(from)` skips the same children without visiting them. The output is
identical.

Highlighting a 3,000-character window (`pnpm bench`, Apple M-series, Node 24):

| document | window at | upstream (µs) | this package (µs) |
|---|---|---|---|
| Markdown, 1 MB | start | 91 | 89 |
| Markdown, 1 MB | 95% | 2,748 | 95 |
| Markdown, 2 MB | 95% | 8,929 | 91 |
| JavaScript, 1 MB | 95% | 557 | 89 |

In a full Markdown editor (live-markdown in WebKit, one typed character), the
CodeMirror highlighter's time per keystroke falls from 6.0 ms to 0.07 ms at
1 MB and from 12.6 ms to 0.06 ms at 2 MB.

## Use it

Grammars and CodeMirror import `@lezer/highlight` by name, and all of them must
resolve to one copy: a second copy keeps its own rule table, and the grammars'
rules are invisible to it. Replace the package everywhere with an override in
the application's root `package.json`:

```json
{
  "pnpm": {
    "overrides": {
      "@lezer/highlight": "npm:@latentic/lezer-highlight@^1.0.1"
    }
  }
}
```

Confirm that the lockfile has one copy:

```bash
pnpm why @lezer/highlight   # every path ends in @latentic/lezer-highlight
```

## Test

```bash
pnpm install
pnpm test    # every range of small documents and 1,500 random ranges of large ones, against the upstream walk
pnpm bench   # the table above
```

The tests compare this build with the upstream walk in `test/reference.mjs`.
The grammars are JavaScript, CSS mounted into template strings with and without
an overlay, and Markdown with fenced code. A deliberately wrong walk must fail
the same comparison.

## Update from upstream

```bash
git fetch upstream
git merge upstream/main   # keep this package's name and version in package.json
pnpm test
```

---

# @lezer/highlight

[ [**WEBSITE**](http://lezer.codemirror.net) | [**ISSUES**](https://code.haverbeke.berlin/lezer/lezer/issues) | [**FORUM**](https://discuss.codemirror.net/c/lezer) | [**CHANGELOG**](https://code.haverbeke.berlin/lezer/highlight/src/branch/main/CHANGELOG.md) ]

[Lezer](https://lezer.codemirror.net/) is an incremental parser system
intended for use in an editor or similar system.

@lezer/highlight provides a syntax highlighting framework for Lezer
parse trees.

Its programming interface is documented on [the
website](https://lezer.codemirror.net/docs/ref/#highlight).

This code is licensed under an MIT license.
