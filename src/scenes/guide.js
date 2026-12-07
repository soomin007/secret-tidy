// 게임 방법 안내다. GUIDE를 한 페이지씩 보여 주고, 클릭이나 [다음]으로 넘긴다.
// [다음] 왼쪽의 [이전]은 앞 쪽으로 돌아가고, 첫 쪽에서는 오프닝의 마지막 줄로 돌아간다.
// [다음]은 주 단추라 짙은 틀, [이전]과 [건너뛰기]는 보조 단추라 밝은 종이 틀로 그린다. 오프닝과 달리 어두운 막 위라 밝은 틀이 잘 보인다(2026-12-07 사용자 결정).
// 마지막 페이지의 [시작]이나 어느 페이지에서든 [건너뛰기]를 누르면 타이머가 시작되고 방 전체로 간다.
// 마지막 페이지에서는 빈 곳을 눌러도 넘어가지 않는다. 실수로 타이머를 켜지 않게 하려는 것이다.
// 쪽마다 그 동작을 보여 주는 그림을 크게 두고, 그 아래에 쪽 제목과 원문 줄을 짧게 붙인다.
// 그림은 게임 화면의 그림(배경, 물건 레이어, 틀)을 줄여 조합하고, 점선 화살표와 손 표시를 더한다. 움직이지 않는다.
// 판정 물건이 누구 것인지는 메모를 읽어야 아는 것이 게임의 핵심이라, 분류를 말하는 그림에는 실제 물건 그림을 쓰지 않고 이름표만 둔다.

