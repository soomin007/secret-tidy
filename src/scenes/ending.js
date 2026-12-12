// 엔딩이다. 판정한 엔딩의 그림(ending_<id>)을 깔고, label, title, scene을 화면 아래 종이 틀에 먼저 보여 준 뒤
// 누르면 lines를 대사 창으로 한 줄씩 넘긴다. 대사는 한 글자씩 나오고, 나오는 중에 누르면 그 줄이 다 나온다(src/typer.js).
// lines 가운데 이번 판의 플레이와 맞지 않는 줄은 src/ending-lines.js가 뺀다.
// bad1이면 첫 줄 앞에 '놓친 물건: (이름)' 줄을 하나 더 보여 준다. 마지막 줄 다음의 클릭은 결과 화면으로 간다.
// Space, Enter, →는 누른 것과 같다. 점수와 결과를 가른 물건은 결과 화면이 모아 보여 준다.

const SceneEnding = {
  ending: null,
  result: null,     // 결과 화면에 넘길 점수 계산 결과
  lines: [],
  phase: 'card',    // 'card' 제목 화면, 'lines' 대사
  index: 0,

  enter(params) {
    const found = ENDINGS.find(e => e.id === params.endingId);
    // 장면 이름의 대본 번호('E#2. ')는 화면에 쓰지 않고 곳과 때만 쓴다. 오프닝의 'S#2'를 뺀 것과 같은 까닭이다(2026-12-12).
    this.ending = Object.assign({}, found, { scene: found.scene.replace(/^E#\d+\.\s*/, '') });
    this.result = params.result;
    // 이번 판의 플레이와 맞지 않는 줄은 뺀다(src/ending-lines.js). 결과 없이 들어오면(개발자 도구) 원문을 그대로 쓴다.
    this.lines = this.result ? EndingLines.pick(found.id, found.lines, this.result) : found.lines.slice();
    if (params.missedName) this.lines.unshift({ speaker: '', text: '놓친 물건: ' + params.missedName, strong: true });
    this.phase = 'card';
    this.index = 0;
    Typer.reset();
  },

  update() {},

  CARD: { x: 140, y: 470, w: 1000, h: 220 },

  draw() {
    const e = this.ending;
    Art.full('ending_' + e.id);
    noStroke();
    if (this.phase === 'card') {
      const c = this.CARD;
      UI.drawPanel(c);
      textAlign(CENTER, CENTER);
      fill(...UI.COLOR.subInk);
      textStyle(BOLD);
      textSize(22);
      text(e.label, UI.W / 2, c.y + 46);
      fill(...UI.COLOR.ink);
      const fit = UI.fitLines(e.title, c.w - 160, 2, 38, 26);
      textSize(fit.size);
      UI.drawLines(fit.lines, UI.W / 2, c.y + 100 - (fit.lines.length * fit.size * 1.4) / 2, fit.size * 1.4, CENTER);
      fill(...UI.COLOR.subInk);
      textStyle(NORMAL);
      textSize(20);
      textAlign(CENTER, CENTER);
      text(e.scene, UI.W / 2, c.y + 158);
      triangle(UI.W / 2 - 9, c.y + 186, UI.W / 2 + 9, c.y + 186, UI.W / 2, c.y + 197);
      return;
    }
    // 대사를 넘기는 동안에도 어느 엔딩인지 왼쪽 위 종이 틀에 작게 남겨 둔다.
    push();
    const head = e.label + '  ' + e.title;
    textStyle(BOLD);
    textSize(19);
    const w1 = textWidth(head);
    textStyle(NORMAL);
    textSize(16);
    const w2 = textWidth(e.scene);
    Art.nine('ui_badge', { x: 24, y: 20, w: Math.max(w1, w2) + 72, h: 84 });
    noStroke();
    fill(...UI.COLOR.ink);
    textAlign(LEFT, TOP);
    textStyle(BOLD);
    textSize(19);
    text(head, 60, 36);
    fill(...UI.COLOR.subInk);
    textStyle(NORMAL);
    textSize(16);
    text(e.scene, 60, 66);
    pop();
    UI.drawDialogue(this.lines[this.index], { more: true });
  },

  isClickable() {
    return true;
  },

  key(k) {
    if (!isNextKey(k)) return false;
    this.click();
    return true;
  },

  click() {
    if (this.phase === 'card') {
      this.phase = 'lines';
      return;
    }
    if (Typer.skip()) return;
    this.index += 1;
    if (this.index >= this.lines.length) Game.goTo('result', { result: this.result, endingId: this.ending.id });
  }
};
