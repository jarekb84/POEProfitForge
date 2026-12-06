/// <reference types="vite/client" />

/** From package.json and git, injected by vite.config.ts at build time. */
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;

declare module "*.ndjson?raw" {
  const content: string;
  export default content;
}
