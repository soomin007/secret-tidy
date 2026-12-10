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

  BLANKET_SNAP_SEC: 0.22,   // 손을 뗀 이불이 접힌 자리로 붙는 시간
  BLANKET_BACK_SEC: 0.18,   // 짧게 쓴 이불이 제자리로 돌아가는 시간
  BLANKET_DONE_SEC: 0.36,   // 다 갠 이불이 눌렸다 펴지는 시간
  STAIN_DONE_SEC: 0.35,     // 다 닦은 얼룩이 사라지며 그 자리가 밝아지는 시간
  SHINE: [255, 244, 222],   // 다 닦은 자리가 잠깐 밝아지는 색

  zoneId: null,
  memo: null,     // 열린 메모 카드 { id, detailed }
  drag: null,     // 끌고 있는 물건 { obj, offset, pos }
  gesture: null,  // 이불이나 얼룩 위에서 누른 채 움직이는 중 { obj, start }
  wipeAt: -1,     // 얼룩을 마지막으로 문지른 때(초). 문지르는 소리를 이어 낼지 src/sound.js가 본다
  pointer: { x: 0, y: 0 },  // 이번 프레임의 마우스 자리(논리 좌표)
  anims: {},      // 이불의 움직임 { from, to, back, done, t0, sec }. 손을 뗀 뒤 잠깐만 있다
  shines: [],     // 다 닦은 얼룩이 사라지는 중 { id, zone, t0 }

  enter(params) {
    this.zoneId = params.zoneId;
    this.memo = null;
    this.drag = null;
    this.gesture = null;
    this.anims = {};
    this.shines = [];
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
    this.pointer = m;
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
    if (this.memo && UI.inRect(p, UI.MEMO_CARD)) {
      if (!this.memo.detailed && UI.inRect(p, UI.MEMO_DETAIL_BUTTON)) {
        this.memo.detailed = true;
        GameState.stats.detailClicks += 1;
        Sound.play('s20');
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
    if (spot) {
      Sound.play('s15');
      Game.openOverlay('hiddenList', { zoneId: this.zoneId, spotName: spot.def.name });
    }
  },

  // 물건 위에서 드래그를 시작하면 집어 들고, 이불이나 얼룩 위에서 시작하면 쓸기나 닦기가 된다.
  dragStart(from, p) {
    const obj = Objects.thingAt(this.zoneId, from);
    if (obj && Objects.canDrag(obj)) {
      this.closeMemo();
      const r = Objects.rect(obj);
      this.drag = { obj, offset: { x: from.x - r.x, y: from.y - r.y }, pos: { x: r.x, y: r.y } };
      Sound.play('s1');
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
      // 문지른 자리만 지워지고, STAIN_DONE_RATIO만큼 지우면 손을 떼기 전이라도 남은 얼룩이 사라진다.
      this.wipeAt = millis() / 1000;
      if (Objects.wipeStain(this.gesture.obj, prev, p)) {
        this.shines.push({ id: this.gesture.obj.id, zone: this.zoneId, t0: millis() / 1000 });
        this.gesture = null;
        Sound.play('s9');
      }
    }
  },

  // 끌던 물건은 받는 곳에 놓였을 때만 사라지고, 아니면 제자리로 돌아간다. 이불은 손을 뗄 때 쓸기 한 번을 판정한다.
  dragEnd(p) {
    if (this.drag) {
      const spot = Objects.drop(this.zoneId, this.drag.obj, p);
      // 받지 않는 곳이나 빈 곳에 놓아 제자리로 돌아간 것은 상태가 바뀌지 않으므로 플레이테스트 기록(?playtest)에 따로 알린다.
      if (!spot) {
        const over = Objects.at(this.zoneId, p, ['spot']);
        Playtest.note('back', this.drag.obj.id, over ? over.def.type : null);
      }
      Sound.play(spot ? Sound.DROP[spot.def.type] : 's5');
      this.drag = null;
    } else if (this.gesture) {
      if (this.gesture.obj.type === 'blanket') this.releaseBlanket(this.gesture.obj, this.gesture.start, p);
      this.gesture = null;
    }
  },

  // 이불 위에서 손을 뗐다. 쓸기로 인정되면 한 번 접힌 자리로 살짝 넘치게 붙고, 아니면 제자리로 돌아간다.
  // 세 번째로 인정되면 갠 이불 그림이 바닥을 기준으로 눌렸다가 펴진다.
  releaseBlanket(obj, start, end) {
    const from = this.blanketPreview(obj, start, end);
    const counted = Objects.strokeBlanket(obj, start, end);
    const st = GameState.cleaning[obj.id];
    if (counted) Sound.play('s7');
    if (counted && st.done) Sound.play('s9');
    const t0 = millis() / 1000;
    if (st.done) {
      this.anims[obj.id] = { from, done: true, t0, sec: this.BLANKET_DONE_SEC };
    } else {
      const to = Objects.blanketRect(obj, st.folds.left, st.folds.right);
      this.anims[obj.id] = { from, to, back: !counted, t0, sec: counted ? this.BLANKET_SNAP_SEC : this.BLANKET_BACK_SEC };
    }
  },

  // 누른 점 start에서 지금 점 p까지 쓰는 도중의 이불 사각형. 손이 출발한 쪽 끝이 손을 따라 들어오고,
  // 쓸기로 인정되는 거리(이불 폭의 BLANKET_MIN_RATIO)에서 꼭 한 번 접힌 모습이 된다. 세로로 더 움직였으면 그대로다.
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
    let r;
    if (this.gesture && this.gesture.obj === obj) r = this.blanketPreview(obj, this.gesture.start, this.pointer);
    else if (anim && !anim.done && t < 1) r = this.lerpRect(anim.from, anim.to, anim.back ? this.easeOut(t) : this.easeOutBack(t));
    else r = Objects.blanketRect(obj, st.folds.left, st.folds.right);
    Art.draw(obj.id, r.x, r.y, r.w, r.h);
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

  // 시간이 다 되거나 전화가 와서 끊긴 드래그. 물건은 제자리로 돌아가고, 쓰던 이불은 세지 않는다.
  dragCancel() {
    this.drag = null;
    this.gesture = null;
  }
};
