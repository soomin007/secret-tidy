// 사진을 처음 클릭하면 뜨는 회상이다. 어두운 막 위 왼쪽에 사진을 크게(<id>_big) 띄우고, 오른쪽에 사진의 title과 text,
// 그 아래에 진행 막대를 FLASHBACK_SEC 동안 보여 준다.
// 회상 중에는 입력을 받지 않고 타이머는 계속 흐른다. 끝까지 보면 그 사진을 본 것으로 적는다.
// 회상 중에 전화 시간이 되면 전화는 회상이 끝난 직후에 온다(overlays/call.js).

const OverlayFlashback = {
  PHOTO_BOX: { x: 90, y: 110, w: 470, h: 470 },
  TEXT: { x: 620, y: 120, w: 570 },
  BAR: { x: 620, y: 556, w: 570, h: 22 },

  photo: null,
  elapsed: 0,

  enter(params) {
    this.photo = PHOTOS.find(p => p.id === params.photoId);
    this.elapsed = 0;
    Sound.play('s12');
  },

  // dt는 게임 시간이다. 디버그 키 P로 멈추면 0이 들어와 회상도 멈춘다.
  update(dt) {
    this.elapsed += dt;
    GameState.stats.flashbackSec += dt;
    if (this.elapsed >= CONFIG.FLASHBACK_SEC) {
      GameState.seePhoto(this.photo.id);
      Game.closeOverlay();
    }
  },

  // 회상과 사진 다시 보기가 함께 쓰는 그림: 어두운 막, 큰 사진, 사진 제목, 사진 글
  drawMemory(photo) {
    noStroke();
    fill(...UI.COLOR.dark, 232);
    rect(0, 0, UI.W, UI.H);
    Art.fit(photo.id + '_big', this.PHOTO_BOX);

    const t = this.TEXT;
    fill(...UI.COLOR.subOnDark);
    textAlign(LEFT, TOP);
    textStyle(NORMAL);
    textSize(18);
    text('회상', t.x, t.y);

    fill(...UI.COLOR.onDark);
    textStyle(BOLD);
    const title = UI.fitLines(photo.title, t.w, 2, 32, 22);
    textSize(title.size);
    UI.drawLines(title.lines, t.x, t.y + 36, title.size * 1.3, LEFT);

    push();
    textFont(GameFont.body());
    fill(...UI.COLOR.subOnDark);
    textStyle(NORMAL);
    const top = t.y + 36 + title.lines.length * title.size * 1.3 + 24;
    const body = UI.fitLines(photo.text, t.w, 9, 22, 15);
    textSize(body.size);
    UI.drawLines(body.lines, t.x, top, body.size * 1.65, LEFT);
    pop();
  },

  draw() {
    this.drawMemory(this.photo);
    UI.drawProgress(this.BAR, this.elapsed / CONFIG.FLASHBACK_SEC);
  },

  isClickable() {
    return false;
  }
};
