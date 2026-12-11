import { Application, Assets, FederatedPointerEvent } from "pixi.js";
import { Layout } from "./classes";
import { bg_manifest, homeless_manifest, zombie_manifest } from "./manifests";
import { fitToScreen } from "./functions";
import { GAME_CONSTANTS } from "./constants";
import { sound } from "@pixi/sound";

const app = new Application();
const layout = new Layout();
const gameScene = document.getElementById("app");
const rotateMessage = document.getElementById("rotate-message");

function syncPauseState() {
  const isPortrait = window.innerWidth < window.innerHeight;

  if (isPortrait) {
    gameScene?.classList.add("hidden");
    rotateMessage?.classList.remove("hidden");
  } else {
    gameScene?.classList.remove("hidden");
    rotateMessage?.classList.add("hidden");
  }

  if (isPortrait || document.hidden) {
    layout.pauseGame();
  } else {
    layout.resumeGame();
  }
}

function handleResize() {
  syncPauseState();
  const viewport = fitToScreen({
    container: layout.container,
    designWidth: GAME_CONSTANTS.width,
    designHeight: GAME_CONSTANTS.height,
  });
  layout.resize(viewport);
}

window.addEventListener("resize", handleResize);
window.addEventListener("orientationchange", handleResize);
document.addEventListener("visibilitychange", syncPauseState);
function isDocumentFullscreen(): boolean {
  return Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
}

const handleFullscreenChange = () => {
  layout.updateFullscreenIcon(isDocumentFullscreen());
  handleResize();
};

document.addEventListener("fullscreenchange", handleFullscreenChange);
document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
handleResize();

function requestFullscreen() {
  if (isDocumentFullscreen()) return;
  const elem = document.documentElement;

  if (elem.requestFullscreen) {
    elem
      .requestFullscreen()
      .catch((err) => console.warn("Fullscreen request failed:", err));
  } else if (elem.webkitRequestFullscreen) {
    elem.webkitRequestFullscreen();
  } else if (elem.mozRequestFullScreen) {
    elem.mozRequestFullScreen();
  } else if (elem.msRequestFullscreen) {
    elem.msRequestFullscreen();
  }
}

function toggleFullscreen() {
  if (isDocumentFullscreen()) {
    if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.mozCancelFullScreen) {
      document.mozCancelFullScreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
    return;
  }

  requestFullscreen();
}

const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());

layout.showFullscreenButton = !isNativeApp;
layout.onRequestFullscreen = isNativeApp ? undefined : requestFullscreen;
layout.onToggleFullscreen = isNativeApp ? undefined : toggleFullscreen;

// Block native mobile long-press selection, context menu (Android vibration), and drag gestures
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("selectstart", (e) => e.preventDefault());
document.addEventListener("dragstart", (e) => e.preventDefault());

async function startGame() {
  Assets.addBundle("sprites", {
    ...homeless_manifest,
    ...zombie_manifest,
    ...bg_manifest,
  });

  Assets.addBundle("media", {
    RussoOne: {
      src: "./fonts/RussoOne-Regular.ttf",
      data: { family: "Russo One" },
    },
    ShareTechMono: {
      src: "./fonts/ShareTechMono-Regular.ttf",
      data: { family: "Share Tech Mono" },
    },
    music: "./sounds/sound1.mp3",
  });

  try {
    await Assets.loadBundle(["sprites", "media"]);

    const isTouchDevice = navigator.maxTouchPoints > 0;
    const maxResolution = isTouchDevice ? 1.5 : 2;

    await app.init({
      resizeTo: window,
      resolution: Math.min(window.devicePixelRatio || 1, maxResolution),
      autoDensity: true,
      backgroundAlpha: 0,
      antialias: false,
      powerPreference: "high-performance",
      sharedTicker: true,
    });

    sound.add("my-sound", {
      loop: true,
      url: Assets.get("music").url,
    });

    layout.init(app.ticker);
    layout.container.eventMode = "dynamic";
    app.stage.addChild(layout.container);
    app.canvas.setAttribute("draggable", "false");
    // Prevent iOS Safari magnifying loupe / pinch-zoom and Android long-press haptics on canvas
    app.canvas.addEventListener("touchstart", (e) => e.preventDefault(), {
      passive: false,
    });
    app.canvas.addEventListener("touchmove", (e) => e.preventDefault(), {
      passive: false,
    });
    app.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    app.canvas.addEventListener("gesturestart", (e) => e.preventDefault(), {
      passive: false,
    });
    gameScene?.appendChild(app.canvas);
    globalThis.__PIXI_APP__ = app;

    handleResize();

    const isJumpKey = (code: string) =>
      code === "Space" || code === "ArrowUp" || code === "KeyW";
    const isFastFallKey = (code: string) =>
      code === "ArrowDown" || code === "KeyS";

    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;

      if (isJumpKey(e.code)) {
        e.preventDefault();
        layout.handleJump();
      } else if (isFastFallKey(e.code)) {
        e.preventDefault();
        layout.handleFastFall();
      } else if (import.meta.env.DEV && e.code === "KeyH") {
        layout.toggleDebugHitBoxes();
      }
    });

    window.addEventListener("keyup", (e) => {
      if (isJumpKey(e.code)) {
        layout.handleJumpRelease();
      }
    });

    let pointerStartY: number | null = null;
    let fastFallTriggeredInSwipe = false;
    const SWIPE_DOWN_THRESHOLD = 36;

    layout.container.on("pointerdown", (e: FederatedPointerEvent) => {
      pointerStartY = e.global.y;
      fastFallTriggeredInSwipe = false;
      layout.handleJump();
    });

    layout.container.on("pointermove", (e: FederatedPointerEvent) => {
      if (pointerStartY === null || fastFallTriggeredInSwipe) return;
      if (e.global.y - pointerStartY >= SWIPE_DOWN_THRESHOLD) {
        fastFallTriggeredInSwipe = true;
        layout.handleFastFall();
      }
    });

    const handlePointerEnd = () => {
      if (pointerStartY === null) return;
      pointerStartY = null;
      if (!fastFallTriggeredInSwipe) {
        layout.handleJumpRelease();
      }
      fastFallTriggeredInSwipe = false;
    };

    layout.container.on("pointerup", handlePointerEnd);
    layout.container.on("pointerupoutside", handlePointerEnd);
    layout.container.on("pointercancel", handlePointerEnd);
  } catch (err) {
    console.error("Failed to load game assets:", err);
    if (gameScene) {
      gameScene.textContent = "Failed to load the game. Please refresh the page.";
    }
  }
}

startGame();
