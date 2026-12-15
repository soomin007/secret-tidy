// 진입점이다. p5의 setup과 draw를 두고 장면 전환, 겹친 창, 화면 확대와 축소, 입력 분배, 넘기기 키, 디버그 키를 맡는다.
// 디버그 키와 개발자 도구(src/dev.js, 주소에 ?dev)는 아래 DEBUG_ACTIONS의 같은 함수를 부른다.
// 모든 장면은 1280×720 논리 좌표로 그리고, 여기서 창 크기에 맞춰 비율을 유지한 채 늘이거나 줄인다.
// 남는 부분은 어두운 여백으로 두고, 마우스 좌표도 논리 좌표로 바꿔서 넘긴다.
// 그림(art/)을 다 불러올 때까지는 불러오는 중 화면만 그리고 입력을 받지 않는다.

const SCENES = {
  title: SceneTitle,
  opening: SceneOpening,
  guide: SceneGuide,
  room: SceneRoom,
  zone: SceneZone,
  ending: SceneEnding,
  result: SceneResult
};

// 장면 위에 겹쳐 뜨는 창. 떠 있는 동안에는 입력이 모두 창으로 간다. 타이머는 통화 중(PAUSE_DURING_CALL)과 수첩을 보는 동안(PAUSE_IN_NOTEBOOK)에만 멈춘다.
const OVERLAYS = {
  flashback: OverlayFlashback,
  photoView: OverlayPhotoView,
  call: OverlayCall,
  confirm: OverlayConfirm,
  hiddenList: OverlayHiddenList,
  notebook: OverlayNotebook
};

const DEBUG_STEP_SEC = 30;   // 디버그 키 [ 와 ] 가 빼고 더하는 시간(초)

// 논리 좌표를 화면에 맞추는 배율(s)과 가운데 정렬용 여백(ox, oy). 창 크기가 바뀌면 다시 계산한다.
const View = { s: 1, ox: 0, oy: 0 };

const Game = {
  sceneName: '',
  scene: null,
  overlayName: null,
  overlay: null,
  debugView: false,   // 디버그 키 D로 켜고 끈다

  // 장면 전환은 연출 없이 바로 바뀐다.
  goTo(name, params = {}) {
    this.sceneName = name;
    this.scene = SCENES[name];
    this.scene.enter(params);
  },

  openOverlay(name, params = {}) {
    this.overlayName = name;
    this.overlay = OVERLAYS[name];
    this.overlay.enter(params);
  },

  closeOverlay() {
    const o = this.overlay;
    this.overlay = null;
    this.overlayName = null;
    if (o && o.exit) o.exit();
  },

  // 지금 입력을 받는 쪽. 겹친 창이 떠 있으면 그 창이다.
  handler() {
    return this.overlay || this.scene;
  },

  // 마우스를 올린 것을 강조해도 되는지. 겹친 창이 떠 있거나 무언가를 드래그하는 동안에는 장면의 버튼이 반응하지 않는다.
  inputFree() {
    return !this.overlay && !Kiosk.prompt && !Pointer.isDragging();
  },

  // 게임 방법 안내를 닫을 때 부른다. 타이머가 시작되고 방 전체로 간다.
  startPlay() {
    GameTimer.start();
    this.goTo('room');
  },

  // 엔딩 판정. early는 [준비 완료]나 디버그 키 E로 일찍 끝냈는지다.
  // 드래그 중이던 것은 제자리로 돌리고, 떠 있던 창은 닫는다. 남은 초는 이 순간의 값으로 고정한다.
  finish(early) {
    if (!GameTimer.running) return;
    Pointer.cancel();
    this.closeOverlay();
    GameTimer.stop();
    GameTimer.paused = false;
    GameState.finish(early, GameTimer.wholeSeconds());
    this.goTo('ending', this.judge());
  },

  // 구역마다 아직 할 일이 남은 수(디버그 표시). 숨기지 않은 ex와 끝내지 않은 청소 물건이다.
  remainingInZone(zoneId) {
    const ex = ITEMS.filter(it => it.zone === zoneId && it.category === 'ex' && !GameState.isHidden(it.id)).length;
    const clean = CLEANING.filter(c => c.zone === zoneId && !GameState.cleaning[c.id].done).length;
    return { ex, clean };
  },

  // 지금 상태로 점수와 엔딩을 계산한다. 결과 화면과 디버그 표시의 실시간 점수가 함께 쓴다.
  score(remainingSec, early) {
    return Scoring.compute(Scoring.snapshot(GameState, remainingSec, early), CONFIG);
  },

  // 엔딩 판정. bad1이면 숨기지 못한 ex 중 번호가 가장 작은 물건 이름을 엔딩 첫 줄 앞에 보여 준다.
  judge() {
    const result = this.score(GameState.end.remainingSec, GameState.end.early);
    return { endingId: result.ending, missedName: result.ending === 'bad1' ? result.missed.name : null, result };
  },

  // 다시 하기, [처음으로] 단추, 입력 없이 시간이 지났을 때(src/kiosk.js), 디버그 키 R.
  // 타이머, 상태, 입력, 창, 대사 글자, 처음으로 창을 모두 처음 시작과 같게 되돌리고 시작 화면으로 간다.
  // 장면과 창의 나머지 값은 들어올 때(enter) 새로 정하고, 소리는 장면을 보고 매 프레임 곡을 고르므로 따로 되돌리지 않는다.
  reset() {
    GameTimer.reset(CONFIG.TIME_LIMIT_SEC);
    GameState.reset();
    Pointer.reset();
    this.closeOverlay();
    Typer.reset();
    Kiosk.clear();
    this.goTo('title');
  }
};

