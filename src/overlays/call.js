// 현 남자친구(도윤)의 전화다. 남은 시간이 CALLS의 at이 되면 뜬다.
// intro(지문)와 lines(대사)를 클릭으로 넘기면 도윤이 자기가 준 물건을 묻고, 서아가 대답할 보기(choices)를 단추로 보여 준다.
// 보기는 도윤이 준 물건(correct) 하나와 닮은 물건들이고, 순서는 전화가 올 때마다 섞는다. 단추와 키는 섞은 순서(options)를 따른다.
// 하나를 고르면 서아의 말(text)과 도윤의 대답(response)을 차례로 보여 준 뒤 [통화 종료]로 닫는다.
// 대사는 한 글자씩 나오고(src/typer.js), 나오는 중에 누르면 그 줄이 다 나온다. [통화 종료]는 마지막 대답이 다 나온 뒤에 보인다.
// 통화 중에는 방 조작을 막고, PAUSE_DURING_CALL이면 남은 시간이 멈춘다(sketch.js). 통화 시간 기록은 그대로 센다.
// 정답 보기(addSec)는 고르면 통화를 닫을 때 남은 시간에 더하고, HUD가 늘어난 시간을 잠깐 보여 준다. 오답은 시간을 주지 않고,
// 도윤이 자기가 준 것이 아니라고 짚는 대답이 힌트가 된다. 단추에는 번 시간도 정답 여부도 적지 않는다.
// 도윤이 어딘가 들렀다 온다는 대사로 플레이어가 미루어 알게 한다(2026-12-12 사용자 결정).
// 키: Space, Enter, →는 대사 창을 누른 것과 같고 마지막 대답 뒤에는 [통화 종료]와 같다.
// 선택지는 ↑ ↓로 고를 것을 옮기고 Space나 Enter로 고르며, 숫자 키로 화면 순서의 보기를 바로 고른다. 고를 것은 마우스를 올린 것과 같은 틀로 그린다.

