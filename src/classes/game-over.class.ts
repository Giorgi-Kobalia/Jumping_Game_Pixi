import {
  Container,
  FederatedPointerEvent,
  Graphics,
  Text,
  TextStyleOptions,
} from "pixi.js";
import { GAME_CONSTANTS, GAME_OVER_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";

const POPUP_WIDTH = 400;
const POPUP_HEIGHT = 300;

export class GameOver {
  public container = new Container();
  private _onClose: () => void = () => {};
  public restart?: Text;
  private viewport: ViewportMetrics = {
    width: GAME_CONSTANTS.width,
    height: GAME_CONSTANTS.height,
    topY: 0,
    bottomY: GAME_CONSTANTS.height,
    topExtra: 0,
    bottomExtra: 0,
    scale: 1,
  };

  set onClose(fun: () => void) {
    this._onClose = fun;
  }

  resize(viewport: ViewportMetrics) {
    this.viewport = viewport;
    this.positionCenter();
  }

  private positionCenter() {
    this.container.pivot.set(POPUP_WIDTH / 2, POPUP_HEIGHT / 2);
    this.container.position.set(
      this.viewport.width / 2,
      this.viewport.topY + this.viewport.height / 2
    );
  }

  drawGameOverPopUp(score: number, highScore: number, isNewRecord = false) {
    this.clear();
    this.container.scale.set(1.25);

    const bg = new Graphics();
    bg.rect(0, 0, POPUP_WIDTH, POPUP_HEIGHT).fill("transparent");

    this.restart = new Text({
      text: `${GAME_OVER_CONSTANTS.restart_text}`,
      style: GAME_OVER_CONSTANTS.restart_text_style,
    });

    const gameOverText = new Text({
      text: `GAME OVER !\nSCORE : ${score}\nBEST  : ${highScore}`,
      style:
        GAME_OVER_CONSTANTS.game_over_text_style as Partial<TextStyleOptions>,
    });

    gameOverText.anchor.set(0.5, 0);
    gameOverText.position.set(POPUP_WIDTH / 2, isNewRecord ? 36 : 20);

    this.restart.anchor.set(0.5);
    this.restart.position.set(POPUP_WIDTH / 2, 260);

    this.restart.eventMode = "dynamic";
    this.restart.cursor = "pointer";
    this.restart.resolution = 2;
    gameOverText.resolution = 2;

    this.container.addChild(bg, gameOverText, this.restart);

    if (isNewRecord) {
      const badge = new Text({
        text: "NEW BEST!",
        style: {
          fontFamily: "Bungeespice Regular",
          fontSize: 32,
          fill: "#FFD700",
          stroke: { color: "#000000", width: 4 },
        },
      });
      badge.anchor.set(0.5, 0);
      badge.position.set(POPUP_WIDTH / 2, -10);
      badge.resolution = 2;
      this.container.addChild(badge);
    }

    this.positionCenter();

    this.restart.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
    });
    this.restart.on("pointertap", this.handleClose);
  }

  clear() {
    this.restart?.removeAllListeners();
    this.restart = undefined;
    for (const child of this.container.removeChildren()) {
      child.destroy({ children: true });
    }
  }

  handleClose = (e: FederatedPointerEvent) => {
    e.stopPropagation();
    this.restart?.removeAllListeners();
    this._onClose();
  };
}