function updateView() {
  View.s = Math.min(width / UI.W, height / UI.H);
  View.ox = (width - UI.W * View.s) / 2;
  View.oy = (height - UI.H * View.s) / 2;
}

// 화면(캔버스) 좌표를 1280×720 논리 좌표로 바꾼다.
function toLogical(sx, sy) {
  return { x: (sx - View.ox) / View.s, y: (sy - View.oy) / View.s };
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont(GameFont.family());
  Art.load();
  GameFont.load();
  Sound.init();
  UI.tidyContent();
  updateView();
  window.addEventListener('keydown', handleDebugKey);
  window.addEventListener('keydown', handleGameKey);
  DevTools.init();
  Playtest.init();
  Kiosk.init();
  Game.reset();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateView();
}

// 한 프레임에 흐른 것으로 셀 수 있는 가장 긴 시간(초). Unity의 Time.maximumDeltaTime 기본값과 같다.
const MAX_FRAME_SEC = 1 / 3;

// 그림과 글꼴을 다 받았는지. 글꼴은 받지 못해도 기본 글꼴로 시작하므로 기다림이 끝났는지만 본다.
function assetsReady() {
  return Art.ready() && GameFont.settled();
}

// 그림을 불러오는 동안의 화면. 불러온 장 수를 막대로 보여 주고(글꼴은 한 장으로 센다), 실패한 그림이 있으면 새로고침을 권한다.
function drawLoading() {
  background(...UI.COLOR.margin);
  push();
  translate(View.ox, View.oy);
  scale(View.s);
  noStroke();
  fill(...UI.COLOR.paper);
  rect(0, 0, UI.W, UI.H);
  fill(...UI.COLOR.ink);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(24);
  if (Art.failed.length) {
    text('그림을 불러오지 못했어요.', UI.W / 2, 330);
    textStyle(NORMAL);
    textSize(20);
    text('페이지를 새로고침해 주세요.', UI.W / 2, 372);
  } else {
    text('그림 불러오는 중', UI.W / 2, 320);
    const bar = { x: 440, y: 362, w: 400, h: 12 };
    noFill();
    stroke(...UI.COLOR.line);
    strokeWeight(1.5);
    rect(bar.x, bar.y, bar.w, bar.h, 6);
    noStroke();
    fill(...UI.COLOR.line);
    const done = Art.loaded + (GameFont.settled() ? 1 : 0);
    rect(bar.x, bar.y, bar.w * done / (Art.total + 1), bar.h, 6);
  }
  pop();
  drawLetterbox();
}

