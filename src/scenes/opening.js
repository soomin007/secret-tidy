// 오프닝이다. STORY(S#1~S#3)의 장면 그림(story_s1~s3)을 깔고, 대사를 화면 아래 대사 창에 한 줄씩 보여 준다.
// 대사는 한 글자씩 나오고(src/typer.js), 나오는 중에 누르면 그 줄이 다 나온다. 다 나온 뒤에 누르면 다음 줄로 넘어가고,
// 장면이 바뀌는 줄에서는 장면 이름(scene)을 화면 위쪽 가운데에 잠깐 띄운다.
// [건너뛰기]나 마지막 줄 다음의 클릭은 게임 방법 안내로 넘어간다.
// 대사 창 오른쪽 위에 붙인 [이전]은 한 줄 앞으로 돌아간다(첫 줄에서는 그리지 않는다). 이미 본 줄은 한 글자씩 치지 않고 한 번에 보여 주고,
// 앞 장면으로 돌아가면 장면 이름을 다시 띄운다. 게임 방법 안내 첫 쪽의 [이전]으로 돌아오면 마지막 줄에서 시작한다.
// STORY 가운데 SKIP_LINES로 시작하는 줄은 화면에 내지 않는다. 안내(LINES)처럼 원문은 그대로 두고 보여 줄 줄만 고른다.

const SceneOpening = {
  // [이전]과 [건너뛰기]는 대사 창(y 520부터) 바로 위 오른쪽에 붙여 읽던 자리 가까이 두고, 짙은 틀로 그린다.
  // 밝은 종이 틀은 오프닝 그림의 밝은 벽과 명암비가 1.0~1.2 대 1이라 잘 보이지 않았다(2026-12-07 사용자 지적).
  SKIP_BUTTON: { x: 1090, y: 466, w: 130, h: 46, label: '건너뛰기' },
  PREV_BUTTON: { x: 968, y: 466, w: 110, h: 46, label: '이전' },
  CAPTION_SEC: 1.6,   // 장면 이름을 띄워 두는 시간(초)

  CAPTION_Y: 60,
  // 화면에 내지 않는 STORY 줄의 첫머리. 2026-12-07 사용자 결정으로 분위기만 더하는 아홉 줄을 뺐다(44줄 2,038자에서 35줄 1,335자).
  // tools/check.js가 첫머리마다 STORY의 꼭 한 줄과 맞는지 본다.
  SKIP_LINES: [
    '골목 모퉁이에 외롭게 서 있는 볼록거울',   // S#1, 볼록거울 앞에서 서성이는 장면
    '귀찮다는 듯 익숙한 손놀림으로',           // S#2, 두 번째 전화벨 세 줄
    '따르릉! 따르릉!!',
    "'아.. 진짜 누구야...'",
    '그 두 글자가 귓가를 때린 순간',           // S#3, 야구공 비유
    '그녀의 뇌 세포들은',                      // 기말고사 비유
    '약속 시간은 분명 오전 11시',              // 11시 약속과 새벽 6시 계획 두 줄
    '물론 그 완벽한 계획 뒤에는',
    '하지만 위기의 순간'                       // 게임 운영자 농담
  ],
  lines: [],          // STORY를 한 줄씩 편 목록. { scene, art, sceneStart, speaker, text }
  index: 0,
  captionLeft: 0,
  furthest: 0,        // 지금까지 나온 줄 가운데 가장 뒤 줄의 번호. 여기까지는 다시 띄울 때 한 번에 나온다

  // params.atEnd가 true면 마지막 줄에서 시작한다(안내 첫 쪽의 [이전]).
  enter(params = {}) {
    this.lines = [];
    STORY.forEach((s, k) => {
      s.lines.filter(l => !this.isSkipped(l.text))
        .forEach((l, i) => this.lines.push({ scene: s.scene, art: 'story_s' + (k + 1), sceneStart: i === 0, speaker: l.speaker, text: l.text }));
    });
    this.index = params.atEnd ? this.lines.length - 1 : 0;
    this.furthest = this.index;
    this.captionLeft = this.CAPTION_SEC;
    Typer.reset();
    if (params.atEnd) Typer.showWhole(this.current());
  },

  update(dt) {
    this.captionLeft = Math.max(0, this.captionLeft - dt);
  },

  current() {
    return this.lines[this.index];
  },

  isSkipped(text) {
    return this.SKIP_LINES.some(s => text.startsWith(s));
  },

  hasPrev() {
    return this.index > 0;
  },

  // i번째 줄로 옮긴다. 장면이 바뀌면 장면 이름을 띄우고, 이미 본 줄이면 한 번에 다 보여 준다.
  moveTo(i) {
    const before = this.current().scene;
    this.index = i;
    if (this.current().scene !== before) this.captionLeft = this.CAPTION_SEC;
    if (i <= this.furthest) Typer.showWhole(this.current());
    this.furthest = Math.max(this.furthest, i);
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
    if (this.hasPrev()) UI.drawButton(this.PREV_BUTTON, { hover: UI.inRect(m, this.PREV_BUTTON), textSize: 19 });
    UI.drawButton(this.SKIP_BUTTON, { hover: UI.inRect(m, this.SKIP_BUTTON), textSize: 19 });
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
    if (this.hasPrev() && UI.inRect(p, this.PREV_BUTTON)) {
      Sound.play('s15');
      this.moveTo(this.index - 1);
      return;
    }
    if (Typer.skip()) return;
    if (this.index + 1 >= this.lines.length) {
      Game.goTo('guide');
      return;
    }
    this.moveTo(this.index + 1);
  }
};
