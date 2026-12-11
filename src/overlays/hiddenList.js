// ALLOW_UNHIDE가 true일 때 숨김 장소나 휴지통을 누르면 뜨는 목록이다. 그 안의 물건을 하나 고르면 원래 자리로 돌아가고 목록이 닫힌다.
// 휴지통 목록에는 휴지통에 넣은 판정 물건만 보이고, 버린 쓰레기는 보이지 않는다(zoneId 'trash').
// 목록이 떠 있는 동안에도 타이머는 흐른다.
// 창 높이는 줄 수에 맞춘다. 한 칸에 ROWS_PER_COL줄까지 쓰고 넘치면 칸을 더한다.
// 숨김 장소에는 많아야 9개(바닥), 휴지통에는 판정 물건 30개가 다 들어갈 수 있고, 30개면 3칸 10줄로 y 76~712에 든다.

const OverlayHiddenList = {
  PANEL_W: 500,      // 한 칸일 때 창 폭
  ROWS_TOP: 104,     // 창 위에서 첫 줄까지(이름과 안내 한 줄이 들어간다)
  ROW_H: 40,
  ROW_GAP: 4,
  ROWS_PER_COL: 10,
  COL_W: 280,        // 두 칸 이상일 때 한 칸의 폭
  COL_GAP: 16,
  SIDE: 40,          // 창 옆 테두리에서 줄까지
  CLOSE_W: 200,
  CLOSE_H: 56,
  BOTTOM: 20,        // 닫기 단추 아래 여백이자 마지막 줄과 닫기 단추 사이
  TOP_MIN: 76,       // 창 위 끝은 오른쪽 위 소리 단추(UI.SOUND_BUTTON, y 68까지)보다 아래에 둔다

  zoneId: null,
  spotName: '',
  items: [],

  enter(params) {
    this.zoneId = params.zoneId;
    this.spotName = params.spotName;
    this.items = GameState.hiddenInZone(params.zoneId);
  },

  update() {},

  cols() {
    return Math.max(1, Math.ceil(this.items.length / this.ROWS_PER_COL));
  },

  rowsPerCol() {
    return Math.ceil(this.items.length / this.cols());
  },

  panel() {
    const n = this.rowsPerCol();
    const cols = this.cols();
    const rowsH = n ? n * (this.ROW_H + this.ROW_GAP) - this.ROW_GAP + this.BOTTOM : 0;
    const h = this.ROWS_TOP + rowsH + this.CLOSE_H + this.BOTTOM;
    const w = cols === 1 ? this.PANEL_W : 2 * this.SIDE + cols * this.COL_W + (cols - 1) * this.COL_GAP;
    return { x: (UI.W - w) / 2, y: Math.max(this.TOP_MIN, Math.round((UI.H - h) / 2)), w, h };
  },

  closeButton() {
    const p = this.panel();
    return { x: (UI.W - this.CLOSE_W) / 2, y: p.y + p.h - this.BOTTOM - this.CLOSE_H, w: this.CLOSE_W, h: this.CLOSE_H, label: '닫기' };
  },

  // 위에서 아래로 한 칸을 채운 뒤 오른쪽 칸으로 넘어간다.
  rows() {
    const p = this.panel();
    const n = this.rowsPerCol();
    const colW = this.cols() === 1 ? p.w - 2 * this.SIDE : this.COL_W;
    return this.items.map((it, i) => ({
      id: it.id,
      label: it.name,
      x: p.x + this.SIDE + Math.floor(i / n) * (colW + this.COL_GAP),
      y: p.y + this.ROWS_TOP + (i % n) * (this.ROW_H + this.ROW_GAP),
      w: colW,
      h: this.ROW_H
    }));
  },

  emptyText() {
    return this.zoneId === 'trash' ? '꺼낼 물건이 없어요' : '숨긴 물건이 없어요';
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
    text(this.items.length ? '고르면 제자리로 돌아가요' : this.emptyText(), UI.W / 2, p.y + 64);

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
