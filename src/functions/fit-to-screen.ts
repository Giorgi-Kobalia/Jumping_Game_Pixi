import { Container } from "pixi.js";

export type ViewportMetrics = {
  width: number;
  height: number;
  topY: number;
  bottomY: number;
  topExtra: number;
  bottomExtra: number;
  scale: number;
};

export type FitToScreenOptions = {
  container: Container;
  designWidth: number;
  designHeight: number;
  minScale?: number;
  maxScale?: number;
};

export function fitToScreen({
  container,
  designWidth,
  designHeight,
  minScale = 0.2,
  maxScale = 5,
}: FitToScreenOptions): ViewportMetrics {
  const screenWidth = Math.max(window.innerWidth, 1);
  const screenHeight = Math.max(window.innerHeight, 1);

  const rawScale = Math.min(
    screenWidth / designWidth,
    screenHeight / designHeight
  );

  const scale = Math.min(Math.max(rawScale, minScale), maxScale);
  const width = screenWidth / scale;
  const height = screenHeight / scale;

  const extraHeight = Math.max(0, height - designHeight);
  const bottomExtra = Math.min(extraHeight * 0.34, 130);
  const topExtra = extraHeight - bottomExtra;

  const topY = -topExtra;
  const bottomY = designHeight + bottomExtra;

  container.pivot.set(0, 0);
  container.scale.set(scale);
  container.position.set(0, topExtra * scale);

  return {
    width,
    height,
    topY,
    bottomY,
    topExtra,
    bottomExtra,
    scale,
  };
}
