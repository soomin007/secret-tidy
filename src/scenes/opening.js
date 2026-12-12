// 오프닝이다. STORY(S#2~S#3)의 장면 그림(장면 번호를 딴 story_s2~s3)을 깔고, 대사를 화면 아래 대사 창에 한 줄씩 보여 준다.
// 대사는 한 글자씩 나오고(src/typer.js), 나오는 중에 누르면 그 줄이 다 나온다. 다 나온 뒤에 누르면 다음 줄로 넘어가고,
// 장면 이름(scene, 'S#2. 서아의 방')은 그림을 고르는 데만 쓰고 화면에 띄우지 않는다. 대본의 장면 번호가 플레이어에게 보여
// 어색하다는 사용자 의견으로 2026-12-12에 뺐다.
// 마지막 줄 다음의 클릭은 게임 방법 안내로 넘어간다. [오프닝 건너뛰기]는 확인 창을 먼저 띄운다. 처음 하는 사람이 줄을 넘기려고
// 연달아 누르다 단추에 걸려 이야기를 놓치는 일이 2026-12-11 플레이테스트에서 잦았기 때문이다(known-issues 53).
// Space, Enter, →는 대사 창을 누른 것과 같고, ←는 [이전]과 같다.
// 대사 창 오른쪽 위에 붙인 [이전]은 한 줄 앞으로 돌아간다(첫 줄에서는 그리지 않는다). 이미 본 줄은 한 글자씩 치지 않고 한 번에 보여 준다.
// 게임 방법 안내 첫 쪽의 [이전]으로 돌아오면 오프닝을 떠난 줄(leftAt)에서 시작한다. 건너뛰었으면 건너뛴 줄, 끝까지 봤으면 마지막 줄이다.
// S#1(골목 모퉁이)은 2026-12-12 사용자 결정으로 STORY에서 뺐다. 오프닝은 그림 story_s1을 쓰지 않는다(안내 그림에는 쓴다).
// STORY 가운데 SKIP_LINES로 시작하는 줄은 화면에 내지 않는다. 안내(LINES)처럼 원문은 그대로 두고 보여 줄 줄만 고른다.

const SceneOpening = {
  // [이전]은 대사 창(y 520부터) 바로 위 오른쪽에 붙여 읽던 자리 가까이 두고, 짙은 틀로 그린다.
  // 밝은 종이 틀은 오프닝 그림의 밝은 벽과 명암비가 1.0~1.2 대 1이라 잘 보이지 않았다(2026-12-07 사용자 지적).
  // [오프닝 건너뛰기]는 줄을 넘기며 누르는 자리에서 멀리, 안내의 [안내 건너뛰기]와 같은 오른쪽 위 구석에 둔다(2026-12-12 사용자 결정).
  SKIP_BUTTON: { x: 1114, y: 24, w: 150, h: 48, label: '오프닝 건너뛰기' },
  PREV_BUTTON: { x: 908, y: 466, w: 110, h: 46, label: '이전' },
  // 화면에 내지 않는 STORY 줄의 첫머리. tools/check.js가 첫머리마다 STORY의 꼭 한 줄과 맞는지 본다.
  // 2026-12-10에 사용자가 준 축약본 15줄로 STORY를 바꿨고, 플레이테스트에서는 모두 보여 준다.
  SKIP_LINES: [],
  lines: [],          // STORY를 한 줄씩 편 목록. { scene, art, sceneStart, speaker, text }
  index: 0,
  furthest: 0,        // 지금까지 나온 줄 가운데 가장 뒤 줄의 번호. 여기까지는 다시 띄울 때 한 번에 나온다
  leftAt: null,       // 안내로 떠날 때의 줄 번호. 처음부터 볼 때 비운다

  // params.back이 true면 떠났던 줄(없으면 마지막 줄)에서 시작한다(안내 첫 쪽의 [이전]).
  enter(params = {}) {
    this.lines = [];
    STORY.forEach(s => {
      s.lines.filter(l => !this.isSkipped(l.text))
        .forEach((l, i) => this.lines.push({ scene: s.scene, art: this.artOf(s.scene), sceneStart: i === 0, speaker: l.speaker, text: l.text }));
    });
    const last = this.lines.length - 1;
    if (!params.back) this.leftAt = null;
    this.index = params.back ? Math.min(this.leftAt === null ? last : this.leftAt, last) : 0;
    this.furthest = this.index;
    Typer.reset();
    if (params.back) Typer.showWhole(this.current());
  },

  // 장면 이름의 번호(S#2)로 장면 그림(story_s2)을 고른다. STORY의 순서와 그림 번호가 다르기 때문이다.
  artOf(scene) {
    return 'story_s' + /S#(\d+)/.exec(scene)[1];
  },

  update() {},


  current() {
    return this.lines[this.index];
  },

  isSkipped(text) {
    return this.SKIP_LINES.some(s => text.startsWith(s));
  },

  hasPrev() {
    return this.index > 0;
  },

  // i번째 줄로 옮긴다. 이미 본 줄이면 한 번에 다 보여 준다.
  moveTo(i) {
    this.index = i;
    if (i <= this.furthest) Typer.showWhole(this.current());
    this.furthest = Math.max(this.furthest, i);
  },

  draw(m) {
    const line = this.current();
    Art.full(line.art);
    UI.drawDialogue(line, { more: true });
    const free = Game.inputFree();
    if (this.hasPrev()) UI.drawButton(this.PREV_BUTTON, { hover: free && UI.inRect(m, this.PREV_BUTTON), textSize: 19 });
    UI.drawButton(this.SKIP_BUTTON, { hover: free && UI.inRect(m, this.SKIP_BUTTON), textSize: 17 });
  },

  isClickable() {
    return true;
  },

  key(k) {
    if (k === 'left') {
      if (this.hasPrev()) this.prev();
      return true;
    }
    if (!isNextKey(k)) return false;
    this.advance();
    return true;
  },

  click(p) {
    if (UI.inRect(p, this.SKIP_BUTTON)) {
      this.askSkip();
      return;
    }
    if (this.hasPrev() && UI.inRect(p, this.PREV_BUTTON)) {
      this.prev();
      return;
    }
    this.advance();
  },

  prev() {
    Sound.play('s15');
    this.moveTo(this.index - 1);
  },

  askSkip() {
    Sound.play('s15');
    const at = this.index;
    Game.openOverlay('confirm', {
      text: '오프닝을 건너뛰고 게임 방법 안내로 갈까요?',
      yes: '오프닝 건너뛰기',
      no: '오프닝 계속 보기',
      onYes: () => {
        Playtest.note('skip', 'opening', at);
        Game.closeOverlay();
        this.toGuide();
      }
    });
  },

  toGuide() {
    this.leftAt = this.index;
    Game.goTo('guide');
  },

  // 대사 창을 누른 것. 줄이 나오는 중이면 다 보여 주고, 다 나왔으면 다음 줄로, 마지막 줄 다음에는 안내로 간다.
  advance() {
    if (Typer.skip()) return;
    if (this.index + 1 >= this.lines.length) {
      this.toGuide();
      return;
    }
    this.moveTo(this.index + 1);
  }
};
