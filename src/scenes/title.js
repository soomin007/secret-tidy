// 시작 화면이다. 제목 그림(title_bg) 오른쪽 위 빈 종이에 제목과 [시작] 버튼을 두고, 구석에 프로토타입이라는 표시를 단다.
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

    fill(...UI.COLOR.subInk);
    textStyle(NORMAL);
    textSize(16);
    textAlign(RIGHT, TOP);
    text('프로토타입', UI.W - 24, 20);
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
