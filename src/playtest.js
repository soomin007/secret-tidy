// 플레이테스트 기록. 주소 끝에 ?playtest를 붙여 열면 판마다 무엇을 했는지 이 기기의 localStorage에 남긴다.
// 게임 코드를 거의 고치지 않도록, 0.2초마다 게임 상태를 앞의 상태와 비교해 바뀐 것만 사건으로 적는다.
// 상태가 바뀌지 않는 일(놓는 곳이 받지 않아 물건이 제자리로 돌아감)만 장면이 note()로 알린다.
// 기록은 개발자 도구(?dev)의 [기록 파일 내려받기]가 JSON 파일 하나로 내주고, 작업 저장소의 tools/playtest-report.js가 요약한다.
// 같은 기기에서 탭을 둘 열어도 서로의 판을 지우지 않도록, 저장할 때마다 저장된 기록을 다시 읽어 이 판만 넣거나 바꾼다.
// ?playtest로 열면 디버그 키가 꺼진다(참가자가 실수로 눌러 판이 바뀌지 않게). ?dev를 함께 붙이면 켜지고, 그 판은 dev로 적힌다.

const Playtest = {
  KEY: 'secretTidy.playtest',
  VERSION: 1,
  TICK_MS: 200,
  SAVE_MS: 1000,      // 판 중간에는 이 간격보다 자주 저장하지 않는다. 기록이 길어져도 매 사건마다 다시 쓰지 않게 한다
  PLAY_SCENES: ['opening', 'guide', 'room', 'zone', 'ending'],
  on: false,
  run: null,          // 기록 중인 판
  last: null,         // 앞 확인 때의 상태
  t0: 0,              // 판을 시작한 시각(performance.now, ms)
  dirty: false,
  savedAt: 0,
  count: 0,           // 저장된 판 수
  lastNo: 0,          // 마지막으로 결과 화면까지 간 판의 번호
  failed: false,      // 마지막 저장이 실패했는지
  badge: null,
  summaryCache: null,
  summaryAt: -Infinity,

  init() {
    this.on = new URLSearchParams(location.search).has('playtest');
    if (!this.on) return;
    // 앞서 페이지를 닫거나 새로고침해 끝나지 않은 판은 '나감'으로 바꾼다.
    const d = this.load();
    for (const r of d.runs) if (r.status === 'open') r.status = 'left';
    this.write(d);
    this.badge = document.createElement('div');
    this.badge.className = 'playtest-badge';
    this.badge.hidden = true;
    document.body.append(this.badge);
    setInterval(() => this.tick(), this.TICK_MS);
    window.addEventListener('pagehide', () => this.save());
  },

  // ---------- 저장 ----------

  // 저장된 기록. 없으면 빈 기록이다. 읽지 못한 글은 지우지 않고 다른 열쇠로 옮겨 둔다.
  load() {
    const raw = localStorage.getItem(this.KEY);
    if (raw) {
      try {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.runs)) return d;
      } catch (e) {
        // 아래에서 옮긴다
      }
      try {
        localStorage.setItem(this.KEY + '.broken', raw);
      } catch (e) {
        // 공간이 없으면 옮기지 못한다
      }
    }
    return { version: this.VERSION, runs: [] };
  },

  write(d) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(d));
      this.failed = false;
    } catch (e) {
      this.failed = true;
    }
    this.count = d.runs.length;
    this.summaryCache = null;
  },

  // 기록 중인 판을 저장된 기록에 넣거나 바꾼다.
  save() {
    if (!this.run) return;
    const d = this.load();
    const i = d.runs.findIndex(r => r.id === this.run.id);
    if (i < 0) d.runs.push(this.run);
    else d.runs[i] = this.run;
    this.write(d);
    this.dirty = false;
    this.savedAt = performance.now();
  },

  // 저장된 판 수와 결과 화면까지 간 판 수. 개발자 도구가 자주 부르므로 2초 동안은 앞서 센 값을 쓴다.
  summary() {
    const now = performance.now();
    if (!this.summaryCache || now - this.summaryAt > 2000) {
      const runs = this.load().runs;
      this.summaryCache = { runs: runs.length, done: runs.filter(r => r.status === 'done').length };
      this.summaryAt = now;
    }
    return this.summaryCache;
  },

  // 저장된 기록을 JSON 파일 하나로 내려받게 하고, 파일 이름을 돌려준다.
  download() {
    const d = this.load();
    const t = new Date();
    const p = n => String(n).padStart(2, '0');
    const name = 'secret-tidy-playtest-' + t.getFullYear() + p(t.getMonth() + 1) + p(t.getDate()) + '-' + p(t.getHours()) + p(t.getMinutes()) + '.json';
    const file = Object.assign({ exportedAt: this.localTime(t), page: location.href }, d);
    const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return name;
  },

  localTime(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  },

  // ---------- 기록 ----------

  // 사건 하나: [판 시작부터 흐른 초, 남은 시간(초, 타이머가 흐를 때만), 종류, 값...]
  add(type, ...values) {
    if (!this.run) return;
    const t = Math.round((performance.now() - this.t0) / 100) / 10;
    this.run.events.push([t, GameTimer.running ? GameTimer.wholeSeconds() : null, type, ...values]);
    this.dirty = true;
  },

  // 상태로는 알 수 없는 일을 장면이 알린다. 기록 중이 아니면 아무것도 하지 않는다.
  note(type, ...values) {
    if (this.on) this.add(type, ...values);
  },

  // 비교할 상태. 물건, 청소, 사진, 전화는 데이터 순서대로 줄을 세운다.
  state() {
    const inZone = Game.sceneName === 'zone';
    const memo = inZone ? SceneZone.memo : null;
    const o = Game.overlay;
    return {
      scene: Game.sceneName,
      zone: inZone ? SceneZone.zoneId : null,
      overlay: Game.overlayName,
      overlayKey: o ? (o.call && o.call.id) || (o.photo && o.photo.id) || o.zoneId || null : null,
      memo: memo ? memo.id : null,
      detail: memo && memo.detailed ? memo.id : null,
      items: ITEMS.map(it => GameState.items[it.id] ? GameState.items[it.id].hiddenIn : null),
      cleaned: CLEANING.map(c => !!(GameState.cleaning[c.id] && GameState.cleaning[c.id].done)),
      photos: PHOTOS.map(p => !!(GameState.photos[p.id] && GameState.photos[p.id].seen)),
      cat: GameState.cat ? GameState.cat.zone : null,
      calls: CALLS.map(c => {
        const s = GameState.calls[c.id];
        return s ? s.choice || (s.started ? 'talk' : 'ring') : null;
      }),
      end: GameState.end
    };
  },

  tick() {
    if (!Game.scene) return;
    const now = this.state();
    const was = this.last;
    this.last = now;
    if (was) this.step(was, now);
    this.updateBadge();
  },

  step(was, now) {
    // 결과 화면을 보기 전에 시작 화면으로 돌아갔다(개발자 도구의 처음부터 하기 등). 되돌린 상태는 사건으로 적지 않는다.
    if (this.run && now.scene === 'title' && was.scene !== 'title') {
      this.endRun('reset');
      return;
    }
    if (!this.run && this.PLAY_SCENES.includes(now.scene)) this.startRun();
    if (!this.run) return;
    this.diff(was, now);
    if (now.scene === 'result' && was.scene !== 'result') this.endRun('done');
    else if (this.dirty && performance.now() - this.savedAt >= this.SAVE_MS) this.save();
  },

  startRun() {
    const d = this.load();
    const t = new Date();
    this.t0 = performance.now();
    this.run = {
      id: t.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
      no: d.runs.length + 1,
      startedAt: this.localTime(t),
      screen: innerWidth + 'x' + innerHeight,
      sound: Sound.enabled,
      dev: DevTools.on,
      status: 'open',
      events: [],
      result: null,
      final: null
    };
    this.save();
  },

  endRun(status) {
    this.run.status = status;
    if (status === 'done') this.lastNo = this.run.no;
    this.save();
    this.run = null;
  },

  diff(was, now) {
    if (now.scene !== was.scene || now.zone !== was.zone) {
      // 오프닝과 안내는 떠날 때 어디까지 봤는지 적는다. [건너뛰기]를 누르면 끝 줄보다 앞에서 떠난다.
      if (was.scene === 'opening' && now.scene !== 'opening') this.add('opening', SceneOpening.furthest + 1, SceneOpening.lines.length);
      if (was.scene === 'guide' && now.scene !== 'guide') this.add('guide', SceneGuide.page + 1);
      this.add('scene', now.scene, now.zone);
    }
    if (now.overlay !== was.overlay || now.overlayKey !== was.overlayKey) this.add('overlay', now.overlay, now.overlayKey);
    if (now.memo !== was.memo) this.add('memo', now.memo);
    if (now.detail && now.detail !== was.detail) this.add('detail', now.detail);
    ITEMS.forEach((it, i) => {
      if (now.items[i] === was.items[i]) return;
      if (now.items[i]) this.add('hide', it.id, now.items[i]);
      else this.add('unhide', it.id, was.items[i]);
    });
    CLEANING.forEach((c, i) => {
      if (now.cleaned[i] && !was.cleaned[i]) this.add('clean', c.id);
    });
    PHOTOS.forEach((p, i) => {
      if (now.photos[i] && !was.photos[i]) this.add('photo', p.id);
    });
    if (now.cat !== was.cat) this.add('cat', now.cat);
    CALLS.forEach((c, i) => {
      if (now.calls[i] !== was.calls[i]) this.add('call', c.id, now.calls[i]);
    });
    if (now.end && !was.end) this.finish();
  },

  // 엔딩 판정을 한 순간. 결과 화면과 같은 기록(testRecord)과, 끝난 순간의 물건, 청소, 사진, 고양이를 남긴다.
  finish() {
    const end = GameState.end;
    this.add('finish', end.early ? 'early' : 'time', end.remainingSec);
    this.run.result = GameState.testRecord(Game.judge().result);
    this.run.final = {
      hidden: ITEMS.filter(it => GameState.isHidden(it.id)).map(it => it.id),
      cleaned: CLEANING.filter(c => GameState.cleaning[c.id].done).map(c => c.id),
      photos: PHOTOS.filter(p => GameState.photos[p.id].seen).map(p => p.id),
      cat: GameState.cat.zone
    };
    this.save();
  },

  // ---------- 표시 ----------

  // 시작 화면과 결과 화면의 왼쪽 아래에 기록 상태를 적는다. 진행하는 사람이 참가자와 판 번호를 맞춰 적을 수 있게 한다.
  updateBadge() {
    const s = Game.sceneName;
    let text = '';
    if (s === 'title' || s === 'result') {
      if (this.failed) text = '기록을 저장하지 못했어요. 페이지를 새로고침해 주세요.';
      else if (s === 'title') text = '기록 중 · 다음 판 ' + (this.count + 1) + '번';
      else if (this.lastNo) text = this.lastNo + '번 판 기록함';
    }
    if (this.badge.textContent !== text) this.badge.textContent = text;
    this.badge.hidden = !text;
  }
};
