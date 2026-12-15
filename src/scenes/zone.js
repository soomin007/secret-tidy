// 근접 컷이다. 장면 하나를 zoneId만 바꿔 옷장, 책상, 침대, 바닥 네 구역에 다시 쓴다.
// 구역 배경(bg_<구역>) 위에 판정 물건, 사진, 청소 물건의 레이어 그림을 제자리에 겹쳐 그린다(src/objects.js).
// 왼쪽 위에 구역 이름과 [방 전체로] 버튼이 있고, 화면 오른쪽 아래에 놓는 곳 단추(숨김 장소, 빨래 바구니, 휴지통)를 두 줄로 둔다.
// 휴지통은 네 구역이 함께 쓰는 하나이고 어느 구역에서나 오른쪽 아래 칸에 있다.
// 물건에 마우스를 올리면 그 위에 이름표가 뜬다. 판정 물건을 클릭하면 화면 아래에 메모 카드가 열린다.
// 드래그한 물건은 받는 놓는 곳에 놓아야 들어가고, 아니면 제자리로 돌아간다. 받지 않는 놓는 곳이면 그 까닭을 짧게 띄운다.

const SceneZone = {
  // 판정 물건(ex, current, mine)은 그림만으로는 누구 것인지 알 수 없다. 메모를 읽어야 구분한다는 것이 이 게임의 핵심 판단이다.
  // 디버그 표시(D)를 켰을 때만 분류별 색으로 테두리를 두른다.
  DEBUG_LINE: {
    ex: [226, 60, 50],
    current: [40, 110, 220],
    mine: [40, 160, 70]
  },
  HOVER_FILTER: 'brightness(1.12)',   // 마우스를 올린 물건을 조금 밝게 한다
  ICON: 48,                           // 놓는 곳 단추의 아이콘 크기
  SPOT_ICON: { hide: 'icon_hide', trash: 'icon_trash', laundry: 'icon_laundry' },
  SPOT_RING: [255, 204, 82],          // 끄는 물건이 받는 단추 위에 올라갔을 때 두르는 테두리(메모 형광펜과 같은 노랑)

  TOAST_SEC: 1.5,      // 놓기 거절 같은 짧은 알림이 떠 있는 시간(초)
  // 놓는 곳이 받지 않는 물건을 놓았을 때 띄우는 까닭. [놓는 곳 종류][물건 종류]
  REJECT: {
    laundry: { item: '빨랫감이 아니에요', trash: '빨랫감이 아니에요' },
    trash: { laundry: '빨래할 옷이에요' },
    hide: { trash: '숨길 물건이 아니에요', laundry: '숨길 물건이 아니에요' }
  },
  // 사진을 끌어 보면 띄우는 까닭. 플레이테스트에서 사진도 숨겨야 하는 줄 아는 사람이 많았다(2026-12-12 사용자 의견).
  PHOTO_DRAG: '숨길 물건이 아니에요',

  // 이불과 얼룩을 처음 볼 때 손이 하는 시범. 이불은 세 번 누르고, 얼룩은 작게 원을 그리며 문지른다.
  DEMO_SEC: { blanket: 2.4, stain: 2 },
  DEMO_HAND: 1.5,   // 시범 손의 크기 배율(Geom.drawHand). 1.5면 약 33×57

  BLANKET_SNAP_SEC: 0.22,   // 누른 이불이 접힌 자리로 붙는 시간
  BLANKET_DONE_SEC: 0.36,   // 다 갠 이불이 눌렸다 펴지는 시간
  // 이불 가운데에 띄우는 접은 횟수('1/3') 표시의 크기와 글자 크기. 이름표 틀(ui_nametag)에 쓴다.
  COUNT_TAG: { w: 72, h: 40, size: 20 },
  STAIN_DONE_SEC: 0.35,     // 다 닦은 얼룩이 사라지며 그 자리가 밝아지는 시간
  SHINE: [255, 244, 222],   // 다 닦은 자리가 잠깐 밝아지는 색

  zoneId: null,
  memo: null,     // 열린 메모 카드 { id }
  drag: null,     // 끌고 있는 물건 { obj, offset, pos }
  gesture: null,  // 이불이나 얼룩 위에서 누른 채 움직이는 중 { obj, start }
  wipeAt: -1,     // 얼룩을 마지막으로 문지른 때(초). 문지르는 소리를 이어 낼지 src/sound.js가 본다
  pointer: { x: 0, y: 0 },  // 이번 프레임의 마우스 자리(논리 좌표)
  anims: {},      // 이불의 움직임 { from, to, back, done, t0, sec }. 손을 뗀 뒤 잠깐만 있다
  shines: [],     // 다 닦은 얼룩이 사라지는 중 { id, zone, t0 }
  toast: null,    // 잠깐 뜨는 알림 { text, x, y, t0 }
  pickHint: null, // 이 종류를 처음 집었을 때 끄는 동안 띄우는 안내 글
  demo: null,     // 손 시범 { id, t0 }. t0는 처음 그린 때(초)이고 그 전에는 null이다

  enter(params) {
    this.zoneId = params.zoneId;
    this.memo = null;
    this.drag = null;
    this.gesture = null;
    this.anims = {};
    this.shines = [];
    this.toast = null;
    this.pickHint = null;
    this.demo = null;
    // 이 판에서 처음 여는 구역에 아직 끝나지 않은 이불이나 얼룩이 있으면 손 시범을 한 번 보인다.
    const target = Objects.inZone(this.zoneId).find(o => (o.type === 'blanket' || o.type === 'stain') &&
      !GameState.cleaning[o.id].done && !GameState.hints.demo[o.id]);
    if (target) {
      GameState.hints.demo[target.id] = true;
      this.demo = { id: target.id, t0: null };
    }
  },

  // dt는 게임 시간이다. 메모 카드가 열려 있던 시간을 테스트용 기록에 더한다. 메모 위에 수첩을 띄운 동안은 세지 않는다.
  update(dt) {
    if (this.memo && !Game.overlay) GameState.stats.memoOpenSec += dt;
  },

  hud() {
    return {
      place: ZONE_NAMES[this.zoneId],
      back: true,
      notebook: true,
      hiddenCount: CONFIG.SHOW_HIDDEN_COUNT ? GameState.hiddenCount() : null
    };
  },

  // 물건 이름표에 쓰는 이름. 사진은 제목만 쓴다. 회상 길이('회상 10초')는 2026-12-12 사용자 의견으로 뺐다.
  label(obj) {
    if (obj.type === 'photo') return obj.def.title;
    return UI.plain(obj.def.name);
  },

  // 사진을 누르면 회상이 시작되는지. 처음 보는 사진은 회상, 본 사진은 PHOTO_REVIEW_COSTS_TIME에 따라 회상을 다시 하거나 같은 내용만 띄운다.
  photoReplays(id) {
    return !GameState.photos[id].seen || CONFIG.PHOTO_REVIEW_COSTS_TIME;
  },

  draw(m) {
    this.pointer = m;
    Art.full('bg_' + this.zoneId);
    const free = Game.inputFree();
    const held = this.drag ? this.drag.obj : null;
    let hover = null;
    if (free) {
      hover = Objects.at(this.zoneId, m, ['item', 'photo', 'trash', 'laundry', 'blanket', 'stain']);
      if (!hover && this.unhideSpotAt(m)) hover = this.unhideSpotAt(m);
    } else if (held && !Game.overlay) {
      // 끌고 있는 물건을 받는 놓는 곳의 판정 범위에 올라가면 그 단추에 테두리가 생긴다(drawSpot).
      const spot = Objects.spotAt(this.zoneId, m);
      if (spot && Objects.accepts(spot, held)) hover = spot;
    }

    for (const obj of Objects.inZone(this.zoneId)) {
      if (!Objects.isVisible(obj) || obj === held) continue;
      this.drawObject(obj, { hover: obj === hover, held });
    }
    this.drawShines();
    // 얼룩을 문지르는 동안(또는 얼룩 위에 마우스를 올렸을 때) 지워질 범위를 손 둘레의 원으로 보여 준다.
    const wiping = this.gesture && this.gesture.obj.type === 'stain';
    if (wiping || (hover && hover.type === 'stain')) {
      noFill();
      stroke(...UI.COLOR.line, wiping ? 220 : 140);
      strokeWeight(2);
      circle(m.x, m.y, CONFIG.STAIN_BRUSH * 2);
      noStroke();
    }
    this.drawBlanketCount();
    this.drawDemo();
    // 끌고 있는 물건은 커서를 따라 맨 위에 그린다.
    if (held) {
      const r = Objects.rect(held);
      this.drawObject(held, { hover: true, dx: this.drag.pos.x - r.x, dy: this.drag.pos.y - r.y });
    }
    // 이름표는 물건 그림을 가리지 않게 마우스를 올린 물건 하나에만 띄운다.
    if (hover && hover.type !== 'spot' && !held) {
      UI.drawNameTag(Objects.tagRect(hover, 2), this.label(hover), { bold: hover.type === 'item', maxLines: 2 });
    }

    if (this.memo) UI.drawMemoCard(Objects.get(this.memo.id).def);
    if (held && this.pickHint) this.drawPickHint();
    this.drawToastNow();
  },

  // 이 종류를 처음 집었을 때 놓을 곳을 권하는 한 줄. 커서를 따라다니면 휴지통이나 물건을 가리므로,
  // 물건을 집으면 메모 카드가 닫혀 비는 그 자리(단추 묶음 왼쪽) 가운데에 둔다.
  drawPickHint() {
    const c = UI.MEMO_CARD;
    UI.drawToast(this.pickHint, c.x + c.w / 2, c.y + c.h / 2);
  },

  // 끌던 물건을 처음 집을 때 띄울 안내. 판정 물건은 이 구역의 숨김 장소 이름을 넣는다.
  pickHintText(obj) {
    if (obj.type === 'trash') return '휴지통에 버려 보세요';
    if (obj.type === 'laundry') return '빨래 바구니에 넣어 보세요';
    const hide = Objects.inZone(this.zoneId).find(o => o.type === 'spot' && o.def.type === 'hide');
    const name = hide ? hide.def.name : '상자';
    return name + (this.hasBatchim(name) ? '이나' : '나') + ' 휴지통에 놓아 보세요';
  },

  // 낱말의 마지막 글자에 받침이 있는지(조사를 고를 때)
  hasBatchim(word) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    return code >= 0 && code <= 11171 && code % 28 !== 0;
  },

  showToast(text, x, y) {
    this.toast = { text, x, y, t0: millis() / 1000 };
  },

  // 떠 있는 알림을 그린다. 끝나기 0.3초 전부터 옅어진다.
  drawToastNow() {
    if (!this.toast) return;
    const t = millis() / 1000 - this.toast.t0;
    if (t >= this.TOAST_SEC) {
      this.toast = null;
      return;
    }
    UI.drawToast(this.toast.text, this.toast.x, this.toast.y, Math.min(1, (this.TOAST_SEC - t) / 0.3));
  },

  // 놓은 자리 가까이 알림을 둘 곳. 놓은 점 위에 띄우고, 위쪽 HUD에 걸리면 아래에 띄운다.
  toastPoint(p) {
    const y = p.y - 56;
    return { x: p.x, y: y - 22 < 90 ? p.y + 56 : y };
  },

  // 손 시범을 그린다. 입력을 막지 않고, 그 물건을 누르거나 다 치우면 멈춘다.
  drawDemo() {
    const d = this.demo;
    if (!d) return;
    const obj = Objects.get(d.id);
    const st = GameState.cleaning[d.id];
    const pressed = Pointer.isDown() && Pointer.handler === this && Pointer.start && Objects.contains(obj, Pointer.start);
    if (st.done || pressed || (this.gesture && this.gesture.obj === obj)) {
      this.demo = null;
      return;
    }
    if (!Game.inputFree() && d.t0 === null) return;
    const now = millis() / 1000;
    if (d.t0 === null) d.t0 = now;
    const kind = obj.type;
    const t = (now - d.t0) / this.DEMO_SEC[kind];
    if (t >= 1) {
      this.demo = null;
      return;
    }
    const path = kind === 'blanket' ? this.blanketDemoPath(obj, t) : this.stainDemoPath(obj, t);
    push();
    noFill();
    // 지나간 자리 선. 손가락 끝을 따라 가며 옅게 남는다.
    if (path.trail.length > 1) {
      stroke(...UI.COLOR.line, 150);
      strokeWeight(5);
      strokeCap(ROUND);
      beginShape();
      for (const q of path.trail) vertex(q.x, q.y);
      endShape();
    }
    // 누른 자리에서 퍼지는 동그라미. 붉은 이불 위에서도 보이게 손 그림처럼 밝은 선에 어두운 테를 두른다.
    for (const g of path.rings || []) {
      const a = 255 * g.a * path.alpha;
      strokeWeight(6);
      stroke(...UI.COLOR.line, a * 0.8);
      circle(g.x, g.y, g.r * 2);
      strokeWeight(3);
      stroke(...UI.COLOR.onDark, a);
      circle(g.x, g.y, g.r * 2);
    }
    pop();
    Geom.drawHand(path.tip.x, path.tip.y, this.DEMO_HAND, path.alpha);
  },

  // 이불 시범: 접은 횟수 표시 바로 아래를 손이 세 번 누른다. 누를 때마다 손이 4px 내려가고 손끝에서 동그라미가 퍼진다.
  blanketDemoPath(obj, t) {
    const c = this.blanketCountRect(obj);
    const x = c.x + c.w / 2;
    const y = c.y + c.h + 30;
    let dip = 0;
    const rings = [];
    for (const at of [0.25, 0.5, 0.75]) {
      const u = (t - at) / 0.2;
      if (u >= 0 && u < 1) rings.push({ x, y, r: 8 + 22 * u, a: 1 - u });
      dip = Math.max(dip, 1 - Math.abs(t - at) / 0.05);
    }
    const alpha = Math.min(1, t / 0.06, (1 - t) / 0.06);
    return { tip: { x, y: y + 4 * dip }, trail: [], rings, alpha: Math.max(0, alpha) };
  },

  // 얼룩 시범: 얼룩 가운데를 작은 원으로 두 바퀴 문지른다. 지나간 자리는 바로 앞 3/4바퀴만 남는다.
  stainDemoPath(obj, t) {
    const r = Objects.rect(obj);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const rad = Math.max(12, Math.min(r.w, r.h) * 0.28);
    const a = t * Math.PI * 4 - Math.PI / 2;
    const at = b => ({ x: cx + Math.cos(b) * rad, y: cy + Math.sin(b) * rad * 0.8 });
    const trail = [];
    const back = Math.min(a + Math.PI / 2, Math.PI * 1.5);
    for (let i = 0; i <= 16; i++) trail.push(at(a - back + (back * i) / 16));
    const alpha = Math.min(1, t / 0.08, (1 - t) / 0.08);
    return { tip: at(a), trail, alpha: Math.max(0, alpha) };
  },

  // 물건 하나를 그린다. opts: { hover, held(끌고 있는 물건), dx, dy(끌고 있을 때 처음 자리에서 옮긴 만큼) }
  drawObject(obj, opts = {}) {
    const debug = Game.debugView;
    const def = obj.def;
    const dx = opts.dx || 0;
    const dy = opts.dy || 0;
    if (obj.type === 'spot') {
      this.drawSpot(obj, opts);
    } else {
      const g = drawingContext;
      g.save();
      if (opts.hover) g.filter = this.HOVER_FILTER;
      if (obj.type === 'stain') {
        // 문지른 자리가 지워진 캔버스를 그린다. 아직 문지르지 않았으면 그림 그대로다.
        const cv = GameState.cleaning[obj.id].canvas;
        const r = Art.rect(obj.id);
        if (cv) g.drawImage(cv, r.x + dx, r.y + dy, r.w, r.h);
        else Art.layer(obj.id, dx, dy);
      } else if (obj.type === 'blanket') {
        this.drawBlanket(obj);
      } else {
        Art.layer(obj.id, dx, dy);
      }
      g.restore();
    }
    if (debug && obj.type !== 'spot') {
      const r = Objects.rect(obj);
      const label = obj.id + (obj.type === 'item' ? ' ' + def.category : '') + (obj.type === 'photo' ? ' ' + def.kind : '');
      UI.drawDebugOutline([Geom.rectPoly(r)], label);
      if (obj.type === 'item') {
        push();
        noFill();
        stroke(...this.DEBUG_LINE[def.category]);
        strokeWeight(2);
        rect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
        pop();
      }
    }
  },

  // 놓는 곳 단추: 틀(ui_drop) 왼쪽에 아이콘, 오른쪽에 이름과 넣은 개수를 쓴다. 휴지통의 개수는 구역을 가리지 않고 센다.
  // 물건을 끄는 동안에는 받는 단추를 모두 밝은 틀로 바꾸고 받지 않는 단추는 흐리게 해서, 놓기 전에 들어갈 곳을 알 수 있게 한다.
  // 판정 물건은 숨김 장소와 휴지통이 모두 받으므로 둘 다 밝아진다. 받는 단추의 판정 범위에 올라가면 그 단추에 노란 테두리를 두른다.
  drawSpot(obj, opts) {
    const r = Objects.spotRect(obj);
    const type = obj.def.type;
    const count = type === 'hide' ? GameState.hiddenInZone(this.zoneId).length
      : type === 'trash' ? GameState.inTrashCount()
        : GameState.cleanedCount(this.zoneId, type);
    const ok = opts.held && Objects.accepts(obj, opts.held);
    const dim = opts.held && !ok;
    const alpha = dim ? 0.4 : 1;
    push();
    Art.nine(opts.hover || ok ? 'ui_drop_hover' : 'ui_drop', r, alpha);
    if (ok && opts.hover) {
      noFill();
      stroke(...this.SPOT_RING);
      strokeWeight(4);
      rect(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10);
    }
    const ic = this.ICON;
    Art.draw(this.SPOT_ICON[obj.def.type], r.x + 14, r.y + (r.h - ic) / 2, ic, ic, alpha);
    const tx = r.x + 14 + ic + 8;
    const tw = r.x + r.w - 14 - tx;
    noStroke();
    fill(...UI.COLOR.onDark, 255 * alpha);
    textAlign(LEFT, CENTER);
    textStyle(BOLD);
    UI.fitTextSize(obj.def.name, tw, 19, 14);
    text(obj.def.name, tx, r.y + r.h / 2 - 11);
    textStyle(NORMAL);
    textSize(16);
    fill(...UI.COLOR.subOnDark, 255 * alpha);
    text(count + '개', tx, r.y + r.h / 2 + 13);
    pop();
    if (Game.debugView) UI.drawDebugFrame(r, obj.id);
  },

  // ALLOW_UNHIDE가 true일 때 누르면 넣은 물건 목록이 뜨는 숨김 장소나 휴지통
  unhideSpotAt(p) {
    if (!CONFIG.ALLOW_UNHIDE) return null;
    const spot = Objects.at(this.zoneId, p, ['spot']);
    return spot && (spot.def.type === 'hide' || spot.def.type === 'trash') ? spot : null;
  },

  isClickable(m) {
    if (UI.inRect(m, UI.BACK_BUTTON) || UI.inRect(m, UI.NOTEBOOK_BUTTON)) return true;
    return Objects.thingAt(this.zoneId, m) !== null || this.blanketAt(m) !== null || this.unhideSpotAt(m) !== null;
  },

  // 그 점에 아직 다 개지 않은 이불이 있으면 그 이불. 다 갠 이불은 눌러도 아무 일이 없다.
  blanketAt(p) {
    const b = Objects.at(this.zoneId, p, ['blanket']);
    return b && !GameState.cleaning[b.id].done ? b : null;
  },

  isHolding() {
    return this.drag !== null;
  },

  openMemo(id) {
    if (this.memo && this.memo.id === id) return;
    this.memo = { id };
    GameState.stats.memoOpens += 1;
    GameState.seeMemo(id);
    Sound.play(MEMO_SOUNDS[id] || 's6');
  },

  closeMemo() {
    this.memo = null;
  },

  click(p) {
    if (UI.inRect(p, UI.BACK_BUTTON)) {
      Sound.play('s15');
      Game.goTo('room');
      return;
    }
    // 메모 카드는 연 채로 두고 수첩을 그 위에 띄운다.
    if (UI.inRect(p, UI.NOTEBOOK_BUTTON)) {
      OverlayNotebook.open();
      return;
    }
    if (this.memo && UI.inRect(p, UI.MEMO_CARD)) return;
    const obj = Objects.thingAt(this.zoneId, p);
    if (obj && obj.type === 'item') {
      this.openMemo(obj.id);
      return;
    }
    // 빈 곳이나 메모가 없는 물건을 누르면 카드가 닫힌다.
    this.closeMemo();
    if (obj && obj.type === 'photo') {
      Game.openOverlay(this.photoReplays(obj.id) ? 'flashback' : 'photoView', { photoId: obj.id });
      return;
    }
    const blanket = obj ? null : this.blanketAt(p);
    if (blanket) {
      this.foldBlanket(blanket, p, p);
      return;
    }
    const spot = obj ? null : this.unhideSpotAt(p);
    if (spot) {
      Sound.play('s15');
      Game.openOverlay('hiddenList', { zoneId: spot.def.type === 'trash' ? 'trash' : this.zoneId, spotName: spot.def.name });
    }
  },

  // 물건 위에서 드래그를 시작하면 집어 들고, 얼룩 위에서 시작하면 닦기가 된다. 이불은 끄는 대로 끝이 접히다가 손을 떼면 한 번 접힌다.
  dragStart(from, p) {
    const obj = Objects.thingAt(this.zoneId, from);
    if (obj && Objects.canDrag(obj)) {
      this.closeMemo();
      const r = Objects.rect(obj);
      this.drag = { obj, offset: { x: from.x - r.x, y: from.y - r.y }, pos: { x: r.x, y: r.y } };
      this.pickHint = null;
      if (!GameState.hints.pick[obj.type]) {
        GameState.hints.pick[obj.type] = true;
        this.pickHint = this.pickHintText(obj);
      }
      Sound.play('s1');
      this.dragMove(p, from);
      return;
    }
    if (obj) {
      // 사진은 끌 수 없다. 끌어 보면 숨길 것이 아니라는 까닭을 누른 자리 가까이 띄운다.
      if (obj.type === 'photo') {
        const q = this.toastPoint(from);
        this.showToast(this.PHOTO_DRAG, q.x, q.y);
      }
      return;
    }
    const g = Objects.at(this.zoneId, from, ['blanket', 'stain']);
    if (!g || (g.type === 'blanket' && GameState.cleaning[g.id].done)) return;
    this.closeMemo();
    this.gesture = { obj: g, start: { x: from.x, y: from.y } };
    this.dragMove(p, from);
  },

  dragMove(p, prev) {
    if (this.drag) {
      this.drag.pos = { x: p.x - this.drag.offset.x, y: p.y - this.drag.offset.y };
    } else if (this.gesture && this.gesture.obj.type === 'stain') {
      // 문지른 자리만 지워지고, STAIN_DONE_RATIO만큼 지우면 손을 떼기 전이라도 남은 얼룩이 사라진다.
      this.wipeAt = millis() / 1000;
      if (Objects.wipeStain(this.gesture.obj, prev, p)) {
        this.shines.push({ id: this.gesture.obj.id, zone: this.zoneId, t0: millis() / 1000 });
        this.gesture = null;
        Sound.play('s9');
      }
    }
  },

  // 끌던 물건은 받는 곳에 놓였을 때만 사라지고, 아니면 제자리로 돌아간다. 이불은 손을 떼면 한 번 접힌다.
  dragEnd(p) {
    if (this.drag) {
      const spot = Objects.drop(this.zoneId, this.drag.obj, p);
      // 받지 않는 곳이나 빈 곳에 놓아 제자리로 돌아간 것은 상태가 바뀌지 않으므로 플레이테스트 기록(?playtest)에 따로 알린다.
      // 받지 않는 놓는 곳이면 그 까닭을 놓은 자리 가까이 띄운다.
      if (!spot) {
        const over = Objects.spotAt(this.zoneId, p);
        Playtest.note('back', this.drag.obj.id, over ? over.def.type : null);
        const why = over && (this.REJECT[over.def.type] || {})[this.drag.obj.type];
        if (why) {
          const q = this.toastPoint(p);
          this.showToast(why, q.x, q.y);
        }
      }
      Sound.play(spot ? Sound.DROP[spot.def.type] : 's5');
      this.drag = null;
      this.pickHint = null;
    } else if (this.gesture) {
      if (this.gesture.obj.type === 'blanket') this.foldBlanket(this.gesture.obj, this.gesture.start, p);
      this.gesture = null;
    }
  },

  // 이불을 한 번 접는다. 이불 위를 눌렀다 떼면 한 번이고, 끌었다 놓아도 거리와 관계없이 한 번이다.
  // 2026-12-12 기획 담당 아이디어로 좌우로 쓸기에서 바꿨다(플레이테스트 27판 가운데 12판이 이불을 개지 못함).
  // 접힌 끝은 접힌 자리로 살짝 넘치게 붙고, BLANKET_STROKES번째에는 갠 이불 그림이 바닥을 기준으로 눌렸다가 펴진다.
  foldBlanket(obj, start, end) {
    const st = GameState.cleaning[obj.id];
    if (st.done) return;
    const from = this.gesture && this.gesture.obj === obj ? this.blanketPreview(obj, start, end) : this.blanketNowRect(obj);
    Objects.foldBlanket(obj, Objects.blanketSide(obj, start, end));
    // 손 시범은 누르는 동안 멈추지만, 누르고 떼기가 두 프레임 사이에 끝나면 그 판정을 지나치므로 여기서도 멈춘다.
    if (this.demo && this.demo.id === obj.id) this.demo = null;
    Sound.play('s7');
    if (st.done) Sound.play('s9');
    const t0 = millis() / 1000;
    if (st.done) this.anims[obj.id] = { from, done: true, t0, sec: this.BLANKET_DONE_SEC };
    else this.anims[obj.id] = { from, to: Objects.blanketRect(obj, st.folds.left, st.folds.right), t0, sec: this.BLANKET_SNAP_SEC };
  },

  // 누른 점 start에서 지금 점 p까지 끄는 도중의 이불 사각형. 손이 출발한 쪽 끝이 손을 따라 들어오고,
  // 이불 폭의 BLANKET_MIN_RATIO만큼 끌면 한 번 접힌 모습이 된다. 세로로 더 움직였으면 그대로다.
  blanketPreview(obj, start, p) {
    const st = GameState.cleaning[obj.id];
    const dx = p.x - start.x;
    const dy = p.y - start.y;
    if (Math.abs(dx) <= Math.abs(dy)) return Objects.blanketRect(obj, st.folds.left, st.folds.right);
    const k = Math.min(1, Math.abs(dx) / (obj.base.w * CONFIG.BLANKET_MIN_RATIO));
    return dx > 0 ? Objects.blanketRect(obj, st.folds.left + k, st.folds.right) : Objects.blanketRect(obj, st.folds.left, st.folds.right + k);
  },

  // 이불을 그린다. 구겨진 이불(c11)은 접힌 만큼 좁힌 사각형에 그리고, 다 개면 갠 이불(c11_folded)을 그린다.
  drawBlanket(obj) {
    const st = GameState.cleaning[obj.id];
    const anim = this.anims[obj.id];
    const t = anim ? Math.min(1, (millis() / 1000 - anim.t0) / anim.sec) : 1;
    if (st.done) {
      const f = Art.rect(obj.id + '_folded');
      if (!anim || !anim.done || t >= 1) {
        Art.layer(obj.id + '_folded');
        return;
      }
      // 마지막으로 접힌 구겨진 이불은 빨리 옅어지고, 갠 이불은 바닥 가운데를 기준으로 눌렸다가 솟은 뒤 제 모양이 된다.
      Art.draw(obj.id, anim.from.x, anim.from.y, anim.from.w, anim.from.h, Math.max(0, 1 - t * 4));
      const [sx, sy] = this.squash(t);
      push();
      translate(f.x + f.w / 2, f.y + f.h);
      scale(sx, sy);
      Art.draw(obj.id + '_folded', -f.w / 2, -f.h, f.w, f.h, Math.min(1, t * 4));
      pop();
      return;
    }
    const r = this.blanketNowRect(obj);
    Art.draw(obj.id, r.x, r.y, r.w, r.h);
  },

  // 지금 그릴 구겨진 이불의 사각형. 끄는 도중이면 손을 따라 접히는 모습이고, 막 접었으면 접힌 자리로 붙는 도중이다.
  blanketNowRect(obj) {
    const st = GameState.cleaning[obj.id];
    const anim = this.anims[obj.id];
    if (this.gesture && this.gesture.obj === obj) return this.blanketPreview(obj, this.gesture.start, this.pointer);
    const t = anim ? (millis() / 1000 - anim.t0) / anim.sec : 1;
    if (anim && !anim.done && t < 1) return this.lerpRect(anim.from, anim.to, this.easeOutBack(Math.max(0, t)));
    return Objects.blanketRect(obj, st.folds.left, st.folds.right);
  },

  // 다 개지 않은 이불 가운데에 접은 횟수를 '1/3'처럼 띄워, 몇 번 더 누르면 되는지 보인다(2026-12-12 기획 담당 아이디어).
  drawBlanketCount() {
    for (const obj of Objects.inZone(this.zoneId)) {
      const text = obj.type === 'blanket' ? this.blanketCountText(obj) : null;
      if (text) UI.drawNameTag(this.blanketCountRect(obj), text, { size: this.COUNT_TAG.size });
    }
  },

  // 접은 횟수 표시의 글. 다 갠 이불에는 표시가 없다(null).
  blanketCountText(obj) {
    const st = GameState.cleaning[obj.id];
    return st.done ? null : st.strokes + '/' + CONFIG.BLANKET_STROKES;
  },

  // 접은 횟수 표시의 자리. 구겨진 이불 그림의 가운데에 두어 이불이 접혀 들어와도 표시는 움직이지 않는다.
  // 한쪽 끝만 두 번 접어도 가운데는 이불 안에 남는다(한 번에 91px씩 들어옴).
  blanketCountRect(obj) {
    const a = Art.rect(obj.id);
    const { w, h } = this.COUNT_TAG;
    return { x: a.x + a.w / 2 - w / 2, y: a.y + a.h / 2 - h / 2, w, h };
  },

  // 다 갠 이불의 가로, 세로 배율. 처음에 납작하게 눌렸다가 위로 솟고, 조금 흔들린 뒤 1로 돌아온다.
  squash(t) {
    const keys = [[0, 1.1, 0.86], [0.4, 0.96, 1.06], [0.7, 1.02, 0.98], [1, 1, 1]];
    for (let i = 1; i < keys.length; i++) {
      if (t > keys[i][0]) continue;
      const [t0, x0, y0] = keys[i - 1];
      const [t1, x1, y1] = keys[i];
      const u = this.easeOut((t - t0) / (t1 - t0));
      return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
    }
    return [1, 1];
  },

  lerpRect(a, b, u) {
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, w: a.w + (b.w - a.w) * u, h: a.h + (b.h - a.h) * u };
  },

  easeOut(t) {
    return 1 - (1 - t) * (1 - t);
  },

  // 끝에서 조금 넘쳤다가 돌아온다(넘치는 정도 약 4%).
  easeOutBack(t) {
    const c = 1.0;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },

  // 다 닦은 얼룩이 남은 자국째 옅어지고, 그 자리에 밝은 타원이 번졌다가 사라진다.
  drawShines() {
    const now = millis() / 1000;
    this.shines = this.shines.filter(s => now - s.t0 < this.STAIN_DONE_SEC);
    for (const s of this.shines) {
      if (s.zone !== this.zoneId) continue;
      const t = (now - s.t0) / this.STAIN_DONE_SEC;
      const r = Art.rect(s.id);
      const cv = GameState.cleaning[s.id].canvas;
      if (cv) {
        drawingContext.save();
        drawingContext.globalAlpha = 1 - t;
        drawingContext.drawImage(cv, r.x, r.y, r.w, r.h);
        drawingContext.restore();
      }
      const k = 1 + 0.35 * t;
      noStroke();
      fill(...this.SHINE, 130 * (1 - t));
      ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w * k + 16, r.h * k + 12);
    }
  },

  // 시간이 다 되거나 전화가 와서 끊긴 드래그. 물건은 제자리로 돌아가고, 끌던 이불은 세지 않는다.
  dragCancel() {
    this.drag = null;
    this.gesture = null;
    this.pickHint = null;
  }
};
