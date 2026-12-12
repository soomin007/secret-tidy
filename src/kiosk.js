// 과제전에 설치해 둘 때를 위한 처음으로 단추와 자동 되돌리기다(정보문화기술입문 14주차 공지).
// 시작 화면이 아닌 모든 화면의 오른쪽 위, 소리 단추 왼쪽에 [처음으로] 아이콘을 둔다. 누르면 묻는 창이 뜨고,
// [처음으로 가기]를 고르면 Game.reset()으로 타이머, 상태, 입력, 창을 모두 처음 시작과 같게 되돌린다.
// 아무 입력이 없이 IDLE_RESET_SEC가 지나면 혼자 처음 화면으로 돌아간다. 그 전 IDLE_WARN_SEC 동안은 남은 초를 세는 알림을 띄우고,
// 그사이 누가 화면을 누르거나 마우스를 움직이거나 키를 누르면 알림을 닫고 하던 곳에서 이어 간다.
// 묻는 창과 알림은 OVERLAYS가 아니라 맨 위의 따로 된 층이라, 통화나 수첩이 떠 있어도 그 창을 닫지 않고 위에 뜬다.
// 창이 떠 있는 동안에는 남은 시간과 장면 시간이 멈추고(sketch.js의 timerHeld, gameDt), 입력은 모두 이 창으로 온다.

const Kiosk = {
  PANEL: { x: 370, y: 236, w: 540, h: 248 },
  YES_BUTTON: { x: 420, y: 386, w: 230, h: 64, label: '처음으로 가기' },
  NO_BUTTON: { x: 670, y: 386, w: 190, h: 64, label: '계속하기' },
  TIP: '처음으로 가기',

  prompt: null,   // null, 'ask'(단추를 눌러 묻는 창), 'idle'(오래 입력이 없어 띄운 알림)
  idleSec: 0,     // 마지막 입력 뒤 흐른 시간(초). 탭이 가려진 동안은 세지 않는다(sketch.js의 dt)

  init() {
    const touched = () => {
      this.idleSec = 0;
    };
    // 캡처 단계에서 받아, 개발자 도구 패널처럼 전파를 막는 곳을 눌러도 입력으로 센다.
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, touched, true);
  },

  // Game.reset()이 부른다.
  clear() {
    this.prompt = null;
    this.idleSec = 0;
  },

  // [처음으로] 단추를 보일지. 시작 화면은 이미 처음이라 두지 않는다.
  shown() {
    return Game.sceneName !== 'title';
  },

  hover(m) {
    return this.shown() && !this.prompt && !Pointer.isDown() && UI.inRect(m, UI.HOME_BUTTON);
  },

  update(dt) {
    if (!this.shown() || !CONFIG.IDLE_RESET_SEC) {
      this.idleSec = 0;
      if (this.prompt === 'idle') this.prompt = null;
      return;
    }
    this.idleSec += dt;
    const warnAt = CONFIG.IDLE_RESET_SEC - CONFIG.IDLE_WARN_SEC;
    if (this.idleSec >= CONFIG.IDLE_RESET_SEC) Game.reset();
    else if (this.idleSec >= warnAt) {
      if (!this.prompt) this.prompt = 'idle';
    } else if (this.prompt === 'idle') this.prompt = null;
  },

  // 알림에 적을 남은 초. 0초가 되는 순간 처음 화면으로 가므로 1초까지만 보인다.
  secondsLeft() {
    return Math.max(1, Math.ceil(CONFIG.IDLE_RESET_SEC - this.idleSec));
  },

  ask() {
    Sound.play('s15');
    this.prompt = 'ask';
  },

  draw(m) {
    if (!this.prompt) return;
    noStroke();
    fill(...UI.COLOR.dark, 140);
    rect(0, 0, UI.W, UI.H);
    const p = this.PANEL;
    UI.drawPanel(p);
    noStroke();
    fill(...UI.COLOR.ink);
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    const cx = p.x + p.w / 2;
    if (this.prompt === 'ask') {
      textSize(28);
      text('처음 화면으로 돌아갈까요?', cx, 296);
      textStyle(NORMAL);
      textSize(20);
      text('지금 하던 판은 이어서 할 수 없어요', cx, 340);
      UI.drawButton(this.YES_BUTTON, { hover: UI.inRect(m, this.YES_BUTTON) });
      UI.drawButton(this.NO_BUTTON, { hover: UI.inRect(m, this.NO_BUTTON), variant: 'light' });
    } else {
      textSize(28);
      text(this.secondsLeft() + '초 뒤 처음 화면으로 돌아가요', cx, 320);
      textStyle(NORMAL);
      textSize(20);
      text('화면을 누르면 이어서 할 수 있어요', cx, 384);
    }
  },

  isClickable(m) {
    if (this.prompt === 'idle') return true;
    return this.prompt === 'ask' && (UI.inRect(m, this.YES_BUTTON) || UI.inRect(m, this.NO_BUTTON));
  },

  // 창이 떠 있으면 누른 것을 모두 여기서 받고, 아래 게임에는 보내지 않는다.
  // 알림은 어디를 눌러도 닫히고, 묻는 창은 창 밖을 누르면 [계속하기]와 같다.
  click(p) {
    if (this.prompt === 'ask' && UI.inRect(p, this.YES_BUTTON)) this.yes();
    else this.dismiss();
  },

  // Enter는 [처음으로 가기], Esc는 [계속하기]와 같다. 묻는 창에서 다른 키는 버리고, 알림은 어느 키로든 닫힌다.
  key(k) {
    if (this.prompt !== 'ask') this.dismiss();
    else if (k === 'enter') this.yes();
    else if (k === 'escape') this.dismiss();
  },

  yes() {
    Sound.play('s15');
    Game.reset();
  },

  dismiss() {
    if (this.prompt === 'ask') Sound.play('s15');
    this.prompt = null;
    this.idleSec = 0;
  }
};
