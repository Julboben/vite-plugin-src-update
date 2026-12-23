import path from "node:path";
import type { Logger, Plugin, UserConfig } from "vite";
import { NAME, PREFIX } from "./constants.js";
import { shopifyCors } from "./cors.js";
import { onDevOrigin, ORIGIN_PLACEHOLDER } from "./dev.js";
import {
  BUILD_OPTIONS_KEY,
  configuredInput,
  expandInputs,
  toInputList,
} from "./inputs.js";
import type { Platform, VitePluginSrcUpdateOptions } from "./options.js";
import { PLATFORM_URLS } from "./tags.js";

/** Platforms whose assets are served from a CDN rather than the site itself. */
const CDN_PLATFORMS = new Set<Platform>(["bigcommerce", "shopify"]);

// Typed as a Record so TypeScript flags any option missing from this list.
const OPTION_KEYS: Record<keyof VitePluginSrcUpdateOptions, true> = {
  templateFilePath: true,
  input: true,
  platform: true,
  base: true,
  assetUrl: true,
  attributes: true,
  integrity: true,
  modulePreload: true,
  injectClient: true,
  devTags: true,
  marker: true,
  force: true,
  commentTemplates: true,
  dryRun: true,
  verbose: true,
};

/** Throws on options that would otherwise silently write wrong URLs. */
export function validateOptions(options: VitePluginSrcUpdateOptions): void {
  const { templateFilePath, platform, assetUrl } = options;
  if (!templateFilePath) {
    throw new Error(`${PREFIX} The "templateFilePath" option is required.`);
  }
  if (platform !== undefined && !Object.hasOwn(PLATFORM_URLS, platform)) {
    throw new Error(
      `${PREFIX} Unknown platform "${platform}". Use one of: ` +
        `${Object.keys(PLATFORM_URLS).join(", ")}.`
    );
  }

  // Removed in 3.0.
  if ("outDir" in options) {
    throw new Error(`${PREFIX} The "outDir" option was removed, use "base".`);
  }
  if ("cdn" in options) {
    throw new Error(
      `${PREFIX} The "cdn" option was removed, use platform: "bigcommerce".`
    );
  }
  if (assetUrl !== undefined && typeof assetUrl !== "function") {
    throw new Error(
      `${PREFIX} "assetUrl" must be a function. For built-in URL helpers, use "platform".`
    );
  }
}

/** Options that don't exist, e.g. because of a typo. */
export const unknownOptions = (options: VitePluginSrcUpdateOptions): string[] =>
  Object.keys(options).filter((key) => !Object.hasOwn(OPTION_KEYS, key));

/**
 * Fills in Vite options the user left unset, once for all templates:
 * the build input (from every template's `input`) and platform defaults.
 */
export function defaultsPlugin(list: VitePluginSrcUpdateOptions[]): Plugin {
  let devOrigin: string | undefined;
  let logger: Logger | undefined;
  const withDevOrigin = (code: string) =>
    devOrigin && code.includes(ORIGIN_PLACEHOLDER)
      ? code.replaceAll(ORIGIN_PLACEHOLDER, devOrigin)
      : undefined;

  return {
    name: `${NAME}:defaults`,

    config(userConfig, { command }): UserConfig {
      const platforms = new Set(list.map((o) => o.platform));
      const build = userConfig.build ?? {};
      const server = userConfig.server ?? {};
      const defaults: UserConfig = { build: {}, server: {} };

      // Dev asset URLs (CSS url(), imported fonts and images) must point at the
      // dev server, not at the backend serving the page. The real origin is
      // only known once the server listens, so start with a placeholder.
      if (command === "serve" && !server.origin && !server.middlewareMode) {
        defaults.server!.origin = ORIGIN_PLACEHOLDER;
      }

      if (configuredInput(build) === undefined) {
        const root = path.resolve(userConfig.root ?? "");
        const input = [
          ...new Set(
            list.flatMap((o) => expandInputs(toInputList(o.input), root))
          ),
        ];
        if (input.length) {
          Object.assign(defaults.build!, { [BUILD_OPTIONS_KEY]: { input } });
        }
      }

      // Assets on a CDN must load chunks, fonts and images relative to the
      // file that references them, not from the store's own domain.
      const usesCdn = [...platforms].some((p) => p && CDN_PLATFORMS.has(p));
      if (usesCdn && userConfig.base === undefined) defaults.base = "./";

      if (platforms.has("shopify")) {
        // Shopify serves theme assets from a flat folder.
        if (build.assetsDir === undefined) defaults.build!.assetsDir = "";
        // Let theme previews on the store's domains (custom and market
        // domains included) load dev server assets.
        if (server.cors === undefined) {
          // Shopify CLI's SHOPIFY_FLAG_STORE narrows it to that store's domains.
          defaults.server!.cors = shopifyCors({
            store: process.env.SHOPIFY_FLAG_STORE,
            logger: () => logger,
          });
        }
      }

      return defaults;
    },

    configResolved(config) {
      logger = config.logger;
    },

    configureServer(server) {
      onDevOrigin(server, (origin) => {
        devOrigin = origin;
      });
    },

    transform: {
      // Vite 8 skips the JavaScript call for modules without the placeholder.
      filter: { code: ORIGIN_PLACEHOLDER },
      handler: (code) => withDevOrigin(code),
    },

    transformIndexHtml: {
      order: "post",
      handler: (html) => withDevOrigin(html),
    },
  };
}