function draw() {
  if (!assetsReady()) {
    drawLoading();
    return;
  }
  // deltaTime은 지난 프레임부터 실제로 흐른 밀리초다. 프레임 수로 세지 않는다.
  // 탭이 가려지면 브라우저는 그리기를 멈췄다가, 돌아온 첫 프레임의 deltaTime에 비운 시간 전체를 담는다.
  // PAUSE_WHEN_HIDDEN이면 그 프레임을 MAX_FRAME_SEC에서 자르고, 가려진 채로 그려지는 프레임은 0초로 센다.
  // 타이머, 회상, 오프닝, 대사 글자가 모두 이 값으로 흐르므로 함께 멈춘다.
  let dt = deltaTime / 1000;
  if (CONFIG.PAUSE_WHEN_HIDDEN) dt = document.hidden ? 0 : Math.min(dt, MAX_FRAME_SEC);
  // 통화 창이나 수첩이 떠 있는 동안에는 남은 시간만 멈추고, 대사 글자와 통화 시간 기록은 그대로 흐른다.
  GameTimer.update(timerHeld() ? 0 : dt);
  // 처음으로 창이 떠 있으면 회상, 대사 글자 같은 장면 시간도 멈춘다. 입력이 없던 시간은 그대로 센다.
  const gameDt = GameTimer.paused || Kiosk.prompt ? 0 : dt;
  Kiosk.update(dt);
  if (GameTimer.isOver()) Game.finish(false);
  Game.scene.update(gameDt);
  if (Game.overlay) Game.overlay.update(gameDt);
  Typer.update(gameDt);
  // 회상이 이번 프레임에 끝났으면 기다리던 전화가 바로 뜬다.
  OverlayCall.schedule();
  Sound.update(dt);

  const m = toLogical(mouseX, mouseY);

  // 창이 포커스를 잃으면 p5는 mouseReleased를 부르지 않고 누름 상태만 지운다.
  // 그때 누르던 동작이 남아 있으면 지금 자리에서 뗀 것으로 처리한다.
  if (Pointer.isDown() && !mouseIsPressed) Pointer.release(m);

  background(...UI.COLOR.margin);
  push();
  translate(View.ox, View.oy);
  scale(View.s);
  Game.scene.draw(m);
  if (Game.overlay) Game.overlay.draw(m);
  // 겹친 창이 떠 있어도 남은 시간이 흐르는 것이 보이도록 HUD를 맨 위에 그린다.
  const hud = currentHud(m);
  if (hud) {
    UI.drawHud(hud);
    if (GameTimer.gainLeft > 0) drawTimeGain();
    if (Game.debugView && hud.back) UI.drawDebugFrame(UI.BACK_BUTTON, 'back');
    if (Game.debugView && hud.notebook) UI.drawDebugFrame(UI.NOTEBOOK_BUTTON, 'notebook');
  }
  if (Game.debugView && GameTimer.running) UI.drawDebugInfo(debugLines());
  if (Game.debugView || GameTimer.paused) UI.drawDebugBadge(GameTimer.paused);
  if (Sound.available()) UI.drawSoundButton(Sound.enabled, soundButtonHover(m));
  if (Kiosk.shown()) UI.drawHomeButton(Kiosk.hover(m));
  Kiosk.draw(m);
  if (Sound.test) UI.drawSoundCaptions(Sound.captionLines());
  pop();

  drawLetterbox();
  updateCursor(m);
}

// 지금 남은 시간을 멈추는 창이 떠 있는지
function timerHeld() {
  if (Kiosk.prompt) return true;
  return (CONFIG.PAUSE_DURING_CALL && Game.overlayName === 'call') || (CONFIG.PAUSE_IN_NOTEBOOK && Game.overlayName === 'notebook');
}

// 통화에서 시간을 번 뒤 남은 시간 옆(숨긴 개수 표시 왼쪽)에 잠깐 띄우는 '+30초'. 마지막 0.4초 동안 흐려진다.
const TIME_GAIN_BOX = { x: 996, y: 80, w: 110, h: 40 };
function drawTimeGain() {
  const a = Math.min(1, GameTimer.gainLeft / 0.4);
  const r = CONFIG.SHOW_HIDDEN_COUNT ? TIME_GAIN_BOX : Object.assign({}, TIME_GAIN_BOX, { x: UI.TIMER_BOX.x });
  push();
  Art.nine('ui_badge', r, a);
  noStroke();
  fill(...UI.COLOR.ink, 255 * a);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(20);
  text('+' + GameTimer.gainSec + '초', r.x + r.w / 2, r.y + r.h / 2 + 1);
  pop();
}

// 1280×720 밖으로 삐져나온 그림(끌고 있는 물건 등)을 어두운 여백으로 덮는다.
function drawLetterbox() {
  const w = UI.W * View.s;
  const h = UI.H * View.s;
  noStroke();
  fill(...UI.COLOR.margin);
  if (View.ox > 0) {
    rect(0, 0, View.ox, height);
    rect(View.ox + w, 0, width - View.ox - w, height);
  }
  if (View.oy > 0) {
    rect(0, 0, width, View.oy);
    rect(0, View.oy + h, width, height - View.oy - h);
  }
}

