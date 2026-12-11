import {
  Container,
  FederatedPointerEvent,
  Graphics,
  Text,
} from "pixi.js";
import { GAME_CONSTANTS, GAME_OVER_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";

const CARD_WIDTH = 440;
const CARD_HEIGHT = 304;

export class GameOver {
  public container = new Container();
  private _onClose: () => void = () => {};
  public restartBtn?: Container;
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
    this.container.pivot.set(CARD_WIDTH / 2, CARD_HEIGHT / 2);
    this.container.position.set(
      this.viewport.width / 2,
      this.viewport.topY + this.viewport.height / 2
    );
  }

  drawGameOverPopUp(score: number, highScore: number, isNewRecord = false) {
    this.clear();
    this.container.scale.set(1.06);

    // Industrial steel/concrete card
    const card = new Graphics();
    card
      .roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 6)
      .fill({ color: 0x0c1219, alpha: 0.92 })
      .stroke({ color: 0x4d666b, width: 2 });

    // Top crimson hazard bar + subtle corner ticks
    card.rect(2, 2, CARD_WIDTH - 4, 4).fill({ color: 0xc93b2b });
    card.rect(24, 108, CARD_WIDTH - 48, 1.5).fill({ color: 0x2f3d49 });

    // Two stat wells
    card
      .roundRect(28, 124, 182, 82, 4)
      .fill({ color: 0x131d27, alpha: 0.95 })
      .stroke({ color: 0x394a50, width: 1.5 });
    card
      .roundRect(230, 124, 182, 82, 4)
      .fill({ color: 0x131d27, alpha: 0.95 })
      .stroke({ color: isNewRecord ? 0xd97a2b : 0x394a50, width: 1.5 });

    const title = new Text({
      text: "GAME OVER",
      style: GAME_OVER_CONSTANTS.title_style,
    });
    title.anchor.set(0.5);
    title.position.set(CARD_WIDTH / 2, isNewRecord ? 62 : 58);
    title.resolution = 2;

    const scoreLabel = new Text({
      text: "SCORE",
      style: GAME_OVER_CONSTANTS.stat_label_style,
    });
    scoreLabel.anchor.set(0.5);
    scoreLabel.position.set(119, 144);
    scoreLabel.resolution = 2;

    const scoreVal = new Text({
      text: `${score}`,
      style: GAME_OVER_CONSTANTS.stat_value_style,
    });
    scoreVal.anchor.set(0.5);
    scoreVal.position.set(119, 178);
    scoreVal.resolution = 2;

    const bestLabel = new Text({
      text: isNewRecord ? "NEW BEST" : "BEST",
      style: {
        ...GAME_OVER_CONSTANTS.stat_label_style,
        fill: isNewRecord ? "#e6b85c" : "#8ca3a5",
      },
    });
    bestLabel.anchor.set(0.5);
    bestLabel.position.set(321, 144);
    bestLabel.resolution = 2;

    const bestVal = new Text({
      text: `${highScore}`,
      style: {
        ...GAME_OVER_CONSTANTS.stat_value_style,
        fill: "#e6b85c",
      },
    });
    bestVal.anchor.set(0.5);
    bestVal.position.set(321, 178);
    bestVal.resolution = 2;

    this.container.addChild(
      card,
      title,
      scoreLabel,
      scoreVal,
      bestLabel,
      bestVal
    );

    if (isNewRecord) {
      const badge = new Text({
        text: "★ NEW SECTOR RECORD ★",
        style: {
          fontFamily: "Share Tech Mono",
          fontSize: 15,
          fill: "#e6b85c",
          letterSpacing: 3,
        },
      });
      badge.anchor.set(0.5);
      badge.position.set(CARD_WIDTH / 2, 26);
      badge.resolution = 2;
      this.container.addChild(badge);
    }

    // Industrial TRY AGAIN button
    const btn = new Container();
    const btnW = 248;
    const btnH = 54;
    const btnBg = new Graphics();
    btnBg
      .roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 4)
      .fill({ color: 0x16212c })
      .stroke({ color: 0xd97a2b, width: 2.2 });
    btnBg
      .rect(-btnW / 2 + 2, -btnH / 2 + 2, btnW - 4, 2)
      .fill({ color: 0xf2b14b, alpha: 0.45 });

    const btnText = new Text({
      text: GAME_OVER_CONSTANTS.restart_text,
      style: GAME_OVER_CONSTANTS.restart_text_style,
    });
    btnText.anchor.set(0.5);
    btnText.resolution = 2;

    btn.addChild(btnBg, btnText);
    btn.position.set(CARD_WIDTH / 2, 254);
    btn.eventMode = "dynamic";
    btn.cursor = "pointer";

    btn.on("pointerover", () => btn.scale.set(1.04));
    btn.on("pointerout", () => btn.scale.set(1));
    btn.on("pointerdown", (e: FederatedPointerEvent) => {
      e.stopPropagation();
      btn.scale.set(0.97);
    });
    btn.on("pointertap", this.handleClose);

    this.restartBtn = btn;
    this.container.addChild(btn);

    this.positionCenter();
  }

  clear() {
    this.restartBtn?.removeAllListeners();
    this.restartBtn = undefined;
    for (const child of this.container.removeChildren()) {
      child.destroy({ children: true });
    }
  }

  handleClose = (e: FederatedPointerEvent) => {
    e.stopPropagation();
    this.restartBtn?.removeAllListeners();
    this._onClose();
  };
}
