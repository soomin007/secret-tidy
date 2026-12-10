// 주소에 ?dev가 있을 때만 켜는 개발자 도구 패널이다. 엔딩 바로 보기, 플레이 중 조작, 지금 상태, 소리 듣기 네 묶음을 둔다.
// ?dev가 없으면 아무것도 만들지 않으므로 게임 동작도 바뀌지 않는다. ?dev&sound=test처럼 소리 시험 모드와 함께 쓸 수 있다.
// 패널은 캔버스 위에 띄운 DOM이다. p5 2.x는 마우스와 포인터 이벤트를 window의 버블 단계에서 받으므로(known-issues 4),
// 패널 뿌리에서 전파를 막으면 게임은 패널을 누른 것을 모른다. 소리를 깨우는 Sound.unlock은 window의 캡처 단계에서 받으므로
// 패널을 눌러도 그대로 오디오가 켜진다. 플레이 중 조작 단추는 디버그 키와 같은 함수(sketch.js의 DEBUG_ACTIONS)를 부른다.

const DevTools = {
  REFRESH_MS: 300,

  // 엔딩마다 먼저 고르는 상태. miss는 숨기지 않고 남길 ex 수(번호가 작은 것부터), current는 숨길 현 남친 물건 수(번호가 작은 것부터),
  // clean은 청소를 모두 끝낼지(all) 일부만 할지(part), photos는 현 남친 사진을 모두 봤는지, early는 [준비 완료]로 일찍 끝냈는지다.
  ENDING_PLANS: {
    true: { miss: 0, current: 0, clean: 'all', photos: false, early: true },
    special: { miss: 0, current: 0, clean: 'all', photos: true, early: true },
    normal: { miss: 0, current: 0, clean: 'part', photos: false, early: true },
    bad1: { miss: 1, current: 0, clean: 'all', photos: false, early: true },
    bad2: { miss: 0, current: 1, clean: 'all', photos: false, early: true }
  },
  // 청소를 일부만 할 때 끝내는 순서. 이불과 얼룩은 모두 끝내야 점수가 나므로 먼저 끝낸다.
  CLEAN_ORDER: ['blanket', 'stain', 'trash', 'laundry'],
  SOUND_GROUPS: [['bgm', '배경음악'], ['sfx', '효과음'], ['amb', '배경 소리']],
  STOP_KEYS: ['Space', 'Enter', 'NumpadEnter'],

  on: false,
  open: false,
  root: null,
  panel: null,
  toggleButton: null,
  statusEl: null,
  soundStateEl: null,
  soundOnButton: null,
  playtestEl: null,
  playtestFile: '', // 마지막으로 내려받은 플레이테스트 기록 파일 이름
  buttons: [],      // { el, labelEl, label, enabled }. refresh가 이름과 누를 수 있는지를 고친다
  last: null,       // 마지막으로 엔딩 단추로 만든 상태 { id, plan, result }

  init() {
    this.on = new URLSearchParams(location.search).has('dev');
    if (!this.on) return;
    this.build();
    setInterval(() => this.refresh(), this.REFRESH_MS);
  },

  // ---------- 화면 ----------

  make(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  },

  // 단추를 만든다. label과 enabled는 함수로 주면 refresh가 다시 계산한다. key는 같은 일을 하는 디버그 키 글자다.
  button(parent, label, onClick, opts = {}) {
    const el = this.make('button');
    el.type = 'button';
    const labelEl = this.make('span', '', typeof label === 'function' ? label() : label);
    el.append(labelEl);
    if (opts.key) el.append(this.make('kbd', '', opts.key));
    if (opts.title) el.title = opts.title;
    for (const [k, v] of Object.entries(opts.data || {})) el.dataset[k] = v;
    el.addEventListener('click', () => {
      onClick();
      this.refresh(true);
    });
    parent.append(el);
    this.buttons.push({ el, labelEl, label, enabled: opts.enabled });
    return el;
  },

  section(title) {
    const s = this.make('section');
    s.append(this.make('h2', '', title));
    this.panel.append(s);
    return s;
  },

  build() {
    const root = this.make('div', 'dev');
    root.id = 'dev';
    this.root = root;
    this.panel = this.make('div', 'dev-panel');
    this.panel.id = 'dev-panel';
    this.panel.hidden = true;
    this.toggleButton = this.button(root, () => this.open ? '개발자 도구 닫기' : '개발자 도구 열기', () => this.setOpen(!this.open),
      { data: { dev: 'toggle' } });
    this.toggleButton.classList.add('dev-toggle');
    this.toggleButton.setAttribute('aria-controls', 'dev-panel');
    this.toggleButton.setAttribute('aria-expanded', 'false');
    root.prepend(this.panel);

    const endings = this.make('div', 'dev-row');
    this.section('엔딩 바로 보기').append(endings);
    for (const e of ENDINGS) this.button(endings, e.id + ' 보기', () => this.showEnding(e.id), { title: e.label, data: { ending: e.id } });

    const play = this.make('div', 'dev-row');
    this.section('플레이 중 조작').append(play);
    const can = name => () => !DEBUG_ACTIONS[name].when || DEBUG_ACTIONS[name].when();
    const action = (name, label) => this.button(play, label, () => runDebug(name), { key: DEBUG_ACTIONS[name].key, enabled: can(name), data: { action: name } });
    action('start', '바로 플레이');
    action('hideEx', 'ex 모두 숨기기');
    action('clean', '청소 모두 끝내기');
    action('photos', '현 남친 사진 보기');
    action('minus', DEBUG_STEP_SEC + '초 빼기');
    action('plus', DEBUG_STEP_SEC + '초 더하기');
    action('pause', () => GameTimer.paused ? '타이머 흐르게' : '타이머 멈추기');
    action('finish', '준비 완료로 끝내기');
    CALLS.forEach((c, i) => this.button(play, '전화 ' + (i + 1) + ' 직전으로', () => this.jumpToCall(c), {
      title: c.title + ', 남은 시간 ' + GameTimer.format(c.at) + '에 옴',
      enabled: () => GameTimer.running && !GameState.calls[c.id],
      data: { call: c.id }
    }));
    action('view', () => Game.debugView ? '디버그 표시 끄기' : '디버그 표시 켜기');
    action('reset', '처음부터 하기');

    this.statusEl = this.make('pre', 'dev-status');
    this.section('지금 상태').append(this.statusEl);

    // 이 기기에 남은 플레이테스트 기록(src/playtest.js, 주소에 ?playtest). 결과 화면까지 간 판과 중간에 그만둔 판을 모두 담는다.
    const pt = this.section('플레이테스트 기록');
    this.playtestEl = this.make('p', 'dev-note');
    this.playtestEl.dataset.note = 'playtest';
    const ptRow = this.make('div', 'dev-row');
    pt.append(this.playtestEl, ptRow, this.make('p', 'dev-note', '누르면 JSON 파일 하나를 내려받아요.'));
    this.button(ptRow, '기록 파일 내려받기', () => {
      this.playtestFile = Playtest.download();
    }, { enabled: () => Playtest.summary().runs > 0, data: { playtest: 'download' } });

    const sound = this.section('소리 듣기');
    const bar = this.make('div', 'dev-row');
    this.soundStateEl = this.make('span', 'dev-note');
    this.soundStateEl.dataset.note = 'sound';
    bar.append(this.soundStateEl);
    this.soundOnButton = this.button(bar, '소리 켜기', () => {
      if (!Sound.enabled) Sound.toggle();
    }, { data: { sound: 'on' } });
    this.button(bar, '모두 멈추기', () => Sound.stopAllPreviews(), { data: { sound: 'stop' } });
    // 장면이 트는 곡과 같은 번호를 시험으로 틀면 멈춰도 장면이 계속 트므로, 장면 소리를 따로 끄는 단추를 둔다.
    this.button(bar, () => Sound.preview.sceneOff ? '장면 소리 켜기' : '장면 소리 끄기', () => {
      Sound.preview.sceneOff = !Sound.preview.sceneOff;
    }, { data: { sound: 'scene' } });
    sound.append(bar);
    for (const [kind, title] of this.SOUND_GROUPS) {
      sound.append(this.make('h3', '', title));
      for (const s of SOUNDS.filter(x => x.kind === kind)) sound.append(this.soundRow(s));
    }

    this.guardInput(root);
    document.body.append(root);
  },

  // 소리 한 줄: [듣기] 단추, 번호와 이름, 쓰는 자리와 길이
  soundRow(s) {
    const row = this.make('div', 'dev-sound');
    const repeat = s.kind !== 'sfx' || s.loop;
    this.button(row, repeat ? () => Sound.isPreviewing(s.id) ? '멈추기' : '듣기' : '듣기', () => Sound.previewToggle(s.id),
      { data: { sound: s.id } });
    row.append(this.make('span', 'dev-sound-name', s.id + ' ' + s.name));
    const info = this.soundInfo(s);
    const small = this.make('small', '', info.where.length ? info.where.join(', ') + ', ' : '');
    // 길이는 "앞 / 2.2초만"처럼 꺾이지 않게 한 묶음으로 둔다.
    small.append(this.make('span', 'dev-nw', info.length));
    row.append(small);
    return row;
  },

  // 쓰는 자리(data/sounds.js의 표에 적힌 것)와 길이
  soundInfo(s) {
    const parts = [];
    const keysOf = (table, id) => Object.keys(table).filter(k => table[k] === id);
    const memo = keysOf(MEMO_SOUNDS, s.id).map(k => UI.plain(ITEMS.find(it => it.id === k).name));
    if (memo.length) parts.push('메모 ' + memo.join(', '));
    const zones = keysOf(ZONE_SOUNDS, s.id).map(z => ZONE_NAMES[z]);
    if (zones.length) parts.push('구역 ' + zones.join(', '));
    for (const a of AMBIENCE.filter(x => x.sound === s.id)) parts.push(a.story ? '오프닝 ' + a.story : '장면 ' + a.scenes.join(', '));
    const lines = [...new Set(SOUND_LINES.filter(e => e.sound === s.id).map(e => e.where === 'story' ? '오프닝' : e.where))];
    if (lines.length) parts.push('대사 ' + lines.join(', '));
    if (s.loop) parts.push('반복');
    if (s.fallback) parts.push('파일 없으면 ' + s.fallback);
    const f = SOUND_FILES[s.id];
    const length = f ? this.formatSec(f.sec) + (s.maxSec ? ', 앞 ' + s.maxSec + '초만' : '') : '파일 없음';
    return { where: parts, length };
  },

  formatSec(sec) {
    if (sec < 60) return sec.toFixed(1) + '초';
    const s = Math.round(sec);
    return Math.floor(s / 60) + '분 ' + (s % 60) + '초';
  },

  setOpen(open) {
    this.open = open;
    this.panel.hidden = !open;
    this.toggleButton.setAttribute('aria-expanded', String(open));
    this.refresh(true);
  },

  // 패널을 누른 입력이 게임으로 새지 않게 한다.
  // 게임에서 누른 채로 패널 위를 지나가거나 그 위에서 떼는 것은 게임에 넘긴다. 막으면 끌던 물건이 손에 붙은 채로 남는다.
  // 패널 단추에 포커스가 있을 때의 Space와 Enter는 단추만 누르고, 디버그 키와 p5의 키 입력에는 넘기지 않는다.
  guardInput(root) {
    const stop = e => e.stopPropagation();
    for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'wheel', 'contextmenu']) root.addEventListener(type, stop);
    for (const type of ['pointermove', 'mousemove', 'pointerup', 'mouseup', 'pointercancel']) {
      root.addEventListener(type, e => {
        if (!mouseIsPressed) e.stopPropagation();
      });
    }
    for (const type of ['keydown', 'keyup']) {
      root.addEventListener(type, e => {
        if (this.STOP_KEYS.includes(e.code)) e.stopPropagation();
      });
    }
  },

  // 단추 이름, 누를 수 있는지, 지금 상태 글, 소리 상태를 고친다. 패널이 접혀 있으면 열고 닫는 단추만 고친다.
  refresh(force) {
    if (!this.open && !force) return;
    for (const b of this.buttons) {
      if (!this.open && b.el !== this.toggleButton) continue;
      if (typeof b.label === 'function') {
        const text = b.label();
        if (b.labelEl.textContent !== text) b.labelEl.textContent = text;
      }
      const off = b.enabled ? !b.enabled() : false;
      if (b.el.disabled !== off) b.el.disabled = off;
    }
    if (!this.open) return;
    const status = this.statusLines().join('\n');
    if (this.statusEl.textContent !== status) this.setStatus(status);
    const sound = this.soundState();
    if (this.soundStateEl.textContent !== sound) this.soundStateEl.textContent = sound;
    this.soundOnButton.hidden = Sound.enabled;
    const pt = this.playtestText();
    if (this.playtestEl.textContent !== pt) this.playtestEl.textContent = pt;
  },

  playtestText() {
    const s = Playtest.summary();
    if (!s.runs) return '이 기기에 남은 기록 없음';
    return '이 기기의 기록 ' + s.runs + '판, 결과까지 본 판 ' + s.done + '판' + (this.playtestFile ? '. 내려받은 파일 ' + this.playtestFile : '');
  },

  // 지금 상태 글을 쓴다. 괄호로 묶은 짧은 설명은 좁은 폭에서도 중간에서 꺾이지 않게 한 묶음(dev-nw)으로 둔다.
  setStatus(text) {
    const parts = text.split(/(\([^()\n]*\))/).filter(Boolean);
    this.statusEl.replaceChildren(...parts.map(p => p.startsWith('(') ? this.make('span', 'dev-nw', p) : document.createTextNode(p)));
  },

  statusLines() {
    const lines = [];
    if (GameTimer.running) {
      lines.push('남은 시간 ' + GameTimer.format(GameTimer.remaining) + (GameTimer.paused ? ', 멈춤' : ''));
      lines.push(...debugLines());
    } else if (GameState.end && (Game.sceneName === 'ending' || Game.sceneName === 'result')) {
      const r = Game.score(GameState.end.remainingSec, GameState.end.early);
      lines.push('엔딩 ' + r.ending + ', 점수 ' + r.total + ', ' + (GameState.end.early ? '준비 완료' : '시간 끝') + ', 남은 ' + GameState.end.remainingSec + '초');
      lines.push('장면 ' + Game.sceneName);
    } else {
      lines.push('플레이 전, 장면 ' + Game.sceneName);
    }
    if (this.last) lines.push('엔딩 단추로 만든 상태: ' + this.describePlan(this.last));
    return lines;
  },

  soundState() {
    if (!Sound.available()) return '소리 파일 없음';
    if (!Sound.enabled) return '소리 꺼짐';
    if (!Sound.unlocked) return '처음 누르기 전';
    const playing = [Sound.preview.bgm, Sound.preview.amb, ...Object.keys(Sound.previewLoops)].filter(Boolean);
    if (playing.length) return '시험 재생 ' + playing.join(', ');
    return Sound.preview.sceneOff ? '장면 소리 꺼짐' : '장면 소리';
  },

  // ---------- 플레이 중 조작 ----------

  // 남은 시간을 그 전화가 오는 시각 1초 위로 옮긴다. 이미 온 전화는 다시 오지 않는다.
  jumpToCall(call) {
    if (!GameTimer.running || GameState.calls[call.id]) return;
    GameTimer.remaining = call.at + 1;
  },

  // ---------- 엔딩 바로 보기 ----------

  // 플레이를 시작한 상태로 만들고, GameState를 그 엔딩 조건에 맞춘 뒤 엔딩 장면으로 간다.
  // 플레이 중이 아니면(시작 화면, 오프닝, 엔딩, 결과 화면) 처음부터 다시 시작한다.
  showEnding(id) {
    if (!GameTimer.running) {
      Game.reset();
      Game.startPlay();
    }
    const found = this.planEnding(id);
    this.applyPlan(found.plan);
    if (!found.plan.early) GameTimer.remaining = 0;
    const result = Game.score(found.plan.early ? GameTimer.wholeSeconds() : 0, found.plan.early);
    if (result.ending !== id) console.error('개발자 도구: ' + id + ' 엔딩을 골랐는데 판정은 ' + result.ending + '이다. config.js의 엔딩 조건을 확인한다.');
    this.last = { id, plan: found.plan, result };
    Game.finish(found.plan.early);
  },

  cleanOrder() {
    const rank = c => this.CLEAN_ORDER.indexOf(c.kind);
    return CLEANING.slice().sort((a, b) => rank(a) - rank(b)).map(c => c.id);
  },

  // config.js 값이 바뀌어도 맞도록, 끝낸 청소 수, 사진, 일찍 끝냄을 바꿔 가며 그 엔딩이 나오는 상태를 모두 찾고
  // ENDING_PLANS에 적은 상태와 가장 가까운 것을 고른다. 청소를 일부만 하는 엔딩은 점수가 bad2 기준과 true 기준의 가운데에 가장 가까운 것이다.
  // 맞는 상태가 없으면 적은 상태를 그대로 쓰고, showEnding이 판정이 다르다고 알린다.
  planEnding(id) {
    const want = this.ENDING_PLANS[id];
    const order = this.cleanOrder();
    const mid = (CONFIG.BAD2_SCORE_BELOW + CONFIG.TRUE_MIN_SCORE) / 2;
    let best = null;
    for (let n = 0; n <= order.length; n++) {
      for (const photos of [false, true]) {
        for (const early of [true, false]) {
          const plan = { miss: want.miss, current: want.current, clean: order.slice(0, n), photos, early };
          const r = this.scorePlan(plan);
          if (r.ending !== id) continue;
          const cost = (photos !== want.photos) * 1000 + (early !== want.early) * 1000 +
            (want.clean === 'all' ? order.length - n : Math.abs(r.total - mid));
          if (!best || cost < best.cost) best = { plan, cost };
        }
      }
    }
    if (best) return best;
    return { plan: { miss: want.miss, current: want.current, clean: want.clean === 'all' ? order : [], photos: want.photos, early: want.early } };
  },

  // 숨긴 것으로 맞출 판정 물건 id. ex는 번호가 작은 miss개를 빼고 모두, current는 번호가 작은 것부터 current개다. mine은 숨기지 않는다.
  hiddenIds(plan) {
    const byNo = cat => ITEMS.filter(it => it.category === cat).sort((a, b) => a.no - b.no).map(it => it.id);
    return byNo('ex').slice(plan.miss).concat(byNo('current').slice(0, plan.current));
  },

  // GameState를 바꾸지 않고 그 상태의 점수와 엔딩을 계산한다.
  scorePlan(plan) {
    const hidden = this.hiddenIds(plan);
    const fake = { isHidden: id => hidden.includes(id), cleaning: {}, photos: {} };
    for (const c of CLEANING) fake.cleaning[c.id] = { done: plan.clean.includes(c.id) };
    for (const p of PHOTOS) fake.photos[p.id] = { seen: plan.photos && p.kind === 'current' };
    const remaining = plan.early ? GameTimer.wholeSeconds() : 0;
    return Scoring.compute(Scoring.snapshot(fake, remaining, plan.early), CONFIG);
  },

  applyPlan(plan) {
    const hidden = this.hiddenIds(plan);
    for (const it of ITEMS) GameState.items[it.id].hiddenIn = hidden.includes(it.id) ? it.zone : null;
    GameState.debugSetCleaning(plan.clean, CONFIG);
    for (const p of PHOTOS) if (p.kind === 'current') GameState.photos[p.id].seen = plan.photos;
  },

  describePlan(last) {
    const p = last.plan;
    const ex = ITEMS.filter(it => it.category === 'ex').length;
    return [
      last.id,
      'ex ' + (ex - p.miss) + '/' + ex + '개 숨김',
      p.current ? '현 남친 물건 ' + p.current + '개 숨김' : '현 남친 물건 그대로',
      '청소 ' + p.clean.length + '/' + CLEANING.length,
      p.photos ? '현 남친 사진 봄' : '사진 안 봄',
      p.early ? '준비 완료' : '시간 끝',
      last.result.total + '점'
    ].join(', ');
  }
};
