import { Container, Graphics, Text } from "pixi.js";
import { COUNTER_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";

export class Counter {
  public container = new Container();
  public jumpCounterText?: Text;
  public darkBg = new Graphics();
  public border = new Graphics();

  init() {
    this.drawCounter();
  }

  drawCounter() {
    this.jumpCounterText = new Text({
      text: "",
      style: COUNTER_CONSTANTS.text_style,
    });

    this.container.position.set(
      COUNTER_CONSTANTS.container.x,
      COUNTER_CONSTANTS.container.y
    );

    const { width, height } = COUNTER_CONSTANTS.bg;
    this.darkBg
      .roundRect(0, 0, width, height, 10)
      .fill({ color: 0x090a14, alpha: 0.65 });

    this.border
      .roundRect(0, 0, width, height, 10)
      .stroke({ color: 0x577277, width: 2.5, alpha: 0.85 });

    this.container.addChild(this.darkBg, this.border, this.jumpCounterText);

    this.jumpCounterText.resolution = 2;

    this.updateCounter(0, 0);
  }

  resize(viewport: ViewportMetrics) {
    const { width } = COUNTER_CONSTANTS.bg;
    this.container.position.set(
      (viewport.width - width) / 2,
      viewport.topY + 12
    );
  }

  updateCounter(score: number, highScore: number) {
    if (!this.jumpCounterText) return;

    this.jumpCounterText.text = `SCORE : ${score}\nBEST  : ${highScore}`;

    this.jumpCounterText.pivot.set(
      this.jumpCounterText.width / 2,
      this.jumpCounterText.height / 2
    );

    this.jumpCounterText.position.set(
      COUNTER_CONSTANTS.bg.width / 2,
      COUNTER_CONSTANTS.bg.height / 2
    );
  }
}
