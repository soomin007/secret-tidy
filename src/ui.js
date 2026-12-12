// 여러 장면이 함께 쓰는 화면 도구를 모은다. 색, 글자 줄 나누기, 버튼, HUD, 대사 창, 이름표, DEBUG 표시가 여기 있다.
// 모든 좌표는 1280×720 논리 좌표이고, 창 크기에 맞춘 확대와 축소는 sketch.js가 맡는다.
// 버튼, 대사 창, 메모 카드, 이름표, 패널은 팀이 그린 틀 그림(ui_*)을 Art.nine으로 늘려 그리고, 글자만 여기서 쓴다.

const UI = {
  W: 1280,
  H: 720,

  COLOR: {
    margin: [17, 17, 17],          // 1280×720 바깥 여백
    paper: [246, 228, 196],        // 그림 바탕의 종이 색. 그림이 없는 곳(불러오는 중, 결과 화면)의 바탕
    dark: [38, 30, 24],            // 회상과 통화 뒤에 까는 막
    ink: [58, 36, 24],             // 기본 글자(밝은 틀 위)
    subInk: [128, 96, 70],         // 보조 글자, 지문
    onDark: [255, 244, 222],       // 어두운 틀(버튼, 이름표, 놓는 곳) 위 글자
    subOnDark: [226, 204, 170],
    line: [92, 56, 34],            // 테두리, 화살표
    highlight: [255, 204, 82, 175], // 메모의 판정 구절에 까는 형광펜 띠
    warning: [196, 52, 44],        // WARNING_SEC 이하 타이머
    debug: [220, 0, 160],          // 디버그 판정 영역
    debugBadge: [255, 214, 0]
  },

  // HUD 자리. 물건 그림은 y 110 아래에 있다.
  PLACE_BOX: { x: 16, y: 16, w: 120, h: 48 },
  BACK_BUTTON: { x: 148, y: 16, w: 150, h: 48, label: '방 전체로' },
  TIMER_BOX: { x: 1114, y: 16, w: 150, h: 56 },
  TIMER_ICON: 34,
  // 소리 단추. 근접 컷에서는 [처음으로]와 타이머 사이, 안내에서는 [안내 건너뛰기] 왼쪽에 온다.
  SOUND_BUTTON: { x: 1058, y: 20, w: 48, h: 48 },
  // [처음으로] 단추(src/kiosk.js). 시작 화면이 아닌 모든 화면에서 소리 단추 바로 왼쪽, 같은 자리에 둔다.
  HOME_BUTTON: { x: 1002, y: 20, w: 48, h: 48 },
  // [수첩] 단추. [처음으로] 단추 왼쪽이다.
  NOTEBOOK_BUTTON: { x: 930, y: 16, w: 64, h: 48, label: '수첩' },
  // 화면 왼쪽 아래 메모 카드 자리(x 16~836, y 560~704). 오른쪽 옆은 놓는 곳 단추 묶음(LAYOUT.dropGrid)이다.
  // 2026-12-11에 오른쪽 아래 구석의 큰 휴지통을 피하려고 폭을 1200에서 1020으로 줄였고, 12-12에 단추 묶음 옆에 맞춰 820으로 줄였다.
  MEMO_CARD: { x: 16, y: 560, w: 820, h: 144 },
  MEMO_MIN_SIZE: 14,   // 메모 글이 넘칠 때 줄이는 글자 크기의 하한. 판정 물건 30개 모두 이 크기 이상으로 들어가는지 e2e 3단계가 본다
  // 오프닝, 통화, 엔딩이 함께 쓰는 대사 창
  DIALOGUE: { x: 60, y: 520, w: 1160, h: 180 },

  // 임시 데이터의 이름은 '[임시]'로 시작한다. 화면에는 그 머리말을 빼고 쓴다.
  plain(str) {
    return String(str).replace(/^\[임시\]\s*/, '');
  },

  // 기획서 문구의 줄표(U+2014)는 화면에 내지 않는다. 띄어 쓴 줄표(장면 이름, 안내 제목)는 가운데 점으로,
  // 말끝이나 소리 끝에 붙은 줄표는 말줄임표로 바꾼다. data/content.js 파일은 받은 그대로 둔다.
  tidyText(str) {
    return str.replace(/ \u2014 /g, ' · ').replace(/\u2014/g, '…');
  },

  // 기획서 데이터의 모든 문자열에 tidyText를 한 번 적용한다. setup()이 부른다.
  tidyContent() {
    const walk = obj => {
      for (const k of Object.keys(obj)) {
        if (typeof obj[k] === 'string') obj[k] = this.tidyText(obj[k]);
        else if (obj[k] && typeof obj[k] === 'object') walk(obj[k]);
      }
    };
    for (const data of [STORY, GUIDE, ITEMS, PHOTOS, CALLS, ENDINGS]) walk(data);
  },

  inRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  },

  // 글자를 maxW 폭 안에 들어가게 여러 줄로 나눈다. 지금 글자 크기와 굵기로 잰다.
  // 띄어쓰기에서 끊고, 한 낱말이 한 줄보다 길 때만 글자 단위로 끊는다.
  wrapLines(str, maxW) {
    const out = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const next = line ? line + ' ' + word : word;
        if (textWidth(next) <= maxW) {
          line = next;
          continue;
        }
        if (line) out.push(line);
        if (textWidth(word) <= maxW) {
          line = word;
          continue;
        }
        line = '';
        for (const ch of word) {
          if (textWidth(line + ch) > maxW && line) {
            out.push(line);
            line = ch;
          } else {
            line += ch;
          }
        }
      }
      out.push(line);
    }
    return out;
  },

  // maxLines 줄 안에 들어갈 때까지 글자 크기를 줄여 { size, lines }를 돌려준다. 다 줄여도 넘치면 넘친 채로 돌려준다.
  fitLines(str, maxW, maxLines, size, minSize) {
    let lines = [];
    for (let s = size; s >= minSize; s--) {
      textSize(s);
      lines = this.wrapLines(str, maxW);
      if (lines.length <= maxLines) return { size: s, lines };
    }
    return { size: minSize, lines };
  },

  // 글자가 maxW 안에 한 줄로 들어갈 때까지 크기를 줄이고, 실제로 쓴 크기를 돌려준다.
  fitTextSize(str, maxW, size, minSize) {
    textSize(size);
    while (size > minSize && textWidth(str) > maxW) {
      size -= 1;
      textSize(size);
    }
    return size;
  },

  // 글자의 세로 범위를 잴 때 쓰는 한글 표본. 줄마다 재면 받침이나 문장 부호에 따라 줄 위치가 들쭉날쭉해서 표본 하나로 잰다.
  GLYPH_SAMPLE: '한글 물건을 책상 위에',
  glyphCache: {},

  // 지금 글꼴, 굵기, 크기로 쓴 한글이 기준선 위로 올라가는 높이(asc)와 아래로 내려가는 깊이(desc).
  // p5는 textFont, textStyle, textSize를 부르는 즉시 캔버스 글꼴을 바꾸므로 캔버스에서 바로 잰다.
  // 글꼴을 받기 전에 잰 값은 기본 글꼴의 것이라 기억하지 않는다.
  glyphBox() {
    const key = drawingContext.font;
    const hit = this.glyphCache[key];
    if (hit) return hit;
    const m = drawingContext.measureText(this.GLYPH_SAMPLE);
    const g = { asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent };
    if (GameFont.settled()) this.glyphCache[key] = g;
    return g;
  },

  // y부터 높이 leading인 줄 칸의 가운데에 글자가 오게 하는 기준선 y. 지금 글꼴로 잰다.
  // TOP 정렬은 글자 윗끝을 y에 붙여서, 줄 간격의 빈 곳이 모두 글자 아래로 몰렸다.
  lineBaseline(y, leading) {
    const g = this.glyphBox();
    return y + leading / 2 + (g.asc - g.desc) / 2;
  },

  // 여러 줄을 (x, y)부터 leading 간격의 줄 칸에 쓴다. 글자는 줄 칸마다 세로 가운데에 놓인다. align은 LEFT나 CENTER다.
  // 글 덩어리는 y부터 y + 줄 수 × leading까지 차지한다.
  drawLines(lines, x, y, leading, align) {
    textAlign(align, BASELINE);
    const base = this.lineBaseline(y, leading);
    lines.forEach((l, i) => text(l, x, base + i * leading));
  },

  // 300 → "5분", 270 → "4분 30초", 45 → "45초"
  formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    if (m === 0) return s + '초';
    if (s === 0) return m + '분';
    return m + '분 ' + s + '초';
  },

  // 버튼 하나. opts: { hover, disabled, variant: 'light', textSize, reserveRight(오른쪽에 글자를 쓰지 않고 비워 둘 폭) }
  // 기본 버튼은 짙은 빨강 틀(높이 56 이상이면 ui_button_l, 아니면 ui_button_s), light는 밝은 종이 틀(ui_choice)이다.
  // 글자가 길면 두 줄까지 나눠 쓴다(통화 선택지).
  drawButton(btn, opts = {}) {
    const light = opts.variant === 'light';
    const hover = opts.hover && !opts.disabled;
    let frame = light ? 'ui_choice' : (btn.h >= 56 ? 'ui_button_l' : 'ui_button_s');
    if (hover) frame += '_hover';
    push();
    Art.nine(frame, btn, opts.disabled ? 0.45 : 1);
    // 단추 글자는 마포다카포로 쓰고, 통화 선택지처럼 길게 읽는 단추만 opts.font를 'body'로 넘겨 프리텐다드로 쓴다.
    textFont(opts.font === 'body' ? GameFont.body() : GameFont.family());

    noStroke();
    fill(...(light ? this.COLOR.ink : this.COLOR.onDark));
    textStyle(opts.bold === false ? NORMAL : BOLD);
    const fit = this.fitLines(btn.label, btn.w - 36 - (opts.reserveRight || 0), opts.maxLines || 1, opts.textSize || 20, 12);
    textSize(fit.size);
    const leading = fit.size * 1.4;
    const top = btn.y + btn.h / 2 - (fit.lines.length * leading) / 2;
    if (opts.align === 'left') this.drawLines(fit.lines, btn.x + 28, top, leading, LEFT);
    else this.drawLines(fit.lines, btn.x + btn.w / 2, top, leading, CENTER);
    pop();
  },

  // 이름표(ui_nametag). 물건 이름, 구역 이름, 대사 창의 말하는 사람을 쓴다. 글자는 두 줄까지 나눈다.
  drawNameTag(r, label, opts = {}) {
    push();
    Art.nine('ui_nametag', r);
    noStroke();
    fill(...this.COLOR.onDark);
    textStyle(opts.bold === false ? NORMAL : BOLD);
    if (opts.size) {
      textSize(opts.size);
      textAlign(CENTER, CENTER);
      text(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
    } else {
      this.drawBoxLabel(label, r, opts.maxLines);
    }
    pop();
  },

  // 짧은 알림(놓기 거절, 다음 할 일 권하기). (cx, cy)를 가운데로 이름표 틀에 한 줄로 쓰고, 화면 밖으로 나가지 않게 민다.
  // alpha는 0~1이다. 그린 사각형을 돌려준다.
  drawToast(str, cx, cy, alpha = 1) {
    push();
    textStyle(BOLD);
    textSize(18);
    const w = Math.ceil(textWidth(str)) + 40;
    const h = 44;
    const r = { x: Math.max(8, Math.min(this.W - 8 - w, cx - w / 2)), y: Math.max(8, Math.min(this.H - 8 - h, cy - h / 2)), w, h };
    Art.nine('ui_nametag', r, alpha);
    noStroke();
    fill(...this.COLOR.onDark, 255 * alpha);
    textAlign(CENTER, CENTER);
    text(str, r.x + r.w / 2, r.y + r.h / 2 + 1);
    pop();
    return r;
  },

  // 밝은 종이 패널(ui_panel). 확인 창, 숨긴 물건 목록, 엔딩 제목, 게임 방법 안내가 쓴다.
  drawPanel(r) {
    Art.nine('ui_panel', r);
  },

  // 진행 막대(ui_progress_bg, ui_progress_fill). ratio는 0~1이다.
  drawProgress(r, ratio) {
    Art.nine('ui_progress_bg', r);
    const w = r.w * Math.max(0, Math.min(1, ratio));
    if (w < 1) return;
    // 채운 막대는 둥근 끝이 찌그러지지 않게 잘라서 그린다.
    push();
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.rect(r.x, r.y, w, r.h);
    drawingContext.clip();
    Art.nine('ui_progress_fill', r);
    drawingContext.restore();
    pop();
  },

  // 방 전체와 근접 컷 위쪽 HUD. 왼쪽 위에 지금 있는 곳의 이름, 오른쪽 위에 남은 시간을 둔다.
  // opts: { place, back(근접 컷이면 true), backHover, notebook([수첩] 단추를 그릴지), notebookHover,
  //        blocked(겹친 창이나 드래그 때문에 버튼이 반응하지 않음), hiddenCount }
  drawHud(opts) {
    push();
    const pb = this.PLACE_BOX;
    Art.nine('ui_badge', pb);
    noStroke();
    fill(...this.COLOR.ink);
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    this.fitTextSize(opts.place, pb.w - 24, 22, 14);
    text(opts.place, pb.x + pb.w / 2, pb.y + pb.h / 2 + 1);

    if (opts.back) {
      this.drawButton(this.BACK_BUTTON, { hover: opts.backHover && !opts.blocked, textSize: 19 });
    }
    if (opts.notebook) {
      this.drawButton(this.NOTEBOOK_BUTTON, { hover: opts.notebookHover && !opts.blocked, textSize: 19 });
    }

    if (opts.hiddenCount !== null && opts.hiddenCount !== undefined) {
      const r = LAYOUT.hiddenCount;
      Art.nine('ui_badge', r);
      fill(...this.COLOR.ink);
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      this.fitTextSize('숨긴 물건 ' + opts.hiddenCount + '개', r.w - 24, 17, 12);
      text('숨긴 물건 ' + opts.hiddenCount + '개', r.x + r.w / 2, r.y + r.h / 2 + 1);
    }

    // 타이머: 종이 틀 왼쪽에 시계 아이콘, 오른쪽에 남은 시간. WARNING_SEC 이하면 빨간 글자와 테두리로 바뀐다.
    const warn = GameTimer.isWarning(CONFIG);
    const box = this.TIMER_BOX;
    Art.nine('ui_badge', box);
    if (warn) {
      noFill();
      stroke(...this.COLOR.warning);
      strokeWeight(3);
      rect(box.x + 5, box.y + 5, box.w - 10, box.h - 10, 10);
      noStroke();
    }
    const ic = this.TIMER_ICON;
    Art.draw('icon_timer', box.x + 12, box.y + (box.h - ic) / 2, ic, ic);
    fill(...(warn ? this.COLOR.warning : this.COLOR.ink));
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    textSize(30);
    text(GameTimer.format(GameTimer.remaining), box.x + 12 + ic + (box.w - 24 - ic) / 2, box.y + box.h / 2 + 1);
    pop();
  },

  // 대사 창(ui_dialog). line은 { speaker, text }이고, speaker가 빈 문자열이면 지문이라 이름 없이 보조 글자색으로 쓴다.
  // line.strong은 대사가 아닌 게임 안내 줄(엔딩의 '놓친 물건')이라 짙은 굵은 글씨로 쓴다.
  // 말하는 사람의 이름은 창 왼쪽 위에 이름표로 붙인다.
  // 글은 Typer가 한 글자씩 보여 준다(src/typer.js). opts.more가 true면 줄이 다 나온 뒤에
  // 오른쪽 아래에 '누르면 다음 줄'이라는 뜻의 작은 세모를 그린다.
  drawDialogue(line, opts = {}) {
    const d = this.DIALOGUE;
    push();
    Art.nine('ui_dialog', d);

    const narration = !line.speaker;
    if (!narration) {
      textStyle(BOLD);
      textSize(20);
      const w = Math.max(120, textWidth(line.speaker) + 48);
      this.drawNameTag({ x: d.x + 40, y: d.y + this.DIALOGUE_TAG_BOTTOM - 42, w, h: 42 }, line.speaker, { size: 20 });
    }

    noStroke();
    textFont(GameFont.body());
    textStyle(line.strong ? BOLD : NORMAL);
    fill(...(narration && !line.strong ? this.COLOR.subInk : this.COLOR.ink));
    Typer.see(line);
    const fit = this.fitLines(line.text, d.w - 96, 4, 23, 16);
    textSize(fit.size);
    this.drawLines(Typer.visibleLines(line.text, fit.lines), d.x + 48, this.dialogueTop(fit.size), fit.size * 1.55, LEFT);

    if (opts.more && !Typer.busy()) {
      fill(...this.COLOR.subInk);
      const ax = d.x + d.w - 46;
      const ay = d.y + d.h - 32;
      triangle(ax - 9, ay - 5, ax + 9, ay - 5, ax, ay + 6);
    }
    pop();
  },

  DIALOGUE_LINES: 4,      // 대사 창에 쓰는 가장 많은 줄 수
  DIALOGUE_TAG_BOTTOM: 20, // 창 위 끝에서 말하는 사람 이름표 아래 끝까지

  // 대사 창 글의 첫 줄 칸 위 y. 글은 타자기처럼 위에서부터 나오므로 줄 수와 상관없이 같은 자리에서 시작한다.
  // 네 줄을 다 채웠을 때 글 덩어리가 이름표 아래 끝과 틀 테두리 안쪽 아래 사이의 가운데에 오는 자리다.
  dialogueTop(size) {
    const d = this.DIALOGUE;
    const mid = (d.y + this.DIALOGUE_TAG_BOTTOM + Art.inner('ui_dialog', d).bottom) / 2;
    return mid - (this.DIALOGUE_LINES * size * 1.55) / 2;
  },

  LABEL_LEADING: 1.2,   // 이름표 글자의 줄 간격(글자 크기 대비)

  // 물건 이름표에 쓸 이름. 이름표 폭(좌우 8px씩 띄움)과 높이(위아래 2px씩 띄움) 안에 두 줄 이내로 들어가게
  // 글자 크기를 16부터 14까지 줄인다. 다 줄여도 넘치면 넘친 채로 돌려준다.
  // tools/e2e.js가 모든 물건에 대해 이 결과를 그대로 받아 14px 이상, 두 줄 이내, 이름표 안인지 확인한다.
  fitBoxLabel(label, r, maxLines = 2) {
    let lines = [];
    for (let s = 16; s >= 14; s--) {
      textSize(s);
      lines = this.wrapLines(label, r.w - 16);
      if (lines.length <= maxLines && lines.length * s * this.LABEL_LEADING <= r.h - 4) return { size: s, lines };
    }
    return { size: 14, lines };
  },

  // 이름표 가운데에 이름을 쓴다. 지금 채우기 색과 굵기를 그대로 쓴다.
  drawBoxLabel(label, r, maxLines) {
    const fit = this.fitBoxLabel(label, r, maxLines);
    textSize(fit.size);
    const leading = fit.size * this.LABEL_LEADING;
    const top = r.y + r.h / 2 - (fit.lines.length * leading) / 2;
    this.drawLines(fit.lines, r.x + r.w / 2, top, leading, CENTER);
  },

  // 메모 글(text)을 줄로 나눈 lines에서 판정 구절(phrases)이 걸친 곳마다 형광펜 띠를 깐다. 글자보다 먼저 그린다.
  // 구절이 줄을 넘어가면 줄마다 따로 깐다. 지금 글꼴과 크기로 잰다. 띠는 drawLines가 쓰는 글자의 세로 범위를
  // 위아래 BAND_PAD만큼 넉넉히 덮어서, 띠의 세로 가운데가 글자 가운데와 같다. size는 예전 호출과 맞추려고 받기만 한다.
  BAND_PAD: 1,
  clueBandRows(lines, y, leading) {
    const g = this.glyphBox();
    const base = this.lineBaseline(y, leading);
    return lines.map((l, i) => ({ y: base + i * leading - g.asc - this.BAND_PAD, h: g.asc + g.desc + this.BAND_PAD * 2 }));
  },

  drawClueBands(text, lines, phrases, x, y, leading, size) {
    if (!phrases || !phrases.length) return;
    const rows = this.clueBandRows(lines, y, leading);
    let pos = 0;
    const starts = lines.map(l => {
      const at = text.indexOf(l, pos);
      if (at >= 0) pos = at + l.length;
      return at;
    });
    noStroke();
    fill(...this.COLOR.highlight);
    for (const ph of phrases) {
      const a = text.indexOf(ph);
      if (a < 0) continue;
      const b = a + ph.length;
      lines.forEach((l, i) => {
        const s = starts[i];
        const from = Math.max(a, s);
        const to = Math.min(b, s + l.length);
        if (s < 0 || from >= to) return;
        const x0 = x + textWidth(l.slice(0, from - s));
        rect(x0 - 2, rows[i].y, textWidth(l.slice(from - s, to - s)) + 4, rows[i].h);
      });
    }
  },

  // 메모 글의 좌우 여백. 틀(ui_memo)의 네 모서리에 열매와 잎 장식이 있고 그 모서리 조각이 화면에서 61px 폭이라, 글이 그 바깥에서 시작하고 끝나게 한다.
  // 2026-12-12에 카드를 144px 높이로 줄이자 네 줄 메모의 첫 줄과 마지막 줄이 장식 높이에 들어가, 여백 44px로는 글이 장식에 걸쳤다. check.js가 본다.
  MEMO_SIDE: 64,
  MEMO_PAD: 5,        // 글이 칸을 다 쓸 때 줄 칸과 틀 테두리 안쪽 사이의 여백. 줄 칸 안의 빈 곳을 더하면 글자는 8px 넘게 떨어진다
  MEMO_NAME_GAP: 4,   // 이름 줄 칸과 메모 첫 줄 칸 사이
  MEMO_BLOCK_GAP: 4,  // memo1과 memo2 사이
  MEMO_NAME_SIZE: 22,

  // 메모 카드 글의 배치. 두 메모가 카드 안에 들어갈 때까지 글자 크기를 MEMO_MIN_SIZE까지 줄인다.
  // fits가 false면 가장 작은 크기로도 넘친 것이다. e2e 3단계가 판정 물건 30개 모두 fits인지 본다.
  // 이름과 메모 글 덩어리는 틀 테두리 안쪽의 세로 가운데에 둔다. 글자 위아래의 빈 곳이 같도록 줄 칸이 아니라 글자 범위로 맞추고,
  // 칸을 다 쓰면 위에서부터 MEMO_PAD만큼 띄워 쓴다. nameTop은 이름 줄 칸 위, blockTops는 memo1과 memo2의 첫 줄 칸 위다.
  memoLayout(item) {
    const c = this.MEMO_CARD;
    const inner = Art.inner('ui_memo', c);
    const room0 = inner.bottom - inner.top - this.MEMO_PAD * 2;
    push();
    textFont(GameFont.body());
    textStyle(BOLD);
    const nameSize = this.fitTextSize(item.name, c.w - 2 * this.MEMO_SIDE, this.MEMO_NAME_SIZE, 14);
    textSize(nameSize);
    const nameLead = nameSize * 1.4;
    const nameGlyph = this.glyphBox();
    textStyle(NORMAL);
    const texts = [item.memo1, item.memo2].filter(Boolean);
    const maxW = c.w - 2 * this.MEMO_SIDE;
    const room = room0 - nameLead - this.MEMO_NAME_GAP;
    let size = 18;
    let blocks = [];
    let fits = false;
    let memoH = 0;
    for (; size >= this.MEMO_MIN_SIZE; size--) {
      textSize(size);
      blocks = texts.map(t => this.wrapLines(t, maxW));
      const lines = blocks.reduce((n, b) => n + b.length, 0);
      memoH = lines * size * 1.4 + (blocks.length - 1) * this.MEMO_BLOCK_GAP;
      if (memoH <= room) {
        fits = true;
        break;
      }
    }
    size = Math.max(size, this.MEMO_MIN_SIZE);
    textSize(size);
    const memoGlyph = this.glyphBox();
    pop();

    // 첫 줄 칸 위에서 이름 글자 윗끝까지, 마지막 줄 글자 아랫끝에서 줄 칸 아래까지의 빈 곳
    const padTop = nameLead / 2 - (nameGlyph.asc + nameGlyph.desc) / 2;
    const padBottom = (size * 1.4) / 2 - (memoGlyph.asc + memoGlyph.desc) / 2;
    const total = nameLead + this.MEMO_NAME_GAP + memoH;
    const ink = total - padTop - padBottom;
    const centered = inner.top + (inner.bottom - inner.top - ink) / 2 - padTop;
    const nameTop = Math.max(inner.top + this.MEMO_PAD, centered);
    const blockTops = [];
    let y = nameTop + nameLead + this.MEMO_NAME_GAP;
    for (const b of blocks) {
      blockTops.push(y);
      y += b.length * size * 1.4 + this.MEMO_BLOCK_GAP;
    }
    return { size, texts, blocks, fits, nameSize, nameTop, blockTops, inner };
  },

  // 메모 카드(ui_memo). 글은 프리텐다드로 쓴다. 이름을 굵게 쓰고 그 아래에 memo1과 memo2를 이어서 같은 진한 색으로 쓴다.
  drawMemoCard(item) {
    const c = this.MEMO_CARD;
    const lay = this.memoLayout(item);
    push();
    Art.nine('ui_memo', c);

    noStroke();
    textFont(GameFont.body());
    fill(...this.COLOR.ink);
    textStyle(BOLD);
    textSize(lay.nameSize);
    this.drawLines([item.name], c.x + this.MEMO_SIDE, lay.nameTop, lay.nameSize * 1.4, LEFT);

    textStyle(NORMAL);
    const size = lay.size;
    textSize(size);
    const clues = typeof CLUES !== 'undefined' ? CLUES[item.id] : null;
    lay.blocks.forEach((b, i) => {
      this.drawClueBands(lay.texts[i], b, clues, c.x + this.MEMO_SIDE, lay.blockTops[i], size * 1.4, size);
      fill(...this.COLOR.ink);
      this.drawLines(b, c.x + this.MEMO_SIDE, lay.blockTops[i], size * 1.4, LEFT);
    });
    pop();
  },

  // 디버그 표시: 판정 영역 테두리와 이름표
  drawDebugFrame(r, label) {
    push();
    noFill();
    stroke(...this.COLOR.debug);
    strokeWeight(1);
    rect(r.x, r.y, r.w, r.h);
    if (label) {
      noStroke();
      fill(...this.COLOR.debug);
      textStyle(NORMAL);
      textSize(11);
      textAlign(LEFT, BOTTOM);
      text(label, r.x, r.y - 1);
    }
    pop();
  },

  // 디버그 표시: 아이소메트릭 블록의 판정 윤곽(다각형 목록)과 이름표
  drawDebugOutline(polys, label) {
    push();
    noFill();
    stroke(...this.COLOR.debug);
    strokeWeight(1);
    for (const poly of polys) {
      beginShape();
      for (const q of poly) vertex(q.x, q.y);
      endShape(CLOSE);
    }
    if (label) {
      const r = Geom.bbox(polys);
      noStroke();
      fill(...this.COLOR.debug);
      textStyle(NORMAL);
      textSize(11);
      textAlign(LEFT, BOTTOM);
      text(label, r.x, r.y - 1);
    }
    pop();
  },

  // 소리 단추. 밝은 종이 틀 안에 스피커를 그리고, 소리를 끄면 물결 대신 X를 그린다.
  // 마우스를 올리면 단추 왼쪽 아래에 누르면 일어날 일을 이름표로 띄운다. 바로 아래에 띄우면 안내의 [건너뛰기] 아래 문구를 가리고,
  // 바로 왼쪽에 띄우면 옷장과 바닥 근접 컷의 [빨래 바구니]와 겹친다.
  drawSoundButton(on, hover) {
    const b = this.SOUND_BUTTON;
    push();
    Art.nine(hover ? 'ui_choice_hover' : 'ui_choice', b);
    const cx = b.x + b.w / 2 - 3;
    const cy = b.y + b.h / 2;
    noStroke();
    fill(...this.COLOR.ink);
    rect(cx - 11, cy - 4, 5, 8);
    quad(cx - 6, cy - 4, cx + 1, cy - 10, cx + 1, cy + 10, cx - 6, cy + 4);
    noFill();
    stroke(...this.COLOR.ink);
    strokeWeight(2.4);
    strokeCap(ROUND);
    if (on) {
      arc(cx + 2, cy, 12, 12, -0.85, 0.85, OPEN);
      arc(cx + 2, cy, 22, 22, -0.85, 0.85, OPEN);
    } else {
      line(cx + 6, cy - 5, cx + 14, cy + 5);
      line(cx + 6, cy + 5, cx + 14, cy - 5);
    }
    pop();
    if (!hover) return;
    const label = on ? '소리 끄기' : '소리 켜기';
    push();
    textStyle(BOLD);
    textSize(15);
    const w = textWidth(label) + 28;
    pop();
    this.drawNameTag({ x: b.x + 10 - w, y: b.y + b.h + 8, w, h: 30 }, label, { size: 15 });
  },

  // [처음으로] 단추. 소리 단추와 같은 종이 틀 안에 지붕과 문이 있는 집을 그린다.
  // 마우스를 올리면 단추 바로 아래 가운데에 이름표를 띄운다.
  drawHomeButton(hover) {
    const b = this.HOME_BUTTON;
    push();
    Art.nine(hover ? 'ui_choice_hover' : 'ui_choice', b);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2 + 1;
    noFill();
    stroke(...this.COLOR.ink);
    strokeWeight(2.4);
    strokeJoin(ROUND);
    strokeCap(ROUND);
    beginShape();
    vertex(cx - 12, cy - 1);
    vertex(cx, cy - 12);
    vertex(cx + 12, cy - 1);
    endShape();
    beginShape();
    vertex(cx - 8, cy - 4);
    vertex(cx - 8, cy + 10);
    vertex(cx + 8, cy + 10);
    vertex(cx + 8, cy - 4);
    endShape();
    noStroke();
    fill(...this.COLOR.ink);
    rect(cx - 3, cy + 3, 6, 7);
    pop();
    if (!hover) return;
    const label = Kiosk.TIP;
    push();
    textStyle(BOLD);
    textSize(15);
    const w = textWidth(label) + 28;
    pop();
    this.drawNameTag({ x: b.x + b.w / 2 - w / 2, y: b.y + b.h + 8, w, h: 30 }, label, { size: 15 });
  },

  // 시험 모드(주소 끝 ?sound=test)에서 지금 나는 소리를 화면 왼쪽에 적는다. 디버그 표시와 같은 모양이다.
  drawSoundCaptions(lines) {
    if (!lines.length) return;
    push();
    textStyle(NORMAL);
    textSize(13);
    const w = Math.max(...lines.map(l => textWidth(l))) + 20;
    noStroke();
    fill(0, 0, 0, 180);
    rect(16, 110, w, lines.length * 19 + 10);
    fill(255, 236, 120);
    textAlign(LEFT, CENTER);
    lines.forEach((l, i) => text(l, 26, 125 + i * 19));
    pop();
  },

  // 디버그 표시(D)를 켜면 타이머 아래에 실시간 점수와 지금 끝나면 나올 엔딩을 띄운다.
  drawDebugInfo(lines) {
    push();
    textStyle(NORMAL);
    textSize(13);
    const w = Math.max(...lines.map(l => textWidth(l))) + 20;
    const x = this.TIMER_BOX.x + this.TIMER_BOX.w - w;
    noStroke();
    fill(0, 0, 0, 180);
    rect(x, 80, w, lines.length * 19 + 10);
    fill(255, 236, 120);
    textAlign(LEFT, CENTER);
    lines.forEach((l, i) => text(l, x + 10, 95 + i * 19));
    pop();
  },

  // 디버그 표시나 일시정지가 켜져 있으면 HUD의 [방 전체로] 아래에 띄워, 테스트 화면을 실제 플레이로 착각하지 않게 한다.
  // 놓는 곳 단추, 메모 카드, [준비 완료]와 겹치지 않는 자리다.
  drawDebugBadge(paused) {
    const label = paused ? 'DEBUG 일시정지' : 'DEBUG';
    push();
    textStyle(BOLD);
    textSize(15);
    const w = textWidth(label) + 20;
    noStroke();
    fill(...this.COLOR.debugBadge);
    rect(148, 74, w, 28);
    fill(0);
    textAlign(LEFT, CENTER);
    text(label, 158, 88);
    pop();
  }
};
