// 마우스 입력을 클릭과 드래그로 나눈다.
// 누른 뒤 DRAG_THRESHOLD 이상 움직이면 드래그, 그 전에 떼면 클릭이다. 거리는 1280×720 논리 좌표로 잰다.
// 버튼은 클릭에만 반응하므로, 무언가를 드래그하는 동안에는 버튼이 눌리지 않는다.

const Pointer = {
  DRAG_THRESHOLD: 8,
  state: 'idle',   // 'idle' 손 뗌, 'pressed' 누름, 'dragging' 드래그 중, 'canceled' 취소되어 손 떼기를 기다림
  handler: null,   // 누를 때 입력을 받던 장면이나 겹친 창
  start: null,     // 누른 점
  last: null,      // 마지막으로 움직인 점

  reset() {
    this.state = 'idle';
    this.handler = null;
    this.start = null;
    this.last = null;
  },

  // handler는 click(p), dragStart(from, p), dragMove(p, prev), dragEnd(p), dragCancel() 가운데 필요한 것만 가진다.
  press(p, handler) {
    this.state = 'pressed';
    this.handler = handler;
    this.start = { x: p.x, y: p.y };
    this.last = { x: p.x, y: p.y };
  },

  move(p) {
    const h = this.handler;
    if (this.state === 'pressed') {
      if (Math.hypot(p.x - this.start.x, p.y - this.start.y) < this.DRAG_THRESHOLD) return;
      this.state = 'dragging';
      if (h.dragStart) h.dragStart(this.start, p);
    } else if (this.state === 'dragging') {
      if (h.dragMove) h.dragMove(p, this.last);
    } else {
      return;
    }
    this.last = { x: p.x, y: p.y };
  },

  // 클릭은 누른 점을 기준으로 판정한다. 떼는 사이에 조금 움직였어도 누른 것을 누른 것으로 본다.
  release(p) {
    const state = this.state;
    const h = this.handler;
    const start = this.start;
    this.reset();
    if (state === 'pressed' && h.click) h.click(start);
    else if (state === 'dragging' && h.dragEnd) h.dragEnd(p);
  },

  // 시간이 다 되거나 전화가 올 때처럼 누르던 동작을 끊는다. 드래그하던 것은 제자리로 돌아가고, 손을 뗄 때까지 입력을 받지 않는다.
  cancel() {
    if (this.state === 'dragging' && this.handler.dragCancel) this.handler.dragCancel();
    if (this.state === 'pressed' || this.state === 'dragging') this.state = 'canceled';
  },

  isDragging() {
    return this.state === 'dragging';
  },

  // 마우스 버튼을 누르고 있는 동안(취소된 뒤 손 떼기를 기다리는 때도 포함) true
  isDown() {
    return this.state !== 'idle';
  }
};

// 근접 컷에 놓이는 것들이다. 데이터(ITEMS, PHOTOS, CLEANING, DROP_SPOTS)와 그림(ART_FILES)을 하나로 묶는다.
// type: 'item' 판정 물건, 'photo' 사진, 'trash' 쓰레기, 'laundry' 빨래, 'blanket' 이불, 'stain' 얼룩, 'spot' 놓는 곳
// 그리는 순서는 놓는 곳, 이불과 얼룩, 나머지 물건이고, 누른 곳을 찾을 때는 그 반대로 위에 그린 것부터 본다.
// 그래서 이불이나 얼룩 위에 다른 물건이 겹쳐 있으면 물건의 클릭과 드래그가 먼저다.
// 물건의 자리는 그림 담당이 레이어에 그려 둔 자리(Art.rect)이고, 누른 곳은 그림의 판정 격자(Art.hit)로 본다.
// 투명한 곳을 누르면 그 물건을 누른 것이 아니다. 얼룩은 얇아서 사각형에 STAIN_PAD를 더한 곳을 문지르는 자리로 본다.
// 놓는 곳은 장면 속 그림이 없어서 화면 아래쪽에 틀(ui_drop)과 아이콘으로 된 단추로 늘어놓는다(LAYOUT.dropRow).
// 휴지통은 네 구역이 함께 쓰는 하나지만 단추 줄의 마지막 자리라 구역의 단추 수에 따라 x가 다르다. 그래서 구역마다 따로 만든다(id는 같다).

