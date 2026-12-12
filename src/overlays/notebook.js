// [수첩] 창이다. 방 전체와 근접 컷의 HUD [수첩] 단추(UI.NOTEBOOK_BUTTON)로 연다.
// 왼쪽 칸에 규칙과 사람, 오른쪽 칸에 이번 판에 연 메모의 판정 구절(data/clues.js)을 물건 이름과 함께 적는다. 글은 data/notebook.js에 있다.
// 단서는 최근에 처음 연 것부터 위에 쓰고, 칸에 다 들어가지 않으면 오래된 것을 빼고 마지막 줄에 '외 N개'를 쓴다.
// 물건의 분류(ex, current, mine)는 어디에도 쓰지 않는다. 메모를 읽어야만 가려진다는 것이 기획의 핵심이다.
// 열려 있는 동안 남은 시간이 멈춘다(PAUSE_IN_NOTEBOOK, sketch.js). [닫기], 창 바깥 누르기, Esc로 닫는다.

const OverlayNotebook = {
  // 창 위 끝은 소리 단추(y 68까지) 아래, 오른쪽 끝은 숨긴 개수 표시(LAYOUT.hiddenCount, x 1114부터) 왼쪽에 둔다.
  PANEL: { x: 150, y: 76, w: 960, h: 636 },
  SIDE: 52,          // 창 옆 테두리에서 글까지
  LEFT_W: 400,       // 왼쪽 칸(규칙, 사람) 폭. 오른쪽 칸은 나머지다
  COL_GAP: 40,
  HEAD_TOP: 72,      // 창 위 끝에서 묶음 제목까지
  HEAD_H: 36,        // 묶음 제목 한 줄의 높이
  SECTION_GAP: 22,   // 규칙 끝에서 사람 묶음 제목까지
  SIZE: 16,          // 본문 글자 크기
  LEADING: 23,
  ENTRY_GAP: 3,      // 항목 사이
  BULLET_W: 16,      // 규칙 줄 앞 점의 자리
  NAME_GAP: 10,      // 이름과 글 사이
  CLOSE_W: 200,
  CLOSE_H: 52,
  BOTTOM: 22,        // 닫기 단추 아래 여백
  TEXT_GAP: 14,      // 글 아래 끝과 닫기 단추 사이

  open() {
    Sound.play('s15');
    Playtest.note('notebook', GameState.memos.length);
    Game.openOverlay('notebook');
  },

  enter() {},

  update() {},

  closeButton() {
    const p = this.PANEL;
    return { x: p.x + (p.w - this.CLOSE_W) / 2, y: p.y + p.h - this.BOTTOM - this.CLOSE_H, w: this.CLOSE_W, h: this.CLOSE_H, label: '닫기' };
  },

  // 두 칸의 자리. 글은 top부터 bottom까지 쓴다.
  cols() {
    const p = this.PANEL;
    const top = p.y + this.HEAD_TOP + this.HEAD_H;
    const bottom = this.closeButton().y - this.TEXT_GAP;
    const left = { x: p.x + this.SIDE, w: this.LEFT_W, top, bottom };
    const rx = left.x + this.LEFT_W + this.COL_GAP;
    const right = { x: rx, w: p.x + p.w - this.SIDE - rx, top, bottom };
    return { left, right };
  },

  rules() {
    return NOTEBOOK.rules.filter(r => !r.when || CONFIG[r.when]).map(r => r.text.replace('{FLASHBACK_SEC}', CONFIG.FLASHBACK_SEC));
  },

  // 이번 판에 연 메모의 단서. 최근에 처음 연 것부터다.
  clueEntries() {
    return GameState.memos.slice().reverse().map(id => ({
      name: UI.plain(ITEMS.find(it => it.id === id).name),
      text: (CLUES[id] || []).join(', '),
      phrases: CLUES[id] || []
    }));
  },

  // 이름과 글 한 항목의 줄. 이름 오른쪽에 글을 쓰고, 넘치면 이름 폭만큼 들여 다음 줄로 잇는다.
  // 이름이 칸의 절반보다 길면 이름을 한 줄에 쓰고 글은 BULLET_W만큼 들여 그 아래에 쓴다. 지금 글꼴은 본문 글꼴이어야 한다.
  entryLayout(e, w) {
    textStyle(BOLD);
    const nameW = textWidth(e.name);
    textStyle(NORMAL);
    if (nameW + this.NAME_GAP <= w / 2) {
      const indent = nameW + this.NAME_GAP;
      const lines = UI.wrapLines(e.text, w - indent);
      return { indent, nameLine: 0, lines, h: lines.length * this.LEADING };
    }
    const lines = UI.wrapLines(e.text, w - this.BULLET_W);
    return { indent: this.BULLET_W, nameLine: 1, lines, h: (lines.length + 1) * this.LEADING };
  },

  // 글의 배치. 왼쪽 칸이 넘치는지(leftFits), 오른쪽 칸에 쓸 단서 항목과 줄인 개수(more)를 돌려준다.
  layout() {
    const c = this.cols();
    push();
    textFont(GameFont.body());
    textSize(this.SIZE);
    textStyle(NORMAL);
    let y = c.left.top;
    const rules = this.rules().map(t => {
      const lines = UI.wrapLines(t, c.left.w - this.BULLET_W);
      const r = { lines, y };
      y += lines.length * this.LEADING + this.ENTRY_GAP;
      return r;
    });
    const peopleHead = y - this.ENTRY_GAP + this.SECTION_GAP;
    y = peopleHead + this.HEAD_H;
    const people = NOTEBOOK.people.map(e => {
      const l = Object.assign({ y }, e, this.entryLayout(e, c.left.w));
      y += l.h + this.ENTRY_GAP;
      return l;
    });
    const leftBottom = y - this.ENTRY_GAP;

    const all = this.clueEntries();
    const clues = [];
    y = c.right.top;
    for (const e of all) {
      const l = Object.assign({ y }, e, this.entryLayout(e, c.right.w));
      if (y + l.h > c.right.bottom) break;
      clues.push(l);
      y += l.h + this.ENTRY_GAP;
    }
    // 다 들어가지 않으면 '외 N개' 줄이 들어갈 때까지 오래된 항목을 뺀다.
    if (clues.length < all.length) {
      while (clues.length && clues[clues.length - 1].y + clues[clues.length - 1].h + this.ENTRY_GAP + this.LEADING > c.right.bottom) clues.pop();
    }
    const last = clues[clues.length - 1];
    const moreY = last ? last.y + last.h + this.ENTRY_GAP : c.right.top;
    pop();
    return {
      cols: c, rules, peopleHead, people, leftBottom, leftFits: leftBottom <= c.left.bottom,
      clues, more: all.length - clues.length, moreY,
      rightBottom: clues.length < all.length ? moreY + this.LEADING : (last ? last.y + last.h : c.right.top)
    };
  },

  drawHead(str, x, y) {
    push();
    textFont(GameFont.family());
    noStroke();
    fill(...UI.COLOR.ink);
    textStyle(BOLD);
    textSize(21);
    textAlign(LEFT, TOP);
    text(str, x, y);
    pop();
  },

  // 이름과 글 한 항목. withBands면 글에 메모 카드와 같은 형광펜 띠를 깐다.
  drawEntry(l, x, withBands) {
    fill(...UI.COLOR.ink);
    textStyle(BOLD);
    UI.drawLines([l.name], x, l.y, this.LEADING, LEFT);
    textStyle(NORMAL);
    const ty = l.y + l.nameLine * this.LEADING;
    if (withBands) UI.drawClueBands(l.text, l.lines, l.phrases, x + l.indent, ty, this.LEADING, this.SIZE);
    fill(...UI.COLOR.ink);
    UI.drawLines(l.lines, x + l.indent, ty, this.LEADING, LEFT);
  },

  draw(m) {
    noStroke();
    fill(...UI.COLOR.dark, 120);
    rect(0, 0, UI.W, UI.H);

    const p = this.PANEL;
    UI.drawPanel(p);
    const lay = this.layout();
    const c = lay.cols;

    push();
    noStroke();
    fill(...UI.COLOR.ink);
    textAlign(CENTER, TOP);
    textStyle(BOLD);
    textSize(26);
    text(NOTEBOOK.title, p.x + p.w / 2, p.y + 24);
    pop();

    const headY = p.y + this.HEAD_TOP;
    this.drawHead(NOTEBOOK.rulesTitle, c.left.x, headY);
    this.drawHead(NOTEBOOK.peopleTitle, c.left.x, lay.peopleHead);
    this.drawHead(NOTEBOOK.cluesTitle, c.right.x, headY);

    // 두 칸 사이의 가는 선
    stroke(...UI.COLOR.line, 70);
    strokeWeight(1.5);
    const lx = c.right.x - this.COL_GAP / 2;
    line(lx, headY, lx, c.left.bottom);

    push();
    textFont(GameFont.body());
    textSize(this.SIZE);
    noStroke();
    for (const r of lay.rules) {
      fill(...UI.COLOR.line);
      circle(c.left.x + 5, r.y + this.LEADING / 2, 5);
      fill(...UI.COLOR.ink);
      textStyle(NORMAL);
      UI.drawLines(r.lines, c.left.x + this.BULLET_W, r.y, this.LEADING, LEFT);
    }
    for (const l of lay.people) this.drawEntry(l, c.left.x, false);

    if (!lay.clues.length && !lay.more) {
      fill(...UI.COLOR.subInk);
      textStyle(NORMAL);
      UI.drawLines([NOTEBOOK.cluesEmpty], c.right.x, c.right.top, this.LEADING, LEFT);
    }
    for (const l of lay.clues) this.drawEntry(l, c.right.x, true);
    if (lay.more) {
      fill(...UI.COLOR.subInk);
      textStyle(NORMAL);
      UI.drawLines([NOTEBOOK.cluesMore.replace('{N}', lay.more)], c.right.x, lay.moreY, this.LEADING, LEFT);
    }
    pop();

    const close = this.closeButton();
    UI.drawButton(close, { hover: UI.inRect(m, close) });
  },

  isClickable(m) {
    return UI.inRect(m, this.closeButton()) || !UI.inRect(m, this.PANEL);
  },

  key(k) {
    if (k !== 'escape') return false;
    this.close();
    return true;
  },

  click(p) {
    if (UI.inRect(p, this.closeButton()) || !UI.inRect(p, this.PANEL)) this.close();
  },

  close() {
    Sound.play('s15');
    Game.closeOverlay();
  }
};