const OverlayCall = {
  CHOICE_TOP: 150,
  CHOICE_BOX: { x: 140, w: 1000, h: 76, gap: 12 },   // 선택지 4개까지 대사 창 위(490까지)에 들어가는 크기
  END_BUTTON: { x: 1010, y: 448, w: 210, h: 56, label: '통화 종료' },

  call: null,
  phase: 'talk',   // 'talk' 지문과 대사, 'choose' 선택지, 'reply' 고른 말과 대답
  lines: [],
  options: [],     // 화면에 보이는 순서로 섞은 보기
  index: 0,
  choice: null,
  focus: null,     // 키보드로 고를 선택지 번호. 마우스를 움직이면 마우스 아래 선택지로 바뀐다
  lastMouse: null,

  // sketch.js가 매 프레임 부른다. 전화 시간이 된 전화가 있으면 창을 띄운다.
  // 회상 중이거나 다른 통화 중이면 그것이 끝날 때까지 기다린다. 확인 창, 숨긴 물건 목록, 사진 다시 보기는 닫고 띄운다.
  // 드래그 중이던 것은 제자리로 돌리고 메모 카드도 닫는다.
  schedule() {
    if (!GameTimer.running) return;
    const due = GameState.dueCalls(GameTimer.remaining);
    if (!due.length || Game.overlayName === 'flashback' || Game.overlayName === 'call') return;
    Pointer.cancel();
    Game.closeOverlay();
    if (Game.sceneName === 'zone') SceneZone.closeMemo();
    Game.openOverlay('call', { callId: due[0].id });
  },

  enter(params) {
    this.call = CALLS.find(c => c.id === params.callId);
    if (!GameState.calls[this.call.id]) GameState.calls[this.call.id] = { started: false, choice: null, correct: null };
    GameState.calls[this.call.id].started = true;
    this.lines = this.call.intro.map(t => ({ speaker: '', text: t })).concat(this.call.lines);
    this.options = this.shuffled(this.call.choices);
    this.phase = 'talk';
    this.index = 0;
    this.choice = null;
    this.focus = null;
    this.lastMouse = null;
    Typer.reset();
  },

  update(dt) {
    GameState.stats.callSec += dt;
  },

  // 보기 순서를 섞는다. 플레이테스트에서 첫째 선택지를 고른 판이 절반에 가까웠다(2026-12-11 기록).
  shuffled(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  },

  choiceButtons() {
    const b = this.CHOICE_BOX;
    return this.options.map((c, i) => ({ key: c.item, label: c.text, x: b.x, y: this.CHOICE_TOP + i * (b.h + b.gap), w: b.w, h: b.h }));
  },

  currentLine() {
    if (this.phase === 'reply') {
      return this.index === 0 ? { speaker: '서아', text: this.choice.text } : { speaker: '도윤', text: this.choice.response };
    }
    return this.lines[Math.min(this.index, this.lines.length - 1)];
  },

  isLastLine() {
    return this.phase === 'reply' && this.index === 1;
  },

  draw(m) {
    noStroke();
    fill(...UI.COLOR.dark, 215);
    rect(0, 0, UI.W, UI.H);

    fill(...UI.COLOR.subOnDark);
    textAlign(CENTER, TOP);
    textStyle(NORMAL);
    textSize(16);
    text('통화 중', UI.W / 2, 86);
    fill(...UI.COLOR.onDark);
    textStyle(BOLD);
    textSize(24);
    text(this.call.title, UI.W / 2, 108);

    if (this.phase === 'choose') {
      const buttons = this.choiceButtons();
      if (!this.lastMouse || m.x !== this.lastMouse.x || m.y !== this.lastMouse.y) {
        const i = buttons.findIndex(b => UI.inRect(m, b));
        this.focus = i >= 0 ? i : null;
        this.lastMouse = { x: m.x, y: m.y };
      }
      buttons.forEach((b, i) => {
        UI.drawButton(b, { hover: i === this.focus, variant: 'light', textSize: 19, maxLines: 2, bold: false, align: 'left', font: 'body' });
      });
    }
    UI.drawDialogue(this.currentLine(), { more: this.phase !== 'choose' && !this.isLastLine() });
    if (this.isLastLine() && !Typer.busy()) UI.drawButton(this.END_BUTTON, { hover: UI.inRect(m, this.END_BUTTON), textSize: 20 });
  },

  isClickable(m) {
    if (this.phase !== 'choose' && Typer.busy()) return true;
    if (this.phase === 'choose') return this.choiceButtons().some(b => UI.inRect(m, b));
    if (this.isLastLine()) return UI.inRect(m, this.END_BUTTON);
    return true;
  },

  key(k) {
    if (this.phase === 'choose') {
      const n = this.options.length;
      if (k === 'up') this.focus = this.focus === null ? n - 1 : (this.focus + n - 1) % n;
      else if (k === 'down') this.focus = this.focus === null ? 0 : (this.focus + 1) % n;
      else if (typeof k === 'number') {
        if (k <= n) this.pick(k - 1);
      } else if (k === 'space' || k === 'enter') {
        if (this.focus !== null) this.pick(this.focus);
      } else return false;
      return true;
    }
    if (!isNextKey(k)) return false;
    this.advance(true);
    return true;
  },

  click(p) {
    if (this.phase === 'choose') {
      const i = this.choiceButtons().findIndex(x => UI.inRect(p, x));
      if (i >= 0) this.pick(i);
      return;
    }
    this.advance(UI.inRect(p, this.END_BUTTON));
  },

  // 대사 창을 누른 것. 마지막 대답이 다 나온 뒤에는 hangUp이 true일 때만(단추 자리를 눌렀거나 키) 통화를 닫는다.
  advance(hangUp) {
    if (Typer.skip()) return;
    if (this.phase === 'talk') {
      this.index += 1;
      if (this.index >= this.lines.length) {
        this.phase = 'choose';
        this.focus = null;
        this.lastMouse = null;
      }
      return;
    }
    if (this.index === 0) {
      this.index = 1;
      return;
    }
    if (hangUp) this.hangUp();
  },

  pick(i) {
    Sound.play('s15');
    this.choice = this.options[i];
    GameState.calls[this.call.id].choice = this.choice.item;
    GameState.calls[this.call.id].correct = !!this.choice.correct;
    this.phase = 'reply';
    this.index = 0;
  },

  hangUp() {
    Sound.play('s17');
    const gain = this.choice && this.choice.addSec;
    Game.closeOverlay();
    if (gain) GameTimer.gain(gain);
  }
};
