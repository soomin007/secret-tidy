// ALLOW_UNHIDE가 true일 때 숨김 장소를 누르면 뜨는 목록이다. 그 안에 숨긴 물건을 하나 고르면 원래 자리로 돌아가고 목록이 닫힌다.
// 목록이 떠 있는 동안에도 타이머는 흐른다.
// 창 높이는 줄 수에 맞춘다. 한 구역의 판정 물건은 많아야 9개(바닥)이고, 9줄이어도 화면 안에 들어간다.

const OverlayHiddenList = {
  PANEL_W: 500,
  ROWS_TOP: 104,     // 창 위에서 첫 줄까지(이름과 안내 한 줄이 들어간다)
  ROW_H: 40,
  ROW_GAP: 6,
  CLOSE_W: 200,
  CLOSE_H: 56,
  BOTTOM: 24,        // 닫기 단추 아래 여백이자 마지막 줄과 닫기 단추 사이

  zoneId: null,
  spotName: '',
  items: [],

  enter(params) {
    this.zoneId = params.zoneId;
    this.spotName = params.spotName;
    this.items = GameState.hiddenInZone(params.zoneId);
  },

  update() {},

  panel() {
    const n = this.items.length;
    const rowsH = n ? n * (this.ROW_H + this.ROW_GAP) - this.ROW_GAP + this.BOTTOM : 0;
    const h = this.ROWS_TOP + rowsH + this.CLOSE_H + this.BOTTOM;
    return { x: (UI.W - this.PANEL_W) / 2, y: Math.round((UI.H - h) / 2), w: this.PANEL_W, h };
  },

  closeButton() {
    const p = this.panel();
    return { x: (UI.W - this.CLOSE_W) / 2, y: p.y + p.h - this.BOTTOM - this.CLOSE_H, w: this.CLOSE_W, h: this.CLOSE_H, label: '닫기' };
  },

  rows() {
    const p = this.panel();
    return this.items.map((it, i) => ({
      id: it.id,
      label: it.name,
      x: p.x + 40,
      y: p.y + this.ROWS_TOP + i * (this.ROW_H + this.ROW_GAP),
      w: p.w - 80,
      h: this.ROW_H
    }));
  },

  draw(m) {
    noStroke();
    fill(...UI.COLOR.dark, 120);
    rect(0, 0, UI.W, UI.H);

    const p = this.panel();
    UI.drawPanel(p);

    noStroke();
    fill(...UI.COLOR.ink);
    textAlign(CENTER, TOP);
    textStyle(BOLD);
    textSize(24);
    text(this.spotName, UI.W / 2, p.y + 26);
    textStyle(NORMAL);
    textSize(17);
    fill(...UI.COLOR.subInk);
    text(this.items.length ? '고르면 제자리로 돌아가요' : '숨긴 물건이 없어요', UI.W / 2, p.y + 64);

    for (const row of this.rows()) {
      UI.drawButton(row, { hover: UI.inRect(m, row), variant: 'light', textSize: 17, bold: false });
    }
    const close = this.closeButton();
    UI.drawButton(close, { hover: UI.inRect(m, close) });
  },

  isClickable(m) {
    return UI.inRect(m, this.closeButton()) || this.rows().some(r => UI.inRect(m, r));
  },

  click(p) {
    if (UI.inRect(p, this.closeButton())) {
      Sound.play('s15');
      Game.closeOverlay();
      return;
    }
    const row = this.rows().find(r => UI.inRect(p, r));
    if (!row) return;
    GameState.unhide(row.id);
    Sound.play('s1');
    Game.closeOverlay();
  }
};
