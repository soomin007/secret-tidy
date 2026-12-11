// 방 전체 화면이다. 방 그림(bg_room) 위에 책상, 침대, 옷장, 바닥 네 구역의 이름표를 세우고, 구역을 누르면 그 근접 컷으로 간다.
// 구역을 누르는 곳은 data/layout.js의 LAYOUT.room.zones에 다각형(poly)으로 적고, 그 다각형과 이름표를 합친 곳을 누른 것으로 본다.
// 오른쪽 아래 [준비 완료]는 확인 창을 띄우고, 확인하면 엔딩 판정으로 간다. 확인을 기다리는 동안에도 타이머는 흐른다.

const SceneRoom = {
  READY_BUTTON: { x: 1040, y: 628, w: 210, h: 64, label: '준비 완료' },
  ZONE_ORDER: ['desk', 'bed', 'closet', 'floor'],
  TAG: { w: 96, h: 44 },

  enter() {},

  update() {},

  // 구역 이름표. LAYOUT.room.zones[id].tag를 가운데로 둔다.
  zoneTag(id) {
    const c = LAYOUT.room.zones[id].tag;
    return { x: c.x - this.TAG.w / 2, y: c.y - this.TAG.h / 2, w: this.TAG.w, h: this.TAG.h };
  },

  zoneOutline(id) {
    return [LAYOUT.room.zones[id].poly, Geom.rectPoly(this.zoneTag(id))];
  },

  // 구역 윤곽을 감싸는 사각형
  zoneRect(id) {
    return Geom.bbox(this.zoneOutline(id));
  },

  // 구역 이름표의 가운데. 사람이 구역을 누를 때 가장 먼저 누르는 곳이라 검사 도구도 여기를 누른다.
  zoneCenter(id) {
    const t = this.zoneTag(id);
    return { x: t.x + t.w / 2, y: t.y + t.h / 2 };
  },

  zoneAt(p) {
    for (const id of this.ZONE_ORDER) {
      if (this.zoneOutline(id).some(poly => Geom.inPoly(p, poly))) return id;
    }
    return null;
  },

  hud() {
    return { place: '방 전체', back: false, notebook: true, hiddenCount: CONFIG.SHOW_HIDDEN_COUNT ? GameState.hiddenCount() : null };
  },

  // 방 그림과 구역 이름표를 그린다. hover는 강조할 구역 id다. 강조한 구역은 윤곽을 굵은 선으로 두르고 안을 조금 밝힌다.
  drawRoom(hover, debug) {
    Art.full('bg_room');
    for (const id of this.ZONE_ORDER) {
      const z = LAYOUT.room.zones[id];
      if (id === hover) {
        push();
        fill(255, 250, 236, 70);
        stroke(...UI.COLOR.onDark);
        strokeWeight(4);
        Geom.poly(z.poly);
        pop();
      }
      const t = this.zoneTag(id);
      UI.drawNameTag(t, ZONE_NAMES[id], { size: 22 });
      if (debug) {
        UI.drawDebugOutline(this.zoneOutline(id), id);
        const left = Game.remainingInZone(id);
        push();
        noStroke();
        fill(...UI.COLOR.debug);
        textAlign(CENTER, TOP);
        textSize(15);
        text('남은 ex ' + left.ex + ', 청소 ' + left.clean, t.x + t.w / 2, t.y + t.h + 4);
        pop();
      }
    }
  },

  draw(m) {
    const free = Game.inputFree();
    const hover = free ? this.zoneAt(m) : null;
    this.drawRoom(hover, Game.debugView);

    UI.drawButton(this.READY_BUTTON, { hover: free && UI.inRect(m, this.READY_BUTTON), textSize: 22 });
    if (Game.debugView) UI.drawDebugFrame(this.READY_BUTTON, 'ready');
  },

  isClickable(m) {
    return UI.inRect(m, this.READY_BUTTON) || UI.inRect(m, UI.NOTEBOOK_BUTTON) || this.zoneAt(m) !== null;
  },

  click(p) {
    if (UI.inRect(p, UI.NOTEBOOK_BUTTON)) {
      OverlayNotebook.open();
      return;
    }
    if (UI.inRect(p, this.READY_BUTTON)) {
      Sound.play('s15');
      Game.openOverlay('confirm');
      return;
    }
    const zone = this.zoneAt(p);
    if (zone) {
      Sound.play(ZONE_SOUNDS[zone] || 's15');
      Game.goTo('zone', { zoneId: zone });
    }
  }
};
