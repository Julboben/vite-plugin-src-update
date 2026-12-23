# Shopify

The basic setup is in the [Shopify recipe](../README.md#shopify). This page covers theme previews and switching from `vite-plugin-shopify`.

## Previews on custom and market domains

Theme previews and the theme editor run on the store's own domains: `*.myshopify.com`, but also custom and market domains such as `develop.brand.com` or `brand.dk`. With `platform: "shopify"`, the dev server works out which of them may load its assets, without a list to maintain:

- `localhost` and `127.0.0.1` (Shopify CLI's preview) are always allowed.
- For any other HTTPS domain, the dev server requests its `/meta.json` once. Every Shopify storefront serves this, even when it's password-protected. If it's a Shopify store, the domain is allowed for the rest of the session; otherwise it's blocked. Both are logged.
- If Shopify CLI's `SHOPIFY_FLAG_STORE` environment variable is set, only that store's domains are allowed, not other Shopify stores. Setting it once covers both tools, since Shopify CLI reads it too:

```sh
SHOPIFY_FLAG_STORE=my-shop.myshopify.com npm run dev
```

The first request from a new domain waits for the check, typically a few hundred milliseconds. Builds and live stores aren't affected.

## Coming from vite-plugin-shopify

Replace `shopify({ … })` with:

```ts
vitePluginSrcUpdate({
  templateFilePath: "snippets/vite-tag.liquid",
  input: ["frontend/entrypoints/theme.ts"], // what the layout renders
  platform: "shopify",
  devTags: [/* theme hot reload, see the Shopify recipe in the README */],
});
```

- Set `build.outDir` (e.g. `"assets"`). If some entries are built but not rendered through the snippet, list all entries in `build.rollupOptions.input` (`build.rolldownOptions.input` in Vite 8).
- `vite-plugin-shopify` decides per `render 'vite-tag', entry: '…'` call which entry to load. This plugin writes a fixed list of tags per file, so use one template per combination of entries. Existing `render 'vite-tag' with 'theme.ts'` calls keep working, because the parameter is ignored.
- The plugin won't overwrite the `snippets/vite-tag.liquid` that `vite-plugin-shopify` generated. Delete it once, or set `force: true` until everyone has run the new setup.
- Its `~/` and `@/` import aliases aren't added; define them in `resolve.alias` if your code uses them.