let currentCursor = '';

// 누를 수 있는 곳 위에서는 손가락 모양, 무언가를 끄는 동안에는 쥔 손 모양으로 바꾼다.
// 이번 프레임에 그릴 HUD 값. 회상 중에는 아무것도 누를 수 없으므로 [방 전체로]와 [수첩]을 그리지 않고
// 장소와 남은 시간만 둔다. 눌리지 않는 단추가 눌릴 것처럼 보인다는 사용자 의견을 따랐다(2026-12-12).
function currentHud(m) {
  const hud = Game.scene.hud ? Game.scene.hud() : null;
  if (!hud) return null;
  if (Game.overlayName === 'flashback') {
    hud.back = false;
    hud.notebook = false;
  }
  hud.blocked = !Game.inputFree();
  hud.backHover = UI.inRect(m, UI.BACK_BUTTON);
  hud.notebookHover = UI.inRect(m, UI.NOTEBOOK_BUTTON);
  return hud;
}

function updateCursor(m) {
  let next = 'default';
  const h = Game.handler();
  if (Pointer.isDragging()) next = h.isHolding && h.isHolding() ? 'grabbing' : 'default';
  else if (Kiosk.prompt) next = Kiosk.isClickable(m) ? 'pointer' : 'default';
  else if (Kiosk.hover(m) || soundButtonHover(m) || (h.isClickable && h.isClickable(m))) next = 'pointer';
  if (next !== currentCursor) {
    cursor(next);
    currentCursor = next;
  }
}

// p5 2.x에서 mouseButton은 객체다. 왼쪽 버튼으로 누른 것만 받는다.
function mousePressed() {
  if (!assetsReady() || !mouseButton.left || Pointer.isDown()) return;
  const p = toLogical(mouseX, mouseY);
  // 처음으로 창이 떠 있으면 누른 것은 그 창만 받는다. [처음으로] 단추도 소리 단추처럼 장면보다 먼저 받는다.
  if (Kiosk.prompt) {
    Kiosk.click(p);
    return;
  }
  if (Kiosk.hover(p)) {
    Kiosk.ask();
    return;
  }
  if (soundButtonHover(p)) {
    Sound.toggle();
    return;
  }
  Pointer.press(p, Game.handler());
}

// 소리 단추는 장면과 겹친 창보다 위에 그린다. 단추를 누르면 그 아래 장면에는 누른 것이 가지 않는다.
function soundButtonHover(m) {
  return Sound.available() && !Kiosk.prompt && !Pointer.isDown() && UI.inRect(m, UI.SOUND_BUTTON);
}

function mouseDragged() {
  Pointer.move(toLogical(mouseX, mouseY));
}

function mouseReleased() {
  if (Pointer.isDown()) Pointer.release(toLogical(mouseX, mouseY));
}

// 디버그 표시(D)를 켰을 때 타이머 아래에 띄우는 줄. 실시간 점수는 지금 시간이 다 됐을 때의 점수다.
function debugLines() {
  const label = id => ENDINGS.find(e => e.id === id).label;
  const timeout = Game.score(0, false);
  const early = Game.score(GameTimer.wholeSeconds(), true);
  const left = ['closet', 'desk', 'bed', 'floor'].map(z => {
    const r = Game.remainingInZone(z);
    return ZONE_NAMES[z] + ' ' + (r.ex + r.clean);
  });
  return [
    '실시간 점수 ' + timeout.total + ' (청소 ' + timeout.clean.total + ', 감점 ' + timeout.penalty.total + ')',
    '지금 시간이 다 되면 ' + label(timeout.ending),
    '지금 준비 완료하면 ' + early.total + '점, ' + label(early.ending),
    '남은 일 ' + left.join(', ') + ' (숨기지 않은 ex와 청소)',
    '장면 ' + Game.sceneName + (Game.overlayName ? ' + ' + Game.overlayName : '') + ', 흐른 시간 ' + GameTimer.elapsed.toFixed(1) + '초'
  ];
}

