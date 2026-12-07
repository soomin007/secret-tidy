// 오프닝이다. STORY(S#1~S#3)의 장면 그림(story_s1~s3)을 깔고, 대사를 화면 아래 대사 창에 한 줄씩 보여 준다.
// 대사는 한 글자씩 나오고(src/typer.js), 나오는 중에 누르면 그 줄이 다 나온다. 다 나온 뒤에 누르면 다음 줄로 넘어가고,
// 장면이 바뀌는 줄에서는 장면 이름(scene)을 화면 위쪽 가운데에 잠깐 띄운다.
// [건너뛰기]나 마지막 줄 다음의 클릭은 게임 방법 안내로 넘어간다.

const SceneOpening = {
  SKIP_BUTTON: { x: 1104, y: 24, w: 150, h: 48, label: '건너뛰기' },
  CAPTION_SEC: 1.6,   // 장면 이름을 띄워 두는 시간(초)

  CAPTION_Y: 60,
  lines: [],          // STORY를 한 줄씩 편 목록. { scene, art, sceneStart, speaker, text }
  index: 0,
  captionLeft: 0,
  shownCount: 0,      // 지금까지 화면에 나온 줄 수. 모든 줄이 나오는지 검사할 때 본다

  enter() {
    this.lines = [];
    STORY.forEach((s, k) => {
      s.lines.forEach((l, i) => this.lines.push({ scene: s.scene, art: 'story_s' + (k + 1), sceneStart: i === 0, speaker: l.speaker, text: l.text }));
    });
    this.index = 0;
    this.captionLeft = this.CAPTION_SEC;
    this.shownCount = 1;
    Typer.reset();
  },

  update(dt) {
    this.captionLeft = Math.max(0, this.captionLeft - dt);
  },

  current() {
    return this.lines[this.index];
  },

  draw(m) {
    const line = this.current();
    Art.full(line.art);

    if (this.captionLeft > 0) {
      // 종이 틀(ui_badge)에 장면 이름을 쓰고, 마지막 0.4초 동안 흐려지며 사라진다.
      const a = Math.min(1, this.captionLeft / 0.4);
      push();
      textStyle(BOLD);
      textSize(30);
      const w = textWidth(line.scene) + 80;
      Art.nine('ui_badge', { x: UI.W / 2 - w / 2, y: this.CAPTION_Y - 30, w, h: 60 }, a);
      noStroke();
      fill(...UI.COLOR.ink, 255 * a);
      textAlign(CENTER, CENTER);
      text(line.scene, UI.W / 2, this.CAPTION_Y + 1);
      pop();
    }

    UI.drawDialogue(line, { more: true });
    UI.drawButton(this.SKIP_BUTTON, { hover: UI.inRect(m, this.SKIP_BUTTON), variant: 'light', textSize: 19 });
  },

  isClickable() {
    return true;
  },

  click(p) {
    if (UI.inRect(p, this.SKIP_BUTTON)) {
      Sound.play('s15');
      Game.goTo('guide');
      return;
    }
    if (Typer.skip()) return;
    this.index += 1;
    if (this.index >= this.lines.length) {
      Game.goTo('guide');
      return;
    }
    this.shownCount += 1;
    if (this.current().sceneStart) this.captionLeft = this.CAPTION_SEC;
  }
};
