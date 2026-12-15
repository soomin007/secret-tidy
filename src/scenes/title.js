// 시작 화면이다. 제목 그림(title_bg) 오른쪽 위 빈 종이에 제목과 [시작] 버튼을 둔다.
// Space, Enter, →도 [시작]과 같다.

const SceneTitle = {
  START_BUTTON: { x: 850, y: 300, w: 220, h: 64, label: '시작' },

  enter() {},

  update() {},

  draw(m) {
    Art.full('title_bg');
    noStroke();
    fill(...UI.COLOR.ink);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(56);
    text('내 방의 비밀 정리', 960, 200);

    UI.drawButton(this.START_BUTTON, { hover: this.isClickable(m), textSize: 24 });
  },

  isClickable(m) {
    return UI.inRect(m, this.START_BUTTON);
  },

  key(k) {
    if (!isNextKey(k)) return false;
    this.start();
    return true;
  },

  click(p) {
    if (UI.inRect(p, this.START_BUTTON)) this.start();
  },

  start() {
    Sound.play('s15');
    Game.goTo('opening');
  }
};