const SceneGuide = {
  SKIP_BUTTON: { x: 1104, y: 24, w: 150, h: 48, label: '건너뛰기' },
  NEXT_BUTTON: { x: 1040, y: 618, w: 200, h: 56 },
  PREV_BUTTON: { x: 820, y: 618, w: 200, h: 56, label: '이전' },
  PANEL: { x: 60, y: 96, w: 1160, h: 504 },
  TEXT_TOP: 448,   // 그림 아래 글자가 시작하는 y. 그림은 패널 위쪽 96~436 안에 그린다
  TEXT_BOTTOM: 546, // 글자가 내려갈 수 있는 맨 아래 y. 패널 아래 두 모서리의 장식이 y 550쯤에서 시작한다
  // 글줄이 많아 TEXT_TOP 아래에 들어가지 않는 쪽은 그림을 pictureDy만큼 올리고 글자를 textTop에서 시작한다.
  // 03쪽은 '주의할 점' 줄을 더해 원문이 세 줄이 되었다. 그림이 140~390에 있어서 24 올린다.
  // 06쪽은 그림이 375에서 끝나 그림은 그대로 두고 글자만 올린다. 올리지 않으면 글자가 16까지 줄어든다.
  RAISED: { 3: { pictureDy: -24, textTop: 380 }, 6: { pictureDy: 0, textTop: 416 } },

  // 쪽마다 그림 아래에 붙이는 원문 줄의 번호(GUIDE.pages[i].lines). 그림이 보여 주는 동작을 말하는 줄만 고르고,
  // 분위기를 내는 줄은 화면에 내지 않는다. 05쪽은 세 동작의 줄을 그림 밑 설명(CAPTIONS)으로 나눠 붙인다.
  // 03쪽의 '주의할 점' 줄은 전화가 힌트라고 알려 주는 유일한 줄이라 넣는다(2026-12-07 사용자 결정).
  // data/content.js의 문구는 그대로 두고 고르기만 한다.
  LINES: [[0, 2], [1], [0, 1], [0, 1, 2], [0, 1], [], [0, 1]],
  CAPTIONS: { 5: [1, 2, 3] },

  page: 0,

  enter() {
    this.page = 0;
  },

  update() {},

  isLast() {
    return this.page === GUIDE.pages.length - 1;
  },

  nextButton() {
    return Object.assign({ label: this.isLast() ? '시작' : '다음' }, this.NEXT_BUTTON);
  },

  // 그림 아래 글자의 자리와 크기. 쪽 제목 밑에 고른 원문 줄을 쓰고, 마지막 줄의 아래 끝이 TEXT_BOTTOM을 넘지 않을 때까지
  // 글자 크기를 20에서 15까지 줄인다. fits가 false면 15로도 들어가지 않는 것이다. e2e 1단계가 모든 쪽의 fits를 본다.
  textLayout(page) {
    const pg = GUIDE.pages[page];
    const p = this.PANEL;
    const raised = this.RAISED[page];
    const top = raised ? raised.textTop : this.TEXT_TOP;
    const linesTop = pg.title ? top + 42 : top;
    const lines = this.LINES[page].map(i => pg.lines[i]);
    let size = 20;
    let blocks = [];
    let bottom = linesTop;
    push();
    textStyle(NORMAL);
    for (; size >= 15; size--) {
      textSize(size);
      blocks = lines.map(l => UI.wrapLines(l, p.w - 80));
      const n = blocks.reduce((s, b) => s + b.length, 0);
      bottom = n ? linesTop + (n - 1) * size * 1.45 + size + (blocks.length - 1) * 6 : linesTop;
      if (bottom <= this.TEXT_BOTTOM) break;
    }
    pop();
    return { top, linesTop, size: Math.max(size, 15), blocks, bottom, fits: bottom <= this.TEXT_BOTTOM };
  },

  draw(m) {
    const pg = GUIDE.pages[this.page];
    const p = this.PANEL;
    Art.full('title_bg');
    noStroke();
    fill(...UI.COLOR.dark, 150);
    rect(0, 0, UI.W, UI.H);

    fill(...UI.COLOR.onDark);
    textStyle(BOLD);
    textSize(18);
    textAlign(LEFT, CENTER);
    text(GUIDE.title, p.x, 48);

    UI.drawPanel(p);

    const raised = this.RAISED[this.page];
    push();
    if (raised) translate(0, raised.pictureDy);
    this.PICTURES[this.page].call(this);
    pop();

    // 그림 아래 글자: 쪽 제목과 고른 원문 줄
    const t = this.textLayout(this.page);
    noStroke();
    fill(...UI.COLOR.ink);
    if (pg.title) {
      textStyle(BOLD);
      UI.fitTextSize(pg.title, p.w - 80, 26, 18);
      textAlign(LEFT, TOP);
      text(pg.title, p.x + 40, t.top);
    }
    textStyle(NORMAL);
    textSize(t.size);
    let y = t.linesTop;
    for (const b of t.blocks) {
      UI.drawLines(b, p.x + 40, y, t.size * 1.45, LEFT);
      y += b.length * t.size * 1.45 + 6;
    }

    fill(...UI.COLOR.subInk);
    textStyle(NORMAL);
    textSize(17);
    textAlign(RIGHT, BOTTOM);
    text((this.page + 1) + ' / ' + GUIDE.pages.length, p.x + p.w - 24, p.y + p.h - 14);

    const next = this.nextButton();
    UI.drawButton(next, { hover: UI.inRect(m, next), textSize: 22 });
    UI.drawButton(this.PREV_BUTTON, { hover: UI.inRect(m, this.PREV_BUTTON), variant: 'light', textSize: 22 });
    UI.drawButton(this.SKIP_BUTTON, { hover: UI.inRect(m, this.SKIP_BUTTON), variant: 'light', textSize: 19 });

    // 누르기 전에 타이머가 켜진다는 것을 알린다. 마지막 페이지에서는 [시작] 아래, 나머지 페이지에서는 [건너뛰기] 아래에 둔다.
    const note = '누르면 ' + UI.formatDuration(CONFIG.TIME_LIMIT_SEC) + ' 타이머가 시작돼요';
    fill(...UI.COLOR.onDark);
    textSize(15);
    if (this.isLast()) {
      textAlign(CENTER, TOP);
      text(note, next.x + next.w / 2, next.y + next.h + 8);
    } else {
      textAlign(RIGHT, TOP);
      text(note, this.SKIP_BUTTON.x + this.SKIP_BUTTON.w, this.SKIP_BUTTON.y + this.SKIP_BUTTON.h + 8);
    }
  },

  isClickable(m) {
    return !this.isLast() || UI.inRect(m, this.nextButton()) || UI.inRect(m, this.SKIP_BUTTON) || UI.inRect(m, this.PREV_BUTTON);
  },

  click(p) {
    if (UI.inRect(p, this.SKIP_BUTTON) || (this.isLast() && UI.inRect(p, this.nextButton()))) {
      Sound.play('s15');
      Game.startPlay();
      return;
    }
    if (UI.inRect(p, this.PREV_BUTTON)) {
      Sound.play('s15');
      if (this.page > 0) this.page -= 1;
      else Game.goTo('opening', { atEnd: true });
      return;
    }
    if (!this.isLast()) {
      Sound.play('s15');
      this.page += 1;
    }
  },

  // ---------- 그림 도구 ----------

  // (x, y)를 가운데로 하는 종이 이름표(ui_badge). 줄바꿈(\n)으로 두 줄을 쓸 수 있다. opts: { size }
  tag(x, y, label, opts = {}) {
    const size = opts.size || 16;
    const lines = label.split('\n');
    push();
    textStyle(BOLD);
    textSize(size);
    const w = Math.max(...lines.map(l => textWidth(l))) + 48;
    const h = lines.length * size * 1.25 + 22;
    Art.nine('ui_badge', { x: x - w / 2, y: y - h / 2, w, h });
    noStroke();
    fill(...UI.COLOR.ink);
    UI.drawLines(lines, x, y - (lines.length * size * 1.25) / 2 + size * 0.12, size * 1.25, CENTER);
    pop();
  },

  // HUD와 같은 모양의 타이머. (x, y)가 가운데다.
  timer(x, y, label, warn) {
    const box = { x: x - 80, y: y - 30, w: 160, h: 60 };
    push();
    Art.nine('ui_badge', box);
    if (warn) {
      noFill();
      stroke(...UI.COLOR.warning);
      strokeWeight(3);
      rect(box.x + 5, box.y + 5, box.w - 10, box.h - 10, 10);
    }
    Art.draw('icon_timer', box.x + 12, y - 17, 34, 34);
    noStroke();
    fill(...(warn ? UI.COLOR.warning : UI.COLOR.ink));
    textStyle(BOLD);
    textSize(30);
    textAlign(CENTER, CENTER);
    text(label, box.x + 12 + 34 + (box.w - 58) / 2, y + 1);
    pop();
  },

  // 게임 화면과 같은 놓는 곳 단추. type은 hide, trash, laundry다.
  spot(r, type, name) {
    push();
    Art.nine('ui_drop', r);
    Art.draw(SceneZone.SPOT_ICON[type], r.x + 12, r.y + (r.h - 36) / 2, 36, 36);
    noStroke();
    fill(...UI.COLOR.onDark);
    textStyle(BOLD);
    textAlign(LEFT, CENTER);
    UI.fitTextSize(name, r.w - 70, 16, 12);
    text(name, r.x + 56, r.y + r.h / 2 + 1);
    pop();
  },

  arrow(ax, ay, bx, by) {
    Geom.drawArrow({ x: ax, y: ay }, { x: bx, y: by });
  },

  // 엇갈린 ×표. 그 방향으로 하면 안 된다는 뜻이다.
  cross(x, y) {
    push();
    stroke(...UI.COLOR.warning);
    strokeWeight(4);
    line(x - 10, y - 10, x + 10, y + 10);
    line(x - 10, y + 10, x + 10, y - 10);
    pop();
  },

  // 얇은 테두리를 두른 그림 한 장. 줄인 화면을 종이 위에 놓은 것처럼 보이게 한다.
  frame(r) {
    push();
    noFill();
    stroke(...UI.COLOR.line);
    strokeWeight(2);
    rect(r.x, r.y, r.w, r.h);
    pop();
  },

  // 방 전체 화면(그림과 구역 이름표)을 box에 줄여 그린다. 방 좌표의 점을 바꾸는 함수를 돌려준다.
  miniRoom(box) {
    const s = box.w / UI.W;
    push();
    translate(box.x, box.y);
    scale(s);
    SceneRoom.drawRoom(null, false);
    pop();
    this.frame(box);
    return q => ({ x: box.x + q.x * s, y: box.y + q.y * s });
  },

  // 근접 컷(배경과 처음 자리의 물건 그림)을 box에 줄여 그린다.
  miniZone(zoneId, box) {
    const s = box.w / UI.W;
    push();
    translate(box.x, box.y);
    scale(s);
    Art.full('bg_' + zoneId);
    for (const obj of Objects.inZone(zoneId)) {
      if (obj.type !== 'spot') Art.layer(obj.id);
    }
    pop();
    this.frame(box);
  },

  // 레이어 그림 하나를 가운데 (cx, cy)에 k배로 그리고 그린 사각형을 돌려준다.
  piece(id, cx, cy, k) {
    const sz = Art.size(id);
    const r = { x: cx - sz.w * k / 2, y: cy - sz.h * k / 2, w: sz.w * k, h: sz.h * k };
    Art.draw(id, r.x, r.y, r.w, r.h);
    return r;
  },

  // 원문 줄을 그림 밑 설명으로 쓴다. (x, y)는 첫 줄 가운데 위, w는 폭이다.
  caption(str, x, y, w) {
    push();
    noStroke();
    fill(...UI.COLOR.ink);
    textStyle(NORMAL);
    const fit = UI.fitLines(str, w, 3, 17, 14);
    textSize(fit.size);
    UI.drawLines(fit.lines, x, y, fit.size * 1.4, CENTER);
    pop();
  },

  // ---------- 쪽마다의 그림 ----------

  PICTURES: [
    // 도입: 방과 5분 타이머, 문 앞에 온 남자친구
    function () {
      this.miniRoom({ x: 190, y: 136, w: 480, h: 270 });
      this.timer(930, 170, GameTimer.format(CONFIG.TIME_LIMIT_SEC));
      const bf = { x: 820, y: 230, w: 220, h: 124 };
      Art.draw('story_s1', bf.x, bf.y, bf.w, bf.h);
      this.frame(bf);
      this.tag(930, 384, '남자친구');
      this.arrow(808, 292, 690, 292);
    },

    // 01. 방 전체에서 구역을 누르면 근접 컷으로 들어간다.
    function () {
      const toMini = this.miniRoom({ x: 150, y: 140, w: 448, h: 252 });
      const t = toMini(SceneRoom.zoneCenter('desk'));
      this.arrow(618, 266, 700, 266);
      this.miniZone('desk', { x: 720, y: 140, w: 448, h: 252 });
      Geom.drawHand(t.x + 8, t.y + 4, 1.1);
    },

    // 02. 물건을 눌러 메모를 읽고, 전 남친 물건만 숨김 장소에 넣는다.
    function () {
      const it = this.piece('i05', 190, 214, 1);
      Geom.drawHand(it.x + it.w / 2 + 6, it.y + it.h / 2, 1);
      this.arrow(262, 214, 300, 214);
      const c = { x: 310, y: 126, w: 300, h: 200 };
      push();
      Art.nine('ui_memo', c);
      noStroke();
      fill(...UI.COLOR.ink);
      textStyle(BOLD);
      textSize(16);
      textAlign(LEFT, TOP);
      text('1차 관찰 메모', c.x + 30, c.y + 22);
      fill(...UI.COLOR.subInk);
      rect(c.x + 30, c.y + 52, 190, 7);
      rect(c.x + 30, c.y + 68, 150, 7);
      fill(...UI.COLOR.ink);
      text('2차 상세 사연', c.x + 30, c.y + 132);
      fill(...UI.COLOR.subInk, 140);
      rect(c.x + 30, c.y + 160, 220, 7);
      rect(c.x + 30, c.y + 176, 170, 7);
      pop();
      const detail = { x: c.x + 128, y: c.y + 86, w: 150, h: 38, label: '자세히 보기' };
      UI.drawButton(detail, { textSize: 15 });
      Geom.drawHand(detail.x + 112, detail.y + 24, 1);

      this.tag(730, 210, '전 남친의 흔적\n15개');
      this.tag(730, 360, '현 남친의 물품\n7개');
      this.tag(900, 360, '내 물건\n8개');
      this.spot({ x: 990, y: 190, w: 180, h: 52 }, 'hide', '숨김 장소');
      this.arrow(808, 212, 982, 216);
      this.arrow(948, 334, 1030, 252);
      this.cross(986, 296);
      this.tag(1060, 312, '감점', { size: 15 });
    },

    // 03. 고양이를 구역 하나에 끌어 놓으면, 근접 컷에서 내 물건 곁을 맴돈다.
    function () {
      const toMini = this.miniRoom({ x: 300, y: 140, w: 400, h: 225 });
      const t = toMini(SceneRoom.zoneCenter('desk'));
      UI.drawCat(180, 330, 110, false);
      Geom.drawHand(196, 352, 1);
      this.arrow(214, 290, t.x - 6, t.y + 10);
      this.tag(800, 330, '내 물건');
      this.tag(940, 250, '다른 물건');
      this.tag(1080, 330, '내 물건');
      UI.drawCat(800, 236, 96, false);
      this.arrow(840, 300, 1030, 300);
    },

    // 04. 사진을 누르면 10초 회상이 흐르고, 사진은 방 안 물건과 이어진 단서다.
    function () {
      const ph = this.piece('p2', 200, 230, 1.1);
      Geom.drawHand(ph.x + ph.w / 2 + 6, ph.y + ph.h / 2, 1);
      this.tag(200, 330, '사진');
      this.arrow(300, 230, 370, 230);
      const fb = { x: 386, y: 130, w: 360, h: 210 };
      push();
      noStroke();
      fill(...UI.COLOR.dark);
      rect(fb.x, fb.y, fb.w, fb.h);
      pop();
      Art.fit('p2_big', { x: fb.x + 16, y: fb.y + 16, w: 150, h: 140 });
      push();
      noStroke();
      fill(...UI.COLOR.onDark);
      textStyle(BOLD);
      textSize(20);
      textAlign(LEFT, CENTER);
      text('회상', fb.x + 190, fb.y + 60);
      textStyle(NORMAL);
      textSize(17);
      text('10초', fb.x + 190, fb.y + 96);
      pop();
      UI.drawProgress({ x: fb.x + 16, y: fb.y + 172, w: fb.w - 32, h: 18 }, 0.55);
      this.arrow(760, 236, 830, 236);
      this.timer(950, 176, '04:30');
      this.arrow(950, 214, 950, 262);
      this.timer(950, 300, '04:20');
    },

    // 05. 이불은 좌우로 쓸고, 얼룩은 문지르고, 쓰레기와 빨래는 제 통에 넣는다.
    function () {
      const lines = GUIDE.pages[5].lines;
      const [c1, c2, c3] = this.CAPTIONS[5].map(i => lines[i]);
      const capY = this.TEXT_TOP + 50;
      const bl = this.piece('c11', 250, 300, 0.6);
      this.arrow(250, bl.y - 26, 140, bl.y - 26);
      this.arrow(250, bl.y - 26, 360, bl.y - 26);
      Geom.drawHand(200, 300, 1.1);
      this.caption(c1, 250, capY, 330);

      this.piece('c12', 640, 280, 2.2);
      push();
      noFill();
      stroke(...UI.COLOR.line);
      strokeWeight(2.5);
      beginShape();
      for (let i = 0; i <= 8; i++) vertex(576 + i * 16, i % 2 ? 252 : 288);
      endShape();
      pop();
      Geom.drawHand(702, 286, 1.1);
      this.caption(c2, 640, capY, 330);

      this.piece('c02', 900, 210, 1.2);
      this.spot({ x: 1000, y: 186, w: 170, h: 50 }, 'trash', '휴지통');
      this.arrow(948, 210, 990, 210);
      this.piece('c06', 900, 340, 1);
      this.spot({ x: 1000, y: 316, w: 170, h: 50 }, 'laundry', '빨래 바구니');
      this.arrow(948, 340, 990, 340);
      this.caption(c3, 1030, capY, 330);
    },

    // 06. 시간이 다 되거나 [준비 완료]를 누르면 남자친구가 들어와 방을 본다.
    function () {
      this.timer(230, 176, '00:00', true);
      const ready = { x: 140, y: 268, w: 180, h: 56, label: '준비 완료' };
      UI.drawButton(ready, { textSize: 20 });
      Geom.drawHand(ready.x + 134, ready.y + 36, 1);
      this.arrow(320, 186, 500, 240);
      this.arrow(330, 296, 500, 280);
      this.miniRoom({ x: 516, y: 150, w: 400, h: 225 });
      const bf = { x: 960, y: 190, w: 200, h: 113 };
      Art.draw('story_s1', bf.x, bf.y, bf.w, bf.h);
      this.frame(bf);
      this.tag(1060, 334, '남자친구');
      this.arrow(950, 250, 900, 270);
    }
  ]
};
