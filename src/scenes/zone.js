// 근접 컷이다. 장면 하나를 zoneId만 바꿔 옷장, 책상, 침대, 바닥 네 구역에 다시 쓴다.
// 구역 배경(bg_<구역>) 위에 판정 물건, 사진, 청소 물건의 레이어 그림을 제자리에 겹쳐 그린다(src/objects.js).
// 왼쪽 위에 구역 이름과 [방 전체로] 버튼이 있고, 그 오른쪽에 놓는 곳 단추(숨김 장소, 휴지통, 빨래 바구니)를 한 줄로 둔다.
// 물건에 마우스를 올리면 그 위에 이름표가 뜬다. 판정 물건을 클릭하면 화면 아래에 메모 카드가 열린다.
// 드래그한 물건은 받는 놓는 곳 단추 위에 놓아야 들어가고, 아니면 제자리로 돌아간다.

const SceneZone = {
  // 판정 물건(ex, current, mine)은 그림만으로는 누구 것인지 알 수 없다. 메모를 읽어야 구분한다는 것이 이 게임의 핵심 판단이다.
  // 디버그 표시(D)를 켰을 때만 분류별 색으로 테두리를 두른다.
  DEBUG_LINE: {
    ex: [226, 60, 50],
    current: [40, 110, 220],
    mine: [40, 160, 70]
  },
  HOVER_FILTER: 'brightness(1.12)',   // 마우스를 올린 물건을 조금 밝게 한다
  ICON: 40,                           // 놓는 곳 단추의 아이콘 크기
  SPOT_ICON: { hide: 'icon_hide', trash: 'icon_trash', laundry: 'icon_laundry' },

  CAT_MOVE_SEC: 1.5,   // 고양이가 다음 물건 옆으로 옮겨 가는 간격(초)

  zoneId: null,
  memo: null,     // 열린 메모 카드 { id, detailed }
  drag: null,     // 끌고 있는 물건 { obj, offset, pos }
  gesture: null,  // 이불이나 얼룩 위에서 누른 채 움직이는 중 { obj, start }

  enter(params) {
    this.zoneId = params.zoneId;
    this.memo = null;
    this.drag = null;
    this.gesture = null;
  },

  // dt는 게임 시간이다. 메모 카드가 열려 있던 시간을 테스트용 기록에 더한다.
  update(dt) {
    if (this.memo) GameState.stats.memoOpenSec += dt;
  },

  hud() {
    return {
      place: ZONE_NAMES[this.zoneId],
      back: true,
      hiddenCount: CONFIG.SHOW_HIDDEN_COUNT ? GameState.hiddenCount() : null
    };
  },

  // 이 구역에 배치된 고양이의 자리. 아직 숨기지 않은 mine 물건 옆(Objects.catSpot)을 CAT_MOVE_SEC마다 차례로 옮겨 다니고,
  // 그런 물건이 없으면 LAYOUT.catRest에 앉는다. 고양이가 배치되지 않은 구역이면 null이다.
  // 타이머가 흐른 시간으로 자리를 정하므로, 일시정지(P) 중에는 고양이도 멈춘다.
  catPosition() {
    if (GameState.cat.zone !== this.zoneId) return null;
    const targets = GameState.catTargets(this.zoneId);
    if (!targets.length) return Object.assign({ itemId: null }, LAYOUT.catRest[this.zoneId]);
    const it = targets[Math.floor(GameTimer.elapsed / this.CAT_MOVE_SEC) % targets.length];
    return Object.assign({ itemId: it.id }, Objects.catSpot(Objects.get(it.id)));
  },

  // 물건 이름표에 쓰는 이름
  label(obj) {
    if (obj.type === 'photo') return obj.def.title;
    return UI.plain(obj.def.name);
  },

  draw(m) {
    Art.full('bg_' + this.zoneId);
    const free = Game.inputFree();
    const held = this.drag ? this.drag.obj : null;
    let hover = null;
    if (free) {
      hover = Objects.at(this.zoneId, m, ['item', 'photo', 'trash', 'laundry', 'blanket', 'stain']);
      if (!hover && this.unhideSpotAt(m)) hover = this.unhideSpotAt(m);
    } else if (held && !Game.overlay) {
      // 끌고 있는 물건을 받는 놓는 곳에 올라가면 그 단추가 밝아진다.
      const spot = Objects.at(this.zoneId, m, ['spot']);
      if (spot && Objects.accepts(spot, held)) hover = spot;
    }

    for (const obj of Objects.inZone(this.zoneId)) {
      if (!Objects.isVisible(obj) || obj === held) continue;
      this.drawObject(obj, { hover: obj === hover, held });
    }
    const cat = this.catPosition();
    if (cat) UI.drawCat(cat.x, cat.y, LAYOUT.catHeight.zone, false);
    // 끌고 있는 물건은 커서를 따라 맨 위에 그린다.
    if (held) {
      const r = Objects.rect(held);
      this.drawObject(held, { hover: true, dx: this.drag.pos.x - r.x, dy: this.drag.pos.y - r.y });
    }
    // 이름표는 물건 그림을 가리지 않게 마우스를 올린 물건 하나에만 띄운다.
    if (hover && hover.type !== 'spot' && !held) UI.drawNameTag(Objects.tagRect(hover), this.label(hover), { bold: hover.type === 'item' });

    if (this.memo) {
      const item = Objects.get(this.memo.id).def;
      UI.drawMemoCard(item, this.memo.detailed, free && UI.inRect(m, UI.MEMO_DETAIL_BUTTON));
    }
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
        // 문지를수록 옅어진다.
        const progress = Gestures.wipeProgress(GameState.cleaning[obj.id].wiped, CONFIG);
        Art.layer(obj.id, dx, dy, 1 - 0.8 * progress);
      } else if (obj.type === 'blanket') {
        // 구겨진 이불(c11)이 쓸 때마다 옅어지고, 그 자리에 갠 이불(c11_folded)이 짙어진다.
        const st = GameState.cleaning[obj.id];
        const k = st.done ? 1 : Gestures.blanketProgress(st.strokes, CONFIG);
        Art.layer(obj.id, dx, dy, 1 - k);
        Art.layer(obj.id + '_folded', dx, dy, k);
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

  // 놓는 곳 단추: 틀(ui_drop) 왼쪽에 아이콘, 오른쪽에 이름과 넣은 개수를 쓴다.
  // 물건을 끄는 동안에는 그 물건을 받지 않는 단추를 흐리게 해서, 놓기 전에 들어갈 곳을 알 수 있게 한다.
  drawSpot(obj, opts) {
    const r = Objects.spotRect(obj);
    const count = obj.def.type === 'hide' ? GameState.hiddenInZone(this.zoneId).length : GameState.cleanedCount(this.zoneId, obj.def.type);
    const dim = opts.held && !Objects.accepts(obj, opts.held);
    const alpha = dim ? 0.4 : 1;
    push();
    Art.nine(opts.hover ? 'ui_drop_hover' : 'ui_drop', r, alpha);
    const ic = this.ICON;
    Art.draw(this.SPOT_ICON[obj.def.type], r.x + 14, r.y + (r.h - ic) / 2, ic, ic, alpha);
    const tx = r.x + 14 + ic + 8;
    const tw = r.x + r.w - 14 - tx;
    noStroke();
    fill(...UI.COLOR.onDark, 255 * alpha);
    textAlign(LEFT, CENTER);
    textStyle(BOLD);
    UI.fitTextSize(obj.def.name, tw, 16, 12);
    text(obj.def.name, tx, r.y + r.h / 2 - 9);
    textStyle(NORMAL);
    textSize(14);
    fill(...UI.COLOR.subOnDark, 255 * alpha);
    text(count + '개', tx, r.y + r.h / 2 + 11);
    pop();
    if (Game.debugView) UI.drawDebugFrame(r, obj.id);
  },

  // ALLOW_UNHIDE가 true일 때 누르면 숨긴 물건 목록이 뜨는 숨김 장소
  unhideSpotAt(p) {
    if (!CONFIG.ALLOW_UNHIDE) return null;
    const spot = Objects.at(this.zoneId, p, ['spot']);
    return spot && spot.def.type === 'hide' ? spot : null;
  },

  isClickable(m) {
    if (UI.inRect(m, UI.BACK_BUTTON)) return true;
    if (this.memo && !this.memo.detailed && UI.inRect(m, UI.MEMO_DETAIL_BUTTON)) return true;
    return Objects.thingAt(this.zoneId, m) !== null || this.unhideSpotAt(m) !== null;
  },

  isHolding() {
    return this.drag !== null;
  },

  openMemo(id) {
    if (this.memo && this.memo.id === id) return;
    this.memo = { id, detailed: false };
    GameState.stats.memoOpens += 1;
  },

  closeMemo() {
    this.memo = null;
  },

  click(p) {
    if (UI.inRect(p, UI.BACK_BUTTON)) {
      Game.goTo('room');
      return;
    }
    if (this.memo && UI.inRect(p, UI.MEMO_CARD)) {
      if (!this.memo.detailed && UI.inRect(p, UI.MEMO_DETAIL_BUTTON)) {
        this.memo.detailed = true;
        GameState.stats.detailClicks += 1;
      }
      return;
    }
    const obj = Objects.thingAt(this.zoneId, p);
    if (obj && obj.type === 'item') {
      this.openMemo(obj.id);
      return;
    }
    // 빈 곳이나 메모가 없는 물건을 누르면 카드가 닫힌다.
    this.closeMemo();
    if (obj && obj.type === 'photo') {
      // 처음 보는 사진은 회상, 본 사진은 PHOTO_REVIEW_COSTS_TIME에 따라 회상을 다시 하거나 같은 내용만 띄운다.
      const replay = !GameState.photos[obj.id].seen || CONFIG.PHOTO_REVIEW_COSTS_TIME;
      Game.openOverlay(replay ? 'flashback' : 'photoView', { photoId: obj.id });
      return;
    }
    const spot = obj ? null : this.unhideSpotAt(p);
    if (spot) Game.openOverlay('hiddenList', { zoneId: this.zoneId, spotName: spot.def.name });
  },

  // 물건 위에서 드래그를 시작하면 집어 들고, 이불이나 얼룩 위에서 시작하면 쓸기나 닦기가 된다.
  dragStart(from, p) {
    const obj = Objects.thingAt(this.zoneId, from);
    if (obj && Objects.canDrag(obj)) {
      this.closeMemo();
      const r = Objects.rect(obj);
      this.drag = { obj, offset: { x: from.x - r.x, y: from.y - r.y }, pos: { x: r.x, y: r.y } };
      this.dragMove(p, from);
      return;
    }
    if (obj) return;
    const g = Objects.at(this.zoneId, from, ['blanket', 'stain']);
    if (!g) return;
    this.closeMemo();
    this.gesture = { obj: g, start: { x: from.x, y: from.y } };
    this.dragMove(p, from);
  },

  dragMove(p, prev) {
    if (this.drag) {
      this.drag.pos = { x: p.x - this.drag.offset.x, y: p.y - this.drag.offset.y };
    } else if (this.gesture && this.gesture.obj.type === 'stain') {
      // 기준 거리에 닿으면 손을 떼기 전이라도 얼룩이 바로 사라진다.
      if (Objects.wipeStain(this.gesture.obj, prev, p)) this.gesture = null;
    }
  },

  // 끌던 물건은 받는 곳에 놓였을 때만 사라지고, 아니면 제자리로 돌아간다. 이불은 손을 뗄 때 쓸기 한 번을 판정한다.
  dragEnd(p) {
    if (this.drag) {
      Objects.drop(this.zoneId, this.drag.obj, p);
      this.drag = null;
    } else if (this.gesture) {
      if (this.gesture.obj.type === 'blanket') Objects.strokeBlanket(this.gesture.obj, this.gesture.start, p);
      this.gesture = null;
    }
  },

  // 시간이 다 되거나 전화가 와서 끊긴 드래그. 물건은 제자리로 돌아가고, 쓰던 이불은 세지 않는다.
  dragCancel() {
    this.drag = null;
    this.gesture = null;
  }
};
