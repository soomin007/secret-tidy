// 확인 창이다. 기본은 [준비 완료]를 눌렀을 때의 창으로, 확인하면 일찍 끝낸 것으로 엔딩 판정을 하고, 취소하면 방 전체로 돌아간다.
// 안내의 [안내 건너뛰기]처럼 다른 곳에서 띄울 때는 문장(text), 단추 이름(yes, no), 확인했을 때 할 일(onYes)을 넘긴다.
// 창이 떠 있는 동안에도 타이머는 흐른다. Enter는 주 단추(왼쪽), Esc는 보조 단추(오른쪽)와 같다.

const OverlayConfirm = {
  PANEL: { x: 340, y: 230, w: 600, h: 240 },
  YES_BUTTON: { x: 400, y: 370, w: 260, h: 64, label: '문 열고 엔딩 보기' },
  NO_BUTTON: { x: 680, y: 370, w: 200, h: 64, label: '더 치우기' },
  READY: { text: '문을 열면 바로 엔딩이 나와요', yes: '문 열고 엔딩 보기', no: '더 치우기', onYes: () => Game.finish(true) },

  opts: null,

  enter(params = {}) {
    this.opts = Object.assign({}, this.READY, params);
    this.YES_BUTTON.label = this.opts.yes;
    this.NO_BUTTON.label = this.opts.no;
  },

  update() {},

  draw(m) {
    noStroke();
    fill(...UI.COLOR.dark, 120);
    rect(0, 0, UI.W, UI.H);

    const p = this.PANEL;
    UI.drawPanel(p);

    noStroke();
    fill(...UI.COLOR.ink);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    UI.fitTextSize(this.opts.text, p.w - 120, 28, 20);
    text(this.opts.text, UI.W / 2, 300);

    UI.drawButton(this.YES_BUTTON, { hover: UI.inRect(m, this.YES_BUTTON) });
    UI.drawButton(this.NO_BUTTON, { hover: UI.inRect(m, this.NO_BUTTON), variant: 'light' });
  },

  isClickable(m) {
    return UI.inRect(m, this.YES_BUTTON) || UI.inRect(m, this.NO_BUTTON);
  },

  key(k) {
    if (k === 'enter') this.yes();
    else if (k === 'escape') this.no();
    else return false;
    return true;
  },

  click(p) {
    if (UI.inRect(p, this.YES_BUTTON)) this.yes();
    else if (UI.inRect(p, this.NO_BUTTON)) this.no();
  },

  yes() {
    Sound.play('s15');
    this.opts.onYes();
  },

  no() {
    Sound.play('s15');
    Game.closeOverlay();
  }
};
