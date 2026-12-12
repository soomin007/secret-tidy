// 결과 화면이다. 위에는 엔딩 이름과 끝난 까닭, 왼쪽에는 결과를 가른 물건, 오른쪽에는 점수 내역을 둔다.
// 결과를 가른 물건은 숨기지 못한 전 남친 물건(bad1)과 잘못 치운 도윤이 물건, 내 물건이다. 판이 끝났으므로 분류와 메모의 판정 구절을 함께 보인다.
// 휴지통에 버린 것도 숨긴 것과 같이 센다. 그래서 숨김과 버림을 가리지 않고 '치움'이라고 쓴다.
// 테스트용 기록은 화면에 그리지 않고 console에 JSON으로 남긴다. ?playtest로 열었으면 오른쪽 아래 구석에 판 번호를 작게 적는다(known-issues 33).
// [다시 하기]는 모든 상태를 처음으로 되돌리고 시작 화면으로 간다.

const SceneResult = {
  RETRY_BUTTON: { x: 1040, y: 628, w: 210, h: 64, label: '다시 하기' },
  HEAD: { x: 60, y: 34, w: 900 },
  ITEMS: { x: 60, y: 204, w: 760, bottom: 704 },   // 결과를 가른 물건 칸
  CELL: { w: 370, h: 92, gap: 10 },                 // 물건 하나의 자리. 두 줄로 늘어놓는다
  SCORE: { x: 870, y: 204, w: 360 },               // 점수 내역 칸
  CATEGORY_NAMES: { ex: '전 남친 물건', current: '도윤이 물건', mine: '내 물건' },

  endingId: null,
  result: null,
  record: null,

  enter(params) {
    this.endingId = params.endingId;
    this.result = params.result;
    this.record = GameState.testRecord(this.result);
    console.log('[테스트용 기록] ' + JSON.stringify(this.record));
  },

  update() {},

  // 끝난 까닭. 끝낸 방법과 그 엔딩이 된 까닭을 짧은 명사형으로 쓴다.
  reasons() {
    const r = this.result;
    const out = [r.early ? '준비 완료' : '시간 끝'];
    if (r.ending === 'bad1') out.push('못 숨긴 물건 ' + r.unhiddenEx.length + '개');
    if (r.ending === 'bad2') {
      if (r.hiddenCurrent.length) out.push('도윤이 물건 치움');
      if (r.total < CONFIG.BAD2_SCORE_BELOW) out.push('점수 ' + CONFIG.BAD2_SCORE_BELOW + '점 미만');
    }
    if (r.ending === 'special') out.push('도윤이 사진 다 봄');
    if (r.ending === 'true') out.push('점수 ' + CONFIG.TRUE_MIN_SCORE + '점 이상');
    return out;
  },

  // 결과를 가른 물건을 묶음으로 나눈다. 묶음마다 { title, items }이고, 물건은 번호 순이다.
  groups() {
    const r = this.result;
    const wrong = r.hiddenCurrent.concat(r.hiddenMine).sort((a, b) => a.no - b.no);
    const out = [];
    if (r.unhiddenEx.length) out.push({ title: '못 숨긴 물건 ' + r.unhiddenEx.length + '개', items: r.unhiddenEx });
    if (wrong.length || !out.length) out.push({ title: '잘못 치운 물건 ' + wrong.length + '개', items: wrong });
    return out;
  },

  // 묶음마다 보여 줄 물건과 줄인 수. 칸이 모자라면 마지막 자리에 '외 N개'를 쓴다.
  // 앞 묶음이 줄을 먼저 쓰되, 뒤 묶음에는 쓸 줄을 묶음 수로 나눈 만큼까지 남긴다.
  layout() {
    const A = this.ITEMS;
    const C = this.CELL;
    const groups = this.groups();
    const headH = 34;
    let rowsLeft = Math.floor((A.bottom - A.y - groups.length * headH + C.gap) / (C.h + C.gap));
    const share = Math.floor(rowsLeft / groups.length);
    let y = A.y;
    return groups.map((g, gi) => {
      const later = groups.slice(gi + 1).reduce((n, x) => n + Math.min(Math.ceil(x.items.length / 2), share), 0);
      const rows = Math.min(Math.ceil(g.items.length / 2), Math.max(0, rowsLeft - later));
      rowsLeft -= rows;
      const cap = rows * 2;
      const more = g.items.length > cap ? g.items.length - cap + 1 : 0;
      const shown = more ? g.items.slice(0, cap - 1) : g.items;
      const out = { title: g.title, y, shown, more, cells: [] };
      for (let i = 0; i < shown.length + (more ? 1 : 0); i++) {
        out.cells.push({ x: A.x + (i % 2) * (C.w + C.gap * 2), y: y + headH + Math.floor(i / 2) * (C.h + C.gap), w: C.w, h: C.h });
      }
      y += headH + rows * (C.h + C.gap);
      return out;
    });
  },

  draw(m) {
    background(...UI.COLOR.paper);
    this.drawHead();
    stroke(...UI.COLOR.line);
    strokeWeight(1.5);
    line(this.HEAD.x, 184, UI.W - 60, 184);
    noStroke();
    this.drawItems();
    this.drawScore();
    UI.drawButton(this.RETRY_BUTTON, { hover: UI.inRect(m, this.RETRY_BUTTON), textSize: 22 });

    // ?playtest로 열었으면 진행하는 사람이 판을 맞춰 적을 수 있게 구석에 판 번호를 작게 적는다(src/playtest.js).
    if (Playtest.on) {
      fill(...UI.COLOR.subInk);
      textStyle(NORMAL);
      textSize(14);
      textAlign(RIGHT, TOP);
      text(Playtest.runLabel(), this.RETRY_BUTTON.x + this.RETRY_BUTTON.w, 698);
    }
  },

  // 엔딩 이름(label)과 제목(title), 그 밑에 끝난 까닭을 종이 이름표(ui_badge)로 늘어놓는다.
  drawHead() {
    const e = ENDINGS.find(x => x.id === this.endingId);
    const H = this.HEAD;
    noStroke();
    fill(...UI.COLOR.subInk);
    textAlign(LEFT, TOP);
    textStyle(BOLD);
    textSize(20);
    text(e.label, H.x, H.y);
    fill(...UI.COLOR.ink);
    UI.fitTextSize(e.title, H.w, 36, 24);
    text(e.title, H.x, H.y + 30);

    let x = H.x;
    textSize(18);
    for (const reason of this.reasons()) {
      const w = textWidth(reason) + 48;
      Art.nine('ui_badge', { x, y: 122, w, h: 42 });
      fill(...UI.COLOR.ink);
      textAlign(CENTER, CENTER);
      text(reason, x + w / 2, 122 + 21 + 1);
      x += w + 10;
    }
  },

  // 결과를 가른 물건이 하나도 없으면 빈 칸 대신 그 엔딩의 그림을 줄여 둔다.
  drawItems() {
    const layout = this.layout();
    if (layout.every(g => !g.shown.length)) {
      const A = this.ITEMS;
      Art.fit('ending_' + this.endingId, { x: A.x, y: A.y + 40, w: A.w, h: A.bottom - A.y - 40 });
    }
    for (const g of layout) {
      noStroke();
      fill(...UI.COLOR.subInk);
      textStyle(BOLD);
      textSize(17);
      textAlign(LEFT, TOP);
      text(g.title, this.ITEMS.x, g.y + 4);
      g.shown.forEach((it, i) => this.drawItem(ITEMS.find(x => x.id === it.id), g.cells[i]));
      if (g.more) {
        const c = g.cells[g.cells.length - 1];
        fill(...UI.COLOR.subInk);
        textStyle(BOLD);
        textSize(20);
        textAlign(LEFT, CENTER);
        text('외 ' + g.more + '개', c.x + 12, c.y + c.h / 2);
      }
    }
  },

  // 물건 하나: 종이 틀 안의 작은 그림, 이름, 분류, 메모의 판정 구절(형광펜 띠). 이름과 구절은 읽는 글이라 프리텐다드로 쓴다.
  drawItem(it, c) {
    const box = { x: c.x, y: c.y + 4, w: 84, h: 84 };
    Art.nine('ui_badge', box);
    Art.fit(it.id, { x: box.x + 10, y: box.y + 10, w: box.w - 20, h: box.h - 20 });
    const tx = c.x + 100;
    const tw = c.w - 100;

    push();
    noStroke();
    textFont(GameFont.body());
    fill(...UI.COLOR.ink);
    textStyle(BOLD);
    textAlign(LEFT, TOP);
    const name = UI.plain(it.name);
    UI.fitTextSize(name, tw, 19, 14);
    text(name, tx, c.y + 6);
    pop();

    noStroke();
    fill(...UI.COLOR.subInk);
    textStyle(NORMAL);
    textSize(15);
    textAlign(LEFT, TOP);
    text(this.CATEGORY_NAMES[it.category], tx, c.y + 34);

    const clue = (CLUES[it.id] || []).join(', ');
    if (!clue) return;
    push();
    textFont(GameFont.body());
    textStyle(NORMAL);
    const size = UI.fitTextSize(clue, tw - 8, 16, 12);
    const w = Math.min(textWidth(clue), tw - 8);
    noStroke();
    fill(...UI.COLOR.highlight);
    rect(tx - 3, c.y + 58, w + 6, size + 8, 3);
    fill(...UI.COLOR.ink);
    // 글자를 형광펜 상자의 세로 가운데에 둔다.
    UI.drawLines([clue], tx, c.y + 58, size + 8, LEFT);
    pop();
  },

  // 점수 내역. 항목 이름은 왼쪽, 점수는 오른쪽에 맞추고, 계산에 들어간 것을 그 밑에 작게 쓴다.
  scoreRows() {
    const r = this.result;
    const c = r.clean;
    const minus = n => (n ? '-' + n : '0');
    let bonusNote = '준비 완료로 끝내야 받음';
    if (r.early) bonusNote = CONFIG.BONUS_REQUIRES_ALL_CLEAN && !r.allClean ? '청소를 다 끝내야 받음' : '남은 시간 ' + UI.formatDuration(r.remainingSec);
    const rows = [
      ['청소 점수', String(c.total),
        '이불 ' + c.blanket + ', 얼룩 ' + c.stains + ', 쓰레기 ' + c.trashCount + '개 ' + c.trash + ', 빨래 ' + c.laundryCount + '벌 ' + c.laundry +
        (CONFIG.UNPROCESSED_PENALTY ? ', 못 치운 것 ' + c.unprocessedCount + '개 ' + c.unprocessed : '')],
      ['내 물건 치움', minus(r.penalty.mine), r.hiddenMine.length + '개 × ' + CONFIG.MINE_HIDE_PENALTY + '점'],
      ['도윤이 물건 치움', minus(r.penalty.current), r.hiddenCurrent.length + '개 × ' + CONFIG.CURRENT_HIDE_PENALTY + '점'],
      ['시간 보너스', '+' + r.timeBonus, bonusNote]
    ];
    if (r.rawTotal !== r.total) rows.push(['상한', String(CONFIG.SCORE_CAP), '합계 ' + r.rawTotal + '점']);
    return rows;
  },

  drawScore() {
    const S = this.SCORE;
    noStroke();
    fill(...UI.COLOR.subInk);
    textStyle(BOLD);
    textSize(17);
    textAlign(LEFT, TOP);
    text('점수', S.x, S.y + 4);

    let y = S.y + 38;
    for (const [label, value, note] of this.scoreRows()) {
      fill(...UI.COLOR.ink);
      textStyle(NORMAL);
      textSize(20);
      textAlign(LEFT, TOP);
      text(label, S.x, y);
      textAlign(RIGHT, TOP);
      text(value, S.x + S.w, y);
      fill(...UI.COLOR.subInk);
      // 점수 풀이는 문장이라 프리텐다드로 쓴다. 항목 이름과 값은 마포다카포로 둔다.
      push();
      textFont(GameFont.body());
      const fit = UI.fitLines(note, S.w, 2, 15, 12);
      textSize(fit.size);
      UI.drawLines(fit.lines, S.x, y + 28, fit.size * 1.4, LEFT);
      pop();
      y += 28 + fit.lines.length * fit.size * 1.4 + 14;
    }

    stroke(...UI.COLOR.line);
    strokeWeight(1.5);
    line(S.x, y, S.x + S.w, y);
    noStroke();
    fill(...UI.COLOR.ink);
    textStyle(BOLD);
    textSize(26);
    textAlign(LEFT, TOP);
    text('최종 점수', S.x, y + 16);
    textAlign(RIGHT, TOP);
    text(String(this.result.total), S.x + S.w, y + 16);
  },

  isClickable(m) {
    return UI.inRect(m, this.RETRY_BUTTON);
  },

  click(p) {
    if (UI.inRect(p, this.RETRY_BUTTON)) {
      Sound.play('s15');
      Game.reset();
    }
  }
};
