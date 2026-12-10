import {
  Container,
  FederatedPointerEvent,
  Graphics,
  Text,
  TextStyleOptions,
} from "pixi.js";
import { GAME_OVER_CONSTANTS } from "../constants";

export class GameOver {
  public container = new Container();
  private _onClose: () => void = () => {};
  public restart?: Text;

  set onClose(fun: () => void) {
    this._onClose = fun;
  }

  drawGameOverPopUp(score: number, highScore: number, isNewRecord = false) {
    this.clear();
    this.container.scale.set(1.5);

    const bg = new Graphics();
    bg.rect(0, 0, 400, 300).fill("transparent");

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
    gameOverText.position.set(bg.width / 2, isNewRecord ? 34 : 20);

    this.restart.anchor.set(0.5);
    this.restart.position.set(bg.width / 2, 265);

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
      badge.position.set(bg.width / 2, -10);
      badge.resolution = 2;
      this.container.addChild(badge);
    }

    this.container.position.set(
      GAME_OVER_CONSTANTS.container.x,
      GAME_OVER_CONSTANTS.container.y
    );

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
