import { Container, Graphics, Text } from "pixi.js";
import { COUNTER_CONSTANTS } from "../constants";
import { ViewportMetrics } from "../functions";

export class Counter {
  public container = new Container();
  public scoreText?: Text;
  public bestText?: Text;
  public panel = new Graphics();

  init() {
    this.drawCounter();
  }

  drawCounter() {
    const { width, height } = COUNTER_CONSTANTS.bg;

    this.container.position.set(
      COUNTER_CONSTANTS.container.x,
      COUNTER_CONSTANTS.container.y
    );

    // Industrial dark slate plaque with amber top trim and center divider
    this.panel
      .roundRect(0, 0, width, height, 4)
      .fill({ color: 0x0c1219, alpha: 0.8 })
      .stroke({ color: 0x4d666b, width: 1.8, alpha: 0.9 });

    this.panel.rect(2, 1, width - 4, 2.5).fill({ color: 0xd97a2b, alpha: 0.9 });
    this.panel
      .moveTo(width / 2, 10)
      .lineTo(width / 2, height - 10)
      .stroke({ color: 0x394a50, width: 1.5, alpha: 0.9 });

    this.scoreText = new Text({
      text: "SCORE 0",
      style: COUNTER_CONSTANTS.score_style,
    });
    this.scoreText.anchor.set(0.5);
    this.scoreText.position.set(width * 0.25, height / 2 + 1);
    this.scoreText.resolution = 2;

    this.bestText = new Text({
      text: "BEST 0",
      style: COUNTER_CONSTANTS.best_style,
    });
    this.bestText.anchor.set(0.5);
    this.bestText.position.set(width * 0.75, height / 2 + 1);
    this.bestText.resolution = 2;

    this.container.addChild(this.panel, this.scoreText, this.bestText);
    this.updateCounter(0, 0);
  }

  resize(viewport: ViewportMetrics) {
    const { width } = COUNTER_CONSTANTS.bg;
    this.container.position.set(
      (viewport.width - width) / 2,
      viewport.topY + 14
    );
  }

  updateCounter(score: number, highScore: number) {
    if (this.scoreText) {
      this.scoreText.text = `SCORE ${score}`;
    }
    if (this.bestText) {
      this.bestText.text = `BEST ${highScore}`;
    }
  }
}
