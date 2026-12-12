// 그림 파일(art/<id>.webp)을 불러오고 그리는 도구다. 파일 목록, 자른 자리, 판정 격자는 tools/art.js가 만든 data/art.js에 있다.
// 그림은 1920×1080 기준이라 ART_SCALE(1.5)로 나눠 1280×720 논리 좌표에 그린다.
// <img> 요소로 불러오므로 file:// 주소에서도 열린다(fetch를 쓰지 않는다). 게임은 캔버스 화소를 읽지 않고,
// 물건을 눌렀는지는 미리 만든 격자(ART_FILES[id].mask)로 본다.
// 불러오는 순간에는 p5나 문서를 건드리지 않는다. tools/check.js가 이 파일을 브라우저 없이 불러온다.

const Art = {
  // 틀 그림의 모서리 크기(원본 화소, [가로, 세로]). nine()이 모서리는 그대로 두고 변과 가운데만 늘린다.
  // 세로 모서리는 그림 높이의 절반보다 작아야 가운데 줄이 남는다(ui_badge는 높이 66이라 30).
  NINE: {
    ui_panel: [150, 150],
    ui_dialog: [96, 96],
    ui_memo: [92, 92],
    ui_choice: [72, 50],
    ui_choice_hover: [72, 50],
    ui_badge: [44, 30],
    ui_nametag: [22, 22],
    ui_button_l: [32, 32],
    ui_button_l_hover: [32, 32],
    ui_button_s: [24, 24],
    ui_button_s_hover: [24, 24],
    ui_drop: [28, 28],
    ui_drop_hover: [28, 28],
    ui_progress_bg: [15, 14],
    ui_progress_fill: [15, 14]
  },

  images: {},
  total: 0,
  loaded: 0,
  failed: [],
  maskCache: {},

  // 그림을 모두 불러오기 시작한다. setup()이 한 번 부른다.
  load(dir = 'art/') {
    const ids = Object.keys(ART_FILES);
    this.total = ids.length;
    for (const id of ids) {
      const img = new Image();
      img.onload = () => { this.loaded += 1; };
      img.onerror = () => { this.failed.push(id); };
      img.src = dir + id + '.webp';
      this.images[id] = img;
    }
  },

  ready() {
    return this.total > 0 && this.loaded === this.total;
  },

  progress() {
    return this.total ? this.loaded / this.total : 0;
  },

  // 레이어 그림(물건, 청소 물건, 작은 사진)이 화면에 놓이는 논리 좌표 사각형
  rect(id) {
    const a = ART_FILES[id];
    return { x: a.x / ART_SCALE, y: a.y / ART_SCALE, w: a.w / ART_SCALE, h: a.h / ART_SCALE };
  },

  // 그림의 논리 좌표 크기
  size(id) {
    const a = ART_FILES[id];
    return { w: a.w / ART_SCALE, h: a.h / ART_SCALE };
  },

  // 그림 하나를 (x, y, w, h)에 그린다. alpha는 0~1이다. 아직 불러오지 못한 그림은 건너뛴다.
  draw(id, x, y, w, h, alpha = 1) {
    const img = this.images[id];
    if (!img || !img.complete || !img.naturalWidth || alpha <= 0) return;
    const g = drawingContext;
    if (alpha < 1) {
      g.save();
      g.globalAlpha *= alpha;
      g.drawImage(img, x, y, w, h);
      g.restore();
    } else {
      g.drawImage(img, x, y, w, h);
    }
  },

  // 전체 화면 그림(배경, 오프닝, 엔딩)
  full(id) {
    this.draw(id, 0, 0, 1280, 720);
  },

  // 레이어 그림을 제자리에 그린다. dx, dy는 끌고 있을 때 옮긴 만큼이다.
  layer(id, dx = 0, dy = 0, alpha = 1) {
    const r = this.rect(id);
    this.draw(id, r.x + dx, r.y + dy, r.w, r.h, alpha);
  },

  // 비율을 지키며 box 안 가운데에 들어가게 그리고, 그린 사각형을 돌려준다.
  fit(id, box, alpha = 1) {
    const s = this.size(id);
    const k = Math.min(box.w / s.w, box.h / s.h);
    const r = { w: s.w * k, h: s.h * k };
    r.x = box.x + (box.w - r.w) / 2;
    r.y = box.y + (box.h - r.h) / 2;
    this.draw(id, r.x, r.y, r.w, r.h, alpha);
    return r;
  },

  // 글을 넣는 틀의 테두리 선 두께(원본 화소, [위, 아래]). 그림의 가운데 세로줄에서 선이 끝나는 곳을 재서 적었다.
  // 모서리 조각(NINE) 안쪽에도 종이가 있으므로, 글자 자리는 모서리가 아니라 이 선 안쪽을 기준으로 잡는다.
  EDGE: {
    ui_memo: [13, 12],
    ui_dialog: [14, 13]
  },

  // 틀을 r에 그렸을 때 테두리 선 안쪽의 위와 아래 y. nine()과 같은 비율로 모서리를 줄인다.
  inner(id, r) {
    const [, iy] = this.NINE[id];
    const k = Math.min(iy / ART_SCALE, r.h / 2) / iy;
    const [top, bottom] = this.EDGE[id];
    return { top: r.y + top * k, bottom: r.y + r.h - bottom * k };
  },

  // 틀 그림을 9조각으로 나눠 r에 맞춘다. 모서리는 원본 크기의 1/ART_SCALE로 그리되 r의 폭과 높이의 절반을 넘지 않는다.
  nine(id, r, alpha = 1) {
    const img = this.images[id];
    if (!img || !img.complete || !img.naturalWidth || alpha <= 0) return;
    const sw = img.naturalWidth;
    const sh = img.naturalHeight;
    const [ix, iy] = this.NINE[id];
    const kx = Math.min(ix / ART_SCALE, r.w / 2);
    const ky = Math.min(iy / ART_SCALE, r.h / 2);
    const sx = [0, ix, sw - ix, sw];
    const sy = [0, iy, sh - iy, sh];
    const dx = [r.x, r.x + kx, r.x + r.w - kx, r.x + r.w];
    const dy = [r.y, r.y + ky, r.y + r.h - ky, r.y + r.h];
    const g = drawingContext;
    g.save();
    g.globalAlpha *= alpha;
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        const w = sx[i + 1] - sx[i];
        const h = sy[j + 1] - sy[j];
        const dw = dx[i + 1] - dx[i];
        const dh = dy[j + 1] - dy[j];
        if (w <= 0 || h <= 0 || dw <= 0 || dh <= 0) continue;
        // 조각 사이에 실선 틈이 보이지 않게 가운데 쪽 조각을 반 화소씩 겹친다.
        g.drawImage(img, sx[i], sy[j], w, h, dx[i], dy[j], dw + (i < 2 ? 0.5 : 0), dh + (j < 2 ? 0.5 : 0));
      }
    }
    g.restore();
  },

  // 판정 격자를 바이트 배열로 풀어 둔다.
  maskBytes(id) {
    if (!this.maskCache[id]) {
      const bin = atob(ART_FILES[id].mask);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      this.maskCache[id] = bytes;
    }
    return this.maskCache[id];
  },

  // 레이어 그림의 판정 격자 칸 (cx, cy)에 그림이 있는지
  cellOn(id, cx, cy) {
    const a = ART_FILES[id];
    if (cx < 0 || cy < 0 || cx >= a.mw || cy >= a.mh) return false;
    const i = cy * a.mw + cx;
    return ((this.maskBytes(id)[i >> 3] >> (i & 7)) & 1) === 1;
  },

  // 논리 좌표 p가 레이어 그림 위에 있는지. 투명한 곳은 누른 것으로 보지 않는다. dx, dy는 그림을 옮긴 만큼이다.
  // 가장자리를 누르기 쉽게 grow칸(한 칸은 논리 화면 4px)까지 떨어진 곳도 누른 것으로 본다.
  hit(id, p, dx = 0, dy = 0, grow = 1) {
    const a = ART_FILES[id];
    const sx = (p.x - dx) * ART_SCALE - a.x;
    const sy = (p.y - dy) * ART_SCALE - a.y;
    const g = grow * ART_CELL;
    if (sx < -g || sy < -g || sx >= a.w + g || sy >= a.h + g) return false;
    const cx = Math.floor(sx / ART_CELL);
    const cy = Math.floor(sy / ART_CELL);
    for (let j = -grow; j <= grow; j++) {
      for (let i = -grow; i <= grow; i++) {
        if (this.cellOn(id, cx + i, cy + j)) return true;
      }
    }
    return false;
  },

  // 레이어 그림 위의 한 점. 사각형 가운데에서 가장 가까운, 그림이 있는 칸의 가운데다. 검사 도구가 물건을 누를 때 쓴다.
  center(id) {
    const a = ART_FILES[id];
    const mx = a.mw / 2;
    const my = a.mh / 2;
    let best = null;
    for (let cy = 0; cy < a.mh; cy++) {
      for (let cx = 0; cx < a.mw; cx++) {
        if (!this.cellOn(id, cx, cy)) continue;
        const dd = (cx + 0.5 - mx) ** 2 + (cy + 0.5 - my) ** 2;
        if (!best || dd < best.dd) best = { cx, cy, dd };
      }
    }
    return {
      x: (a.x + (best.cx + 0.5) * ART_CELL) / ART_SCALE,
      y: (a.y + (best.cy + 0.5) * ART_CELL) / ART_SCALE
    };
  },

  // 두 레이어 그림이 겹치는 칸 수. 한 그림의 칸 가운데가 다른 그림의 칸 위에 있으면 겹친 것으로 센다(넓히지 않고 잰다).
  overlap(idA, idB) {
    const a = ART_FILES[idA];
    let n = 0;
    for (let cy = 0; cy < a.mh; cy++) {
      for (let cx = 0; cx < a.mw; cx++) {
        if (!this.cellOn(idA, cx, cy)) continue;
        const p = { x: (a.x + (cx + 0.5) * ART_CELL) / ART_SCALE, y: (a.y + (cy + 0.5) * ART_CELL) / ART_SCALE };
        if (this.hit(idB, p, 0, 0, 0)) n++;
      }
    }
    return n;
  }
};
