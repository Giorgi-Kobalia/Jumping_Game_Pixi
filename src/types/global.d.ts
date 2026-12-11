import type { Application } from "pixi.js";

declare global {
  var __PIXI_APP__: Application | undefined;

  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
    };
  }

  interface HTMLElement {
    webkitRequestFullscreen?: () => Promise<void>;
    mozRequestFullScreen?: () => Promise<void>;
    msRequestFullscreen?: () => Promise<void>;
  }

  interface Document {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void>;
    mozCancelFullScreen?: () => Promise<void>;
    msExitFullscreen?: () => Promise<void>;
  }
}

export {};