// 디버그 동작. 디버그 키(handleDebugKey)와 개발자 도구(src/dev.js)의 단추가 이 표의 함수를 함께 부른다.
// code는 자판 위치, key는 화면에 적는 글자다. when이 있으면 그것이 참일 때만 동작한다.
const debugPlaying = () => GameTimer.running;
const DEBUG_ACTIONS = {
  view: { code: 'KeyD', key: 'D', run: () => { Game.debugView = !Game.debugView; } },
  pause: { code: 'KeyP', key: 'P', when: debugPlaying, run: () => GameTimer.togglePause() },
  minus: { code: 'BracketLeft', key: '[', when: debugPlaying, run: () => GameTimer.addSeconds(-DEBUG_STEP_SEC) },
  plus: { code: 'BracketRight', key: ']', when: debugPlaying, run: () => GameTimer.addSeconds(DEBUG_STEP_SEC) },
  start: { code: 'KeyN', key: 'N', when: () => ['title', 'opening', 'guide'].includes(Game.sceneName), run: () => Game.startPlay() },
  hideEx: { code: 'KeyH', key: 'H', when: debugPlaying, run: () => GameState.debugHideAllEx() },
  clean: { code: 'KeyC', key: 'C', when: debugPlaying, run: () => GameState.debugCleanAll(CONFIG) },
  photos: { code: 'KeyV', key: 'V', when: debugPlaying, run: () => GameState.debugSeeCurrentPhotos() },
  finish: { code: 'KeyE', key: 'E', when: debugPlaying, run: () => Game.finish(true) },
  reset: { code: 'KeyR', key: 'R', run: () => Game.reset() }
};

// 디버그 동작 하나를 한다. 지금 할 수 없는 동작이면 아무것도 하지 않고 false를 돌려준다.
function runDebug(name) {
  const a = DEBUG_ACTIONS[name];
  if (a.when && !a.when()) return false;
  a.run();
  return true;
}

// 디버그 키. ?dev로 열면 늘 켜지고, ?dev가 없으면 DEBUG_KEYS가 true이고 ?playtest가 아닐 때만 켜진다(관람객과 참가자가 실수로 눌러 판이 바뀌지 않게).
// 한글 입력 상태에서는 D가 'ㅇ'으로 들어오므로, 글자(key) 대신 자판 위치(code)로 구분한다.
function handleDebugKey(e) {
  if (!(DevTools.on || (CONFIG.DEBUG_KEYS && !Playtest.on)) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const name = Object.keys(DEBUG_ACTIONS).find(n => DEBUG_ACTIONS[n].code === e.code);
  if (name) runDebug(name);
}

// 넘기기 키. 한글 입력 상태에서도 같도록 자판 위치(code)로 구분한다(known-issues 3).
// 받는 쪽(겹친 창이나 장면)의 key(k)가 키를 쓰면 true를 돌려주고, 그때만 페이지의 기본 동작(스크롤)을 막는다.
// k는 'space', 'enter', 'right', 'left', 'up', 'down', 'escape', 또는 숫자 1~4다.
// 개발자 도구 패널 안에서 누른 키는 패널의 것이라 게임에 보내지 않는다. 디버그 키(handleDebugKey)와 겹치는 자판은 없다.
const GAME_KEYS = {
  Space: 'space', Enter: 'enter', NumpadEnter: 'enter', ArrowRight: 'right', ArrowLeft: 'left',
  ArrowUp: 'up', ArrowDown: 'down', Escape: 'escape',
  Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4
};

// 다음으로 넘기는 키인지. Space, Enter, →가 모두 대사 창을 누른 것과 같다.
function isNextKey(k) {
  return k === 'space' || k === 'enter' || k === 'right';
}

function handleGameKey(e) {
  if (!assetsReady() || e.ctrlKey || e.metaKey || e.altKey || Pointer.isDown()) return;
  if (DevTools.root && DevTools.root.contains(e.target)) return;
  const k = GAME_KEYS[e.code];
  // 처음으로 창이 떠 있으면 넘기기 키는 그 창만 받는다. 알림은 어느 키로든 닫힌다(Kiosk.init이 입력으로 센다).
  if (Kiosk.prompt && k !== undefined) {
    if (!e.repeat) Kiosk.key(k);
    e.preventDefault();
    return;
  }
  const h = Game.handler();
  if (k === undefined || !h || !h.key) return;
  // 누르고 있어 되풀이되는 키는 넘기지 않는다. 길게 눌러 대사와 안내가 한꺼번에 지나가지 않게 한다.
  if (e.repeat) {
    e.preventDefault();
    return;
  }
  if (h.key(k)) e.preventDefault();
}
