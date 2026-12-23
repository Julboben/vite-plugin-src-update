# Migrating

## From 2.x to 3.0

Most projects only need to update Node.js and Vite.

1. Use Node.js 22.12 or newer, and Vite 6.4, 7 or 8.
2. Replace options that were deprecated in 2.x. They now stop Vite with an error that says what to use:

| Removed | Use instead |
| --- | --- |
| `outDir: "dist"` | `base: "/dist/"`, or `base: "dist/"` to keep paths without a leading slash |
| `cdn: true` | `platform: "bigcommerce"` |
| `cdn: false` | nothing, remove it |
| `assetUrl: "<platform>"` | `platform: "<platform>"` |
| `AssetUrlPreset` type | `Platform` type |

## From 1.x

Follow the steps above, and note what changed in 2.0:

- Built URLs now start with `/`.
- `input` now filters build output per template, so check that each template's `input` lists everything it should load.
- Hand-written files are no longer overwritten without [markers](../README.md#updating-part-of-a-file) or `force: true`.

Rebuild once and review the diff of your generated templates. The [2.0.0 changelog](../CHANGELOG.md#200) has the full list.