const Objects = {
  TAG_W: 200,       // 이름표(ui_nametag) 크기. 마우스를 올린 물건 위에 뜬다
  TAG_H: 42,        // 16px 글자 두 줄(줄 간격 UI.LABEL_LEADING)이 들어간다
  TAG_H3: 62,       // 세 줄 이름표(회상 길이를 함께 쓰는 사진)
  TAG_GAP: 4,
  TAG_TOP: 84,      // 이름표가 이보다 위로 올라가면 물건 아래에 띄운다(HUD를 가리지 않게)
  STAIN_PAD: 10,

  byZone: null,   // 구역 id → 그리는 순서대로 늘어놓은 목록
  byId: null,

  build() {
    this.byZone = {};
    this.byId = {};
    for (const zone of ['closet', 'desk', 'bed', 'floor']) {
      const make = (id, type, def) => {
        const obj = { id, type, zone, def };
        this.byId[id] = obj;
        return obj;
      };
      const list = [];
      for (const s of DROP_SPOTS.filter(s => s.zone === zone)) list.push(make(s.id, 'spot', s));
      for (const s of DROP_SPOTS.filter(s => s.zone === null)) list.push({ id: s.id, type: 'spot', zone, def: s });
      for (const c of CLEANING.filter(c => c.zone === zone && (c.kind === 'blanket' || c.kind === 'stain'))) list.push(make(c.id, c.kind, c));
      for (const c of CLEANING.filter(c => c.zone === zone && (c.kind === 'trash' || c.kind === 'laundry'))) list.push(make(c.id, c.kind, c));
      for (const p of PHOTOS.filter(p => p.zone === zone)) list.push(make(p.id, 'photo', p));
      for (const it of ITEMS.filter(it => it.zone === zone)) list.push(make(it.id, 'item', it));
      this.byZone[zone] = list;
    }
    // 처음 자리의 사각형. 끌던 물건이 제자리로 돌아왔는지 볼 때와 이불 폭의 기준으로 쓴다.
    for (const obj of Object.values(this.byZone).flat()) obj.base = this.rect(obj, true);
  },

  inZone(zoneId) {
    if (!this.byZone) this.build();
    return this.byZone[zoneId];
  },

  // 휴지통은 지금 연 구역의 것을 돌려준다(근접 컷을 연 적이 없으면 옷장의 것).
  get(id) {
    if (!this.byId) this.build();
    return this.byId[id] || this.byZone[SceneZone.zoneId || 'closet'].find(o => o.id === id);
  },

  // 화면에 그릴지. 숨긴 판정 물건과 처리한 쓰레기, 빨래, 다 닦은 얼룩은 사라진다. 다 갠 이불은 갠 그림으로 남는다.
  isVisible(obj) {
    if (obj.type === 'item') return !GameState.isHidden(obj.id);
    if (obj.type === 'trash' || obj.type === 'laundry' || obj.type === 'stain') return !GameState.cleaning[obj.id].done;
    return true;
  },

  // 지금 보이는 그림의 id. 다 갠 이불만 갠 그림(c11_folded)으로 바뀐다. first면 처음 상태의 그림이다.
  artId(obj, first) {
    if (obj.type === 'blanket' && !first && GameState.cleaning[obj.id].done) return obj.id + '_folded';
    return obj.id;
  },

  // 구역의 놓는 곳 단추 줄 전체의 사각형. 오른쪽 끝을 LAYOUT.dropRow.right에 맞춰서, 마지막 단추인 휴지통이 네 구역에서 같은 자리에 온다.
  rowRect(zoneId) {
    const row = LAYOUT.dropRow;
    const n = DROP_SPOTS.filter(s => s.zone === zoneId || s.zone === null).length;
    const w = n * row.w + (n - 1) * row.gap;
    return { x: row.right - w, y: row.y, w, h: row.h };
  },

  // 놓는 곳 단추의 사각형. 구역의 놓는 곳과 휴지통을 DROP_SPOTS 순서대로 rowRect 안에 한 줄로 늘어놓는다.
  spotRect(obj) {
    const row = LAYOUT.dropRow;
    const spots = DROP_SPOTS.filter(s => s.zone === obj.zone || s.zone === null);
    const i = spots.indexOf(obj.def);
    return { x: this.rowRect(obj.zone).x + i * (row.w + row.gap), y: row.y, w: row.w, h: row.h };
  },

  // 끌던 물건을 놓았을 때 그 놓는 곳에 든 것으로 보는 범위. 단추보다 넓다.
  spotHitRect(obj) {
    const row = LAYOUT.dropRow;
    const r = this.spotRect(obj);
    return { x: r.x - row.hitPadX, y: r.y - row.hitPadTop, w: r.w + 2 * row.hitPadX, h: r.h + row.hitPadTop + row.hitPadBottom };
  },

  // 점 p에 놓으면 들어갈 놓는 곳. 넓힌 범위(spotHitRect)가 여럿 걸치면 단추 가운데가 가장 가까운 것이다. 없으면 null이다.
  spotAt(zoneId, p) {
    let best = null;
    let bestD = Infinity;
    for (const obj of this.inZone(zoneId)) {
      if (obj.type !== 'spot' || !UI.inRect(p, this.spotHitRect(obj))) continue;
      const c = this.center(obj);
      const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      if (d < bestD) {
        best = obj;
        bestD = d;
      }
    }
    return best;
  },

  // 지금 자리의 사각형. 다 갠 이불은 갠 그림의 사각형이다.
  rect(obj, first) {
    if (obj.type === 'spot') return this.spotRect(obj);
    return Art.rect(this.artId(obj, first));
  },

  // 판정 윤곽(볼록 다각형 목록). 검사 도구가 겹침을 잴 때 쓴다. 그림의 사각형이다.
  outline(obj) {
    return [Geom.rectPoly(this.rect(obj))];
  },

  // 마우스를 올렸을 때 물건 위에 띄우는 이름표 자리. 물건 사각형 위 가운데에 두고, 화면 위로 넘치면 아래에 둔다. lines는 글 줄 수다.
  tagRect(obj, lines = 2) {
    const r = this.rect(obj);
    const h = lines >= 3 ? this.TAG_H3 : this.TAG_H;
    const x = Math.max(8, Math.min(1272 - this.TAG_W, r.x + r.w / 2 - this.TAG_W / 2));
    let y = r.y - this.TAG_GAP - h;
    if (y < this.TAG_TOP) y = r.y + r.h + this.TAG_GAP;
    return { x, y, w: this.TAG_W, h };
  },

  // 점이 물건 위에 있는지. 놓는 곳은 단추 사각형, 얼룩은 넓힌 사각형, 나머지는 그림의 불투명한 곳이다.
  contains(obj, p) {
    if (obj.type === 'spot') return UI.inRect(p, this.spotRect(obj));
    if (obj.type === 'stain') {
      const r = Art.rect(obj.id);
      const k = this.STAIN_PAD;
      return UI.inRect(p, { x: r.x - k, y: r.y - k, w: r.w + 2 * k, h: r.h + 2 * k });
    }
    return Art.hit(this.artId(obj), p);
  },

  // 물건 위의 한 점(그림이 있는 곳). 검사 도구가 물건을 누를 때 쓴다.
  center(obj) {
    if (obj.type === 'spot') {
      const r = this.spotRect(obj);
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    }
    return Art.center(this.artId(obj));
  },

  // 점 아래에 있는 것 가운데 위에 그린 것. types를 주면 그 종류만 본다.
  at(zoneId, p, types) {
    const list = this.inZone(zoneId);
    for (let i = list.length - 1; i >= 0; i--) {
      const obj = list[i];
      if (types && !types.includes(obj.type)) continue;
      if (this.isVisible(obj) && this.contains(obj, p)) return obj;
    }
    return null;
  },

  // 클릭이나 드래그를 받는 물건(판정 물건, 사진, 쓰레기, 빨래)
  thingAt(zoneId, p) {
    return this.at(zoneId, p, ['item', 'photo', 'trash', 'laundry']);
  },

  canDrag(obj) {
    return obj.type === 'item' || obj.type === 'trash' || obj.type === 'laundry';
  },

  // 놓는 곳이 그 물건을 받는지. 숨김 장소는 분류와 관계없이 판정 물건을 받고, 휴지통은 쓰레기와 판정 물건을, 빨래 바구니는 빨래만 받는다.
  // 휴지통도 판정 물건의 분류를 가리지 않는다. 받는지 아닌지로 분류가 드러나면 안 된다.
  accepts(spot, obj) {
    if (spot.def.type === 'hide') return obj.type === 'item';
    if (spot.def.type === 'trash') return obj.type === 'trash' || obj.type === 'item';
    return spot.def.type === obj.type;
  },

  // 끌던 물건을 p에 놓는다. 받는 곳이면 숨기거나 치운 것으로 처리하고 그곳을 돌려준다. 아니면 null이고 물건은 제자리로 돌아간다.
  // 휴지통에 넣은 판정 물건은 숨긴 것과 똑같이 치고, 숨긴 자리만 'trash'로 남는다.
  drop(zoneId, obj, p) {
    const spot = this.spotAt(zoneId, p);
    if (!spot || !this.accepts(spot, obj)) return null;
    if (obj.type === 'item') GameState.hide(obj.id, spot.def.type === 'trash' ? 'trash' : zoneId);
    else GameState.finishCleaning(obj.id);
    return spot;
  },

  // 이번에 접을 이불 끝('left' 또는 'right'). 누른 점 start에서 뗀 점 end까지 가로로 끌었으면 손이 출발한 쪽 끝이고
  // (오른쪽으로 끌면 왼쪽 끝), 그냥 눌렀으면 덜 접힌 쪽 끝이다. 두 끝이 같으면 누른 점에 가까운 쪽이다.
  // 덜 접힌 쪽부터 접어야 갠 이불 그림(가운데가 구겨진 이불과 같다)으로 바뀔 때 튀지 않는다.
  blanketSide(obj, start, end) {
    const dx = end.x - start.x;
    if (Math.abs(dx) > Math.abs(end.y - start.y)) return dx > 0 ? 'left' : 'right';
    const f = GameState.cleaning[obj.id].folds;
    if (f.left !== f.right) return f.left < f.right ? 'left' : 'right';
    const a = Art.rect(obj.id);
    return start.x < a.x + a.w / 2 ? 'left' : 'right';
  },

  // 이불 한쪽 끝을 한 번 접는다. BLANKET_STROKES번 접으면 다 갠 것이다. 접었으면 true다.
  foldBlanket(obj, side) {
    const st = GameState.cleaning[obj.id];
    if (st.done) return false;
    st.strokes += 1;
    st.folds[side] += 1;
    if (st.strokes >= CONFIG.BLANKET_STROKES) GameState.finishCleaning(obj.id);
    return true;
  },

  // 왼쪽 끝을 left번, 오른쪽 끝을 right번 접은 이불의 사각형. 소수도 받는다(쓰는 도중의 모습).
  // 한 번 접을 때마다 그 끝이 (구겨진 이불 폭 - 갠 이불 폭) / BLANKET_STROKES만큼 안으로 들어오고, 높이는 갠 이불 쪽으로 맞춰 간다.
  blanketRect(obj, left, right) {
    const a = Art.rect(obj.id);
    const f = Art.rect(obj.id + '_folded');
    const n = CONFIG.BLANKET_STROKES;
    const step = (a.w - f.w) / n;
    const k = Math.min(1, (left + right) / n);
    const x0 = a.x + left * step;
    const x1 = a.x + a.w - right * step;
    return { x: x0, y: a.y + (f.y - a.y) * k, w: x1 - x0, h: a.h + (f.h - a.h) * k };
  },

  // 얼룩의 판정 격자. 그림의 격자(data/art.js의 mask)에서 얼룩이 있는 칸을 옮겨 오고, 지운 칸을 한 판 동안 적는다.
  stainGrid(obj) {
    const st = GameState.cleaning[obj.id];
    if (!st.grid) {
      const a = ART_FILES[obj.id];
      const r = Art.rect(obj.id);
      const on = new Uint8Array(a.mw * a.mh);
      let total = 0;
      for (let cy = 0; cy < a.mh; cy++) {
        for (let cx = 0; cx < a.mw; cx++) {
          if (!Art.cellOn(obj.id, cx, cy)) continue;
          on[cy * a.mw + cx] = 1;
          total += 1;
        }
      }
      st.grid = { x: r.x, y: r.y, cell: ART_CELL / ART_SCALE, cols: a.mw, rows: a.mh, on, off: new Uint8Array(a.mw * a.mh), total, erased: 0 };
    }
    return st.grid;
  },

  // 얼룩 그림을 옮겨 그린 캔버스(원본 화소 크기). 문지른 자리를 여기서 지운다. 그림을 아직 못 불러왔으면 null이다.
  stainCanvas(obj) {
    const st = GameState.cleaning[obj.id];
    const img = Art.images[obj.id];
    if (!st.canvas && img && img.complete && img.naturalWidth) {
      const a = ART_FILES[obj.id];
      st.canvas = document.createElement('canvas');
      st.canvas.width = a.w;
      st.canvas.height = a.h;
      st.canvas.getContext('2d').drawImage(img, 0, 0, a.w, a.h);
    }
    return st.canvas || null;
  },

  // 얼룩 위를 prev에서 cur까지 문지른다. 손 둘레의 원(STAIN_BRUSH)이 지나간 자리만 지워지고,
  // 지운 비율이 STAIN_DONE_RATIO에 닿으면 다 닦은 것으로 친다. 다 닦였으면 true다.
  wipeStain(obj, prev, cur) {
    const st = GameState.cleaning[obj.id];
    if (st.done) return true;
    const grid = this.stainGrid(obj);
    const radius = CONFIG.STAIN_BRUSH;
    grid.erased += Gestures.wipeCells(grid, prev, cur, radius);
    st.wiped = grid.total ? grid.erased / grid.total : 1;
    const cv = this.stainCanvas(obj);
    if (cv) {
      const a = ART_FILES[obj.id];
      const g = cv.getContext('2d');
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.lineCap = 'round';
      g.lineWidth = 2 * radius * ART_SCALE;
      g.beginPath();
      g.moveTo(prev.x * ART_SCALE - a.x, prev.y * ART_SCALE - a.y);
      // 같은 점이면 선이 그려지지 않으므로 조금 옮겨 누른 자리도 지운다.
      g.lineTo(cur.x * ART_SCALE - a.x + 0.01, cur.y * ART_SCALE - a.y);
      g.stroke();
      g.restore();
    }
    if (st.wiped >= CONFIG.STAIN_DONE_RATIO) GameState.finishCleaning(obj.id);
    return st.done;
  }
};
