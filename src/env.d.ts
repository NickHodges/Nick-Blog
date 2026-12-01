/* eslint-disable @typescript-eslint/triple-slash-reference */
/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />
/// <reference path="../worker-configuration.d.ts" />

declare module '@pagefind/default-ui' {
  declare class PagefindUI {
    constructor(arg: unknown);
  }
}

declare namespace App {
  interface SessionData {
    user: string; // admin email
  }
  interface Locals {
    user: string | null;
    isAuthenticated: boolean;
  }
}

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  themeUtils?: {
    getTheme: () => string | null;
    setTheme: (theme: string, syncWithOS?: boolean) => void;
    isSyncingWithOS: () => boolean;
    toggleSyncWithOS: () => boolean;
  };
}
