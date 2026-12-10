// 소리를 낸다. 번호는 data/sounds.js의 소리 자리 표를 따른다.
// 한 번 나는 효과음은 장면 코드가 Sound.play(번호)로 알린다. 이어지는 소리(배경음악, 배경 소리, 초침, 전화 벨, 얼룩 문지르기)와
// 오프닝과 엔딩에서 문구가 적은 소리는 sketch.js가 매 프레임 부르는 update가 게임 상태를 보고 켜고 끈다.
// 파일은 data/sound-files.js에 적힌 것만 부른다. 하나도 없으면 오디오를 만들지 않고 소리 단추도 숨긴다.
// 효과음 파일은 페이지를 열 때 받아서 풀어 둔다. 브라우저는 사용자가 처음 누르기 전에는 소리를 막으므로, 오디오는 처음 누르는 순간에 켠다.
// 효과음은 Web Audio 버퍼로 낸다. 배경음악과 배경 소리는 <audio>로 하나씩 흘려 트는데, 버퍼로 풀면 1분짜리 곡도 20MB가 넘기 때문이다.
// 주소 끝에 ?sound=test를 붙이면 시험 모드다. 파일이 없는 효과음은 번호마다 높이가 다른 짧은 신호음으로 대신 내고,
// 화면 왼쪽에 지금 나는 소리의 번호와 이름을 적는다. 어느 번호가 어디서 나는지 확인할 때 쓴다.
// 개발자 도구(src/dev.js, 주소에 ?dev)는 preview로 소리 하나를 골라 들려준다. 시험으로 트는 배경음악과 배경 소리는 장면이 정한 것보다 먼저다.

const Sound = {
  STORAGE_KEY: 'secret-tidy-sound',
  FADE_SEC: 0.4,            // 배경음악을 바꿀 때 지금 곡을 줄이고 다음 곡을 키우는 시간
  HOLD_FADE_SEC: 0.08,      // 이어지던 효과음을 멈출 때 줄이는 시간
  SCRUB_GAP_SEC: 0.15,      // 얼룩을 이 시간 안에 다시 문질렀으면 문지르는 소리를 이어 간다
  REPEAT_GUARD_SEC: 0.05,   // 같은 효과음이 이보다 짧은 간격으로 두 번 불리면 한 번만 낸다
  CAPTION_SEC: 2.5,         // 시험 모드에서 방금 난 효과음을 적어 두는 시간
  HISTORY_MAX: 300,
  GOOD_ENDINGS: ['true', 'normal', 'special'],
  DROP: { hide: 's2', trash: 's3', laundry: 's4' },

  test: false,
  enabled: true,
  unlocked: false,
  ctx: null,
  master: null,
  buffers: {},
  offsets: {},              // 효과음마다 앞의 무음을 건너뛸 초
  failed: [],
  bgmEl: null,
  bgm: { id: null, vol: 0 },
  bgmWanted: null,
  bgmPending: false,
  bgmRetryAt: 0,
  bgmResume: null,          // 회상 곡으로 넘어가기 전에 틀던 곡과 그 위치
  bgmSeek: null,            // 곡을 불러온 뒤 옮겨 갈 위치(초)
  amb: { id: null, vol: 0, el: null, wanted: null, pending: false, retryAt: 0 },   // 배경 소리(a1, a2)를 트는 <audio>와 그 상태
  loading: false,           // 효과음 파일을 받기 시작했는지
  holds: {},
  lastPlayed: {},
  lastLineKey: '',
  history: [],
  captions: [],
  synthCount: 0,
  preview: { bgm: null, amb: null, sceneOff: false },   // 개발자 도구가 시험으로 트는 배경음악과 배경 소리 번호. sceneOff면 장면 소리를 끈다
  previewLoops: {},         // 개발자 도구가 시험으로 트는 반복 효과음. 번호 → { src, gain, since }

  init() {
    this.test = new URLSearchParams(location.search).get('sound') === 'test';
    this.enabled = this.readPref();
    const unlock = () => this.unlock();
    for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, unlock, true);
    document.addEventListener('visibilitychange', () => this.onVisibility());
    this.loadEffects();
  },

  def(id) {
    return SOUNDS.find(s => s.id === id);
  },

  file(id) {
    return SOUND_FILES[id] || null;
  },

  // 소리 단추를 보일지. 파일이 하나라도 있거나 시험 모드일 때다.
  available() {
    return this.test || Object.keys(SOUND_FILES).length > 0;
  },

  now() {
    return millis() / 1000;
  },

  readPref() {
    try {
      return localStorage.getItem(this.STORAGE_KEY) !== 'off';
    } catch (e) {
      return true;
    }
  },

  // 소리 단추. 끄고 켠 것을 이 브라우저에 남겨 두어, 다음에 열어도 그대로다.
  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(this.STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch (e) {
      // 남길 수 없는 브라우저면 이번에 연 동안만 따른다.
    }
    this.applyMute();
    if (this.enabled) this.play('s15');
  },

  applyMute() {
    if (this.master) this.master.gain.value = this.enabled ? 1 : 0;
    if (this.bgmEl) this.bgmEl.muted = !this.enabled;
    if (this.amb.el) this.amb.el.muted = !this.enabled;
  },

  // 사용자가 누를 때마다 부른다. 처음에는 오디오를 만들고 효과음을 불러오며, 그 뒤로는 멈춘 오디오를 다시 켠다.
  unlock() {
    if (!this.available()) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyMute();
      this.loadEffects();
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
    if (!this.unlocked) {
      this.unlocked = true;
      // 사파리는 사용자가 누른 그 순간에 튼 <audio>만 나중에도 틀게 해 주므로, 첫 곡을 여기서 바로 튼다.
      this.updateBgm(0);
      this.primeAmb();
    }
    // 배경 소리를 브라우저가 막아서 틀지 못했으면, 누른 이 순간에 다시 틀어 본다.
    const a = this.amb;
    if (a.el && a.id && a.el.paused && !document.hidden) this.resumeAmb(true);
  },

  // 효과음 파일을 받아 버퍼로 푼다. 오디오를 켜기 전에는 OfflineAudioContext로 풀어 두어서, 처음 누른 단추의 소리부터 난다.
  // OfflineAudioContext가 없는 브라우저는 오디오를 켤 때 그 오디오로 푼다. 받지 못한 소리는 failed에 적고 그 소리만 내지 않는다.
  // file:// 주소에서는 브라우저가 파일 읽기를 막을 수 있다. 그래서 배포 주소나 로컬 서버에서 열어야 효과음이 난다.
  loadEffects() {
    if (this.loading) return;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const dec = this.ctx || (OAC ? new OAC(1, 1, 44100) : null);
    if (!dec) return;
    this.loading = true;
    for (const s of SOUNDS) {
      const f = this.file(s.id);
      if (s.kind !== 'sfx' || !f) continue;
      const req = new XMLHttpRequest();
      req.open('GET', f.file);
      req.responseType = 'arraybuffer';
      req.onload = () => {
        if ((req.status !== 200 && req.status !== 0) || !req.response) {
          this.failed.push(s.id);
          return;
        }
        dec.decodeAudioData(req.response).then(buf => this.prepare(s, buf, dec), () => this.failed.push(s.id));
      };
      req.onerror = () => this.failed.push(s.id);
      req.send();
    }
  },

  // 푼 버퍼를 담아 둔다. period가 있는 소리는 앞의 무음을 잘라 낸 소리를 period초 길이로 맞춘다. 짧으면 뒤를 무음으로 채우고, 길면 period초에서 자른다.
  prepare(def, buf, dec) {
    const f = this.file(def.id);
    const start = f.start || 0;
    // limit이 있는 효과음은 gain을 곱하면 가장 큰 표본이 넘치므로 한도기로 그 표본을 미리 눌러 둔다(src/limiter.js).
    if (f.limit) Limiter.apply(Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c)), f.gain, f.limit, buf.sampleRate);
    const from = Math.min(buf.length, Math.round(start * buf.sampleRate));
    const len = Math.round((def.period || 0) * buf.sampleRate);
    if (!def.period) {
      this.buffers[def.id] = buf;
      this.offsets[def.id] = start;
      return;
    }
    const out = dec.createBuffer(buf.numberOfChannels, len, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(from, from + len), c);
    this.buffers[def.id] = out;
    this.offsets[def.id] = 0;
  },

  // 한 번 나는 효과음. 파일이 없으면 기록만 남기고, 시험 모드에서는 신호음으로 대신 낸다.
  play(id) {
    const t = this.now();
    if (this.lastPlayed[id] !== undefined && t - this.lastPlayed[id] < this.REPEAT_GUARD_SEC) return;
    this.lastPlayed[id] = t;
    this.record(id, false);
    if (!this.ctx) return;
    if (this.buffers[id]) {
      const h = this.startBuffer(id, false);
      // maxSec가 있는 소리는 긴 녹음의 앞부분만 쓴다. 그 초에 이르면 HOLD_FADE_SEC 동안 줄여 끊는다.
      const max = this.def(id).maxSec;
      if (max) {
        const end = this.ctx.currentTime + max;
        h.gain.gain.setTargetAtTime(0, end, this.HOLD_FADE_SEC / 3);
        h.src.stop(end + this.HOLD_FADE_SEC);
      }
    } else if (this.test) this.beep(id);
  },

  // 개발자 도구가 소리 하나를 시험으로 낸다. 게임 안과 같은 크기(level)와 한도기를 거친다.
  // 배경음악, 배경 소리, 반복 효과음은 이어서 틀고, 이미 트는 중이면 멈춘다. 한 번 나는 효과음은 play와 같다.
  // 파일이 없거나 아직 풀지 못한 소리는 시험 모드처럼 신호음을 낸다. 누른 소리는 모두 history에 남는다.
  previewToggle(id) {
    const d = this.def(id);
    if (d.kind === 'sfx' && !d.loop) {
      const guarded = this.lastPlayed[id] !== undefined && this.now() - this.lastPlayed[id] < this.REPEAT_GUARD_SEC;
      this.play(id);
      if (!guarded && !this.test && this.ctx && !this.buffers[id]) this.beep(id);
      return;
    }
    if (this.isPreviewing(id)) {
      this.stopPreview(id);
      return;
    }
    this.record(id, false);
    const ready = d.kind === 'sfx' ? this.ctx && this.buffers[id] : this.file(id);
    if (!ready) {
      if (this.ctx) this.beep(id);
      return;
    }
    if (d.kind === 'sfx') this.previewLoops[id] = Object.assign(this.startBuffer(id, true), { since: this.now() });
    else this.preview[d.kind] = id;
  },

  isPreviewing(id) {
    const d = this.def(id);
    return d.kind === 'sfx' ? !!this.previewLoops[id] : this.preview[d.kind] === id;
  },

  // 시험으로 트는 소리를 멈춘다. 배경음악과 배경 소리는 다음 프레임부터 장면이 정한 것으로 돌아간다.
  stopPreview(id) {
    const d = this.def(id);
    if (d.kind !== 'sfx') {
      if (this.preview[d.kind] === id) this.preview[d.kind] = null;
      return;
    }
    const h = this.previewLoops[id];
    if (!h) return;
    if (this.ctx) this.stopNode(h);
    delete this.previewLoops[id];
  },

  stopAllPreviews() {
    this.preview.bgm = null;
    this.preview.amb = null;
    for (const id of Object.keys(this.previewLoops)) this.stopPreview(id);
  },

  // 시험으로 트는 반복 효과음 가운데 maxSec가 있는 것은 그 초가 지나면 멈춘다(전화 벨).
  updatePreviews() {
    for (const id of Object.keys(this.previewLoops)) {
      const max = this.def(id).maxSec;
      if (max && this.now() - this.previewLoops[id].since >= max) this.stopPreview(id);
    }
  },

  // 버퍼를 튼다. 앞의 무음(start)은 건너뛰고, 반복하는 소리도 무음 뒤부터 다시 돈다.
  startBuffer(id, loop) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[id];
    const gain = this.ctx.createGain();
    gain.gain.value = this.level(id);
    src.connect(gain);
    gain.connect(this.master);
    const start = Math.min(this.offsets[id] || 0, Math.max(0, src.buffer.duration - 0.05));
    if (loop) {
      src.loop = true;
      src.loopStart = start;
      src.loopEnd = src.buffer.duration;
    }
    src.start(0, start);
    return { src, gain };
  },

  stopNode(h) {
    if (!h.src) return;
    const t = this.ctx.currentTime;
    h.gain.gain.setTargetAtTime(0, t, this.HOLD_FADE_SEC / 3);
    h.src.stop(t + this.HOLD_FADE_SEC);
    h.src = null;
  },

  // 소리 크기 = 종류별 크기(config.js) × 자리 표의 volume × 파일마다 맞춘 gain
  level(id) {
    const d = this.def(id);
    const f = this.file(id);
    const base = d.kind === 'bgm' ? CONFIG.SOUND_BGM_VOLUME : d.kind === 'amb' ? CONFIG.SOUND_AMB_VOLUME : CONFIG.SOUND_SFX_VOLUME;
    return base * (d.volume === undefined ? 1 : d.volume) * (f && f.gain ? f.gain : 1);
  },

  // 시험 모드의 신호음. 번호 순서대로 반음씩 높아져서 서로 다른 소리인 것을 귀로도 안다.
  beep(id) {
    const n = SOUNDS.findIndex(s => s.id === id);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = 330 * Math.pow(2, n / 12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.15, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
    this.synthCount += 1;
  },

  // sketch.js가 매 프레임 부른다. dt는 실제로 흐른 초다(탭이 가려진 동안은 0).
  update(dt) {
    const line = this.currentLine();
    const key = line ? line.key : '';
    if (key !== this.lastLineKey) {
      this.lastLineKey = key;
      if (line) for (const e of line.cues) if (!this.def(e.sound).loop) this.play(e.sound);
    }
    this.updateHolds();
    this.updatePreviews();
    this.updateBgm(dt);
    this.updateAmb(dt);
  },

  // 오프닝과 엔딩에서 지금 떠 있는 대사 줄과, 그 줄에 맞는 SOUND_LINES 항목
  currentLine() {
    let where = null;
    let line = null;
    let key = '';
    if (Game.sceneName === 'opening') {
      where = 'story';
      line = SceneOpening.current();
      key = 'opening ' + SceneOpening.index;
    } else if (Game.sceneName === 'ending' && SceneEnding.phase === 'lines') {
      where = SceneEnding.ending.id;
      line = SceneEnding.lines[SceneEnding.index];
      key = 'ending ' + where + ' ' + SceneEnding.index;
    }
    if (!line) return null;
    return { key, cues: this.lineCues(where, line.text) };
  },

  lineCues(where, text) {
    return SOUND_LINES.filter(e => e.where === where && (e.exact ? text.trim() === e.text : text.includes(e.text)));
  },

  // 지금 이어져야 하는 소리. 남은 시간이 WARNING_SEC 이하면 초침, 얼룩을 문지르는 중이면 문지르는 소리,
  // 전화가 와서 첫 줄이 떠 있으면 벨, 오프닝과 엔딩에서 그런 소리를 적은 줄이 떠 있으면 그 소리다.
  wantedHolds() {
    const want = [];
    const T = GameTimer;
    if (T.running && !T.paused && T.remaining > 0 && T.remaining <= CONFIG.WARNING_SEC) want.push('s13');
    const g = SceneZone.gesture;
    if (Game.sceneName === 'zone' && g && g.obj.type === 'stain' && this.now() - SceneZone.wipeAt < this.SCRUB_GAP_SEC) want.push('s8');
    if (Game.overlayName === 'call' && OverlayCall.phase === 'talk' && OverlayCall.index === 0) want.push('s11');
    const line = this.currentLine();
    if (line) for (const e of line.cues) if (this.def(e.sound).loop && !want.includes(e.sound)) want.push(e.sound);
    return want;
  },

  // 이어지는 소리를 켜고 끈다. 버퍼를 아직 다 받지 못했으면 자리만 잡아 두고, 받는 대로 낸다.
  updateHolds() {
    const want = this.wantedHolds();
    for (const id of Object.keys(this.holds)) {
      if (want.includes(id)) continue;
      if (this.ctx) this.stopNode(this.holds[id]);
      delete this.holds[id];
    }
    for (const id of want) {
      if (this.holds[id]) continue;
      this.record(id, true);
      this.holds[id] = { since: this.now(), src: null, gain: null, expired: false };
    }
    for (const id of Object.keys(this.holds)) {
      const h = this.holds[id];
      const max = this.def(id).maxSec;
      if (!h.expired && max && this.now() - h.since >= max) {
        h.expired = true;
        if (this.ctx) this.stopNode(h);
      }
      if (!h.expired && !h.src && this.ctx && this.buffers[id]) Object.assign(h, this.startBuffer(id, true));
    }
  },

  // 장면마다 틀 배경음악 번호. 파일이 있는지와 상관없이 정한다. 사진을 회상하는 동안은 회상 곡(b5)이다.
  wantedBgm() {
    const s = Game.sceneName;
    if (s === 'title' || s === 'opening' || s === 'guide') return 'b1';
    if (s === 'room' || s === 'zone') return Game.overlayName === 'flashback' ? 'b5' : 'b2';
    if (s === 'ending' || s === 'result') {
      const id = s === 'ending' ? SceneEnding.ending.id : SceneResult.endingId;
      return this.GOOD_ENDINGS.includes(id) ? 'b3' : 'b4';
    }
    return null;
  },

  // 파일이 있는 번호를 찾는다. 없으면 fallback을 따라가고, 끝내 없으면 null이다.
  resolve(id) {
    for (let k = 0; id && k < SOUNDS.length; k++) {
      if (this.file(id)) return id;
      id = this.def(id).fallback || null;
    }
    return null;
  },

  // 남은 시간이 WARNING_SEC 이하면 플레이 곡(b2)을 SOUND_HURRY_RATE로 빠르게 튼다.
  hurry() {
    return GameTimer.running && GameTimer.remaining <= CONFIG.WARNING_SEC;
  },

  // 회상과 통화 중에는 배경음악을 SOUND_DUCK만큼 줄인다. 회상 곡(b5)이나 개발자 도구가 고른 곡을 트는 동안은 줄이지 않는다.
  ducked() {
    if (this.preview.bgm) return false;
    if (Game.overlayName === 'call') return true;
    return Game.overlayName === 'flashback' && this.bgm.id !== 'b5';
  },

  // 배경음악을 바꿀 때는 지금 곡을 FADE_SEC 동안 줄인 뒤, 다음 곡을 처음부터(회상 곡에서 돌아올 때는 멈춘 자리부터) 같은 시간 동안 키운다.
  // 개발자 도구가 고른 곡(preview.bgm)이 있으면 장면이 정한 곡 대신 그 곡을 튼다. 장면 소리를 끄면(preview.sceneOff) 고른 곡만 튼다.
  updateBgm(dt) {
    this.bgmWanted = this.wantedBgm();
    const want = this.unlocked ? this.preview.bgm || (this.preview.sceneOff ? null : this.resolve(this.bgmWanted)) : null;
    const b = this.bgm;
    if (b.id !== want) {
      b.vol = b.id ? Math.max(0, b.vol - dt / this.FADE_SEC) : 0;
      if (b.vol === 0) {
        const from = b.id;
        b.id = want;
        if (want) this.startBgm(want, from);
        else if (this.bgmEl) this.bgmEl.pause();
      }
    } else if (b.id) {
      b.vol = Math.min(1, b.vol + dt / this.FADE_SEC);
    }
    const el = this.bgmEl;
    if (!el || !b.id) return;
    // 옮겨 갈 위치는 곡의 길이를 알게 된 뒤에 옮긴다. 끝에 무음이 있는 곡(end)은 무음이 시작되면 처음으로 돌린다.
    const end = this.file(b.id).end;
    if (this.bgmSeek !== null) {
      if (el.readyState >= 1) {
        el.currentTime = this.bgmSeek;
        this.bgmSeek = null;
      }
    } else if (end && el.currentTime >= end) {
      el.currentTime = 0;
    }
    el.volume = Math.min(1, this.level(b.id) * b.vol * (this.ducked() ? CONFIG.SOUND_DUCK : 1));
    el.playbackRate = b.id === 'b2' && this.hurry() && !this.preview.bgm ? CONFIG.SOUND_HURRY_RATE : 1;
    if (el.paused && !document.hidden) this.resumeBgm();
  },

  // 회상 곡(b5)으로 넘어갈 때는 틀던 곡과 위치를 적어 두고, 회상 곡에서 그 곡으로 돌아오면 그 자리부터 다시 튼다.
  startBgm(id, from) {
    if (!this.bgmEl) {
      this.bgmEl = new Audio();
      this.bgmEl.loop = true;
      this.bgmEl.preload = 'auto';
      this.bgmEl.muted = !this.enabled;
    }
    if (id === 'b5' && from) this.bgmResume = { id: from, at: this.bgmSeek !== null ? this.bgmSeek : this.bgmEl.currentTime };
    const r = this.bgmResume;
    this.bgmSeek = r && r.id === id ? r.at : null;
    if (id !== 'b5') this.bgmResume = null;
    this.bgmEl.src = this.file(id).file;
    this.bgmRetryAt = 0;
    this.resumeBgm();
  },

  // play()는 Promise를 돌려준다. 곡을 바꾸느라 끊긴 것(AbortError)은 바로 다시 틀고, 브라우저가 막았으면 1초 뒤에 다시 해 본다.
  resumeBgm() {
    if (this.bgmPending || this.now() < this.bgmRetryAt) return;
    this.bgmPending = true;
    const p = this.bgmEl.play();
    if (!p || !p.then) {
      this.bgmPending = false;
      return;
    }
    p.then(() => {
      this.bgmPending = false;
    }, e => {
      this.bgmPending = false;
      if (!e || e.name !== 'AbortError') this.bgmRetryAt = this.now() + 1;
    });
  },

  // 배경 소리(a1, a2). AMBIENCE가 정한 곳에서 배경음악 아래에 <audio> 하나로 반복해 튼다.
  // 바꿀 때는 배경음악처럼 FADE_SEC 동안 줄였다가 키우고, 회상과 통화 중에는 SOUND_DUCK만큼 줄인다.
  wantedAmb() {
    const line = Game.sceneName === 'opening' ? SceneOpening.current() : null;
    for (const a of AMBIENCE) {
      if (a.story && line && line.scene === a.story) return a.sound;
      if (a.scenes && a.scenes.includes(Game.sceneName)) return a.sound;
    }
    return null;
  },

  updateAmb(dt) {
    const a = this.amb;
    a.wanted = this.wantedAmb();
    const scene = a.wanted && this.file(a.wanted) ? a.wanted : null;
    const want = this.unlocked ? this.preview.amb || (this.preview.sceneOff ? null : scene) : null;
    if (a.id !== want) {
      a.vol = a.id ? Math.max(0, a.vol - dt / this.FADE_SEC) : 0;
      if (a.vol === 0) {
        a.id = want;
        if (want) this.startAmb(want);
        else if (a.el) a.el.pause();
      }
    } else if (a.id) {
      a.vol = Math.min(1, a.vol + dt / this.FADE_SEC);
    }
    if (!a.el || !a.id) return;
    const end = this.file(a.id).end;
    if (end && a.el.currentTime >= end) a.el.currentTime = 0;
    const duck = !this.preview.amb && (Game.overlayName === 'call' || Game.overlayName === 'flashback');
    a.el.volume = Math.min(1, this.level(a.id) * a.vol * (duck ? CONFIG.SOUND_DUCK : 1));
    if (a.el.paused && !document.hidden) this.resumeAmb(false);
  },

  ambElement() {
    const a = this.amb;
    if (!a.el) {
      a.el = new Audio();
      a.el.loop = true;
      a.el.preload = 'auto';
      a.el.muted = !this.enabled;
    }
    return a.el;
  },

  startAmb(id) {
    this.ambElement().src = this.file(id).file;
    this.amb.retryAt = 0;
    this.resumeAmb(false);
  },

  // 처음 누른 순간에 배경 소리 <audio>를 소리 없이 한 번 틀었다가 멈춘다. 그래야 사파리가 나중에 이 <audio>를 틀게 해 준다.
  primeAmb() {
    const first = AMBIENCE.map(x => x.sound).find(id => this.file(id));
    if (!first || this.amb.el) return;
    const el = this.ambElement();
    el.src = this.file(first).file;
    el.muted = true;
    const done = () => {
      if (!this.amb.id) el.pause();
      el.muted = !this.enabled;
    };
    const p = el.play();
    if (p && p.then) p.then(done, done);
    else done();
  },

  // resumeBgm과 같다. now면 막힌 뒤 기다리는 1초를 건너뛴다(사용자가 누른 순간에 부를 때).
  resumeAmb(now) {
    const a = this.amb;
    if (a.pending || (!now && this.now() < a.retryAt)) return;
    a.pending = true;
    const p = a.el.play();
    if (!p || !p.then) {
      a.pending = false;
      return;
    }
    p.then(() => {
      a.pending = false;
    }, e => {
      a.pending = false;
      if (!e || e.name !== 'AbortError') a.retryAt = this.now() + 1;
    });
  },

  // 탭을 비우면 게임과 함께 소리도 멈춘다(PAUSE_WHEN_HIDDEN). 돌아오면 다음 프레임의 update가 배경음악과 배경 소리를 이어서 튼다.
  onVisibility() {
    if (!CONFIG.PAUSE_WHEN_HIDDEN) return;
    if (document.hidden) {
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      if (this.bgmEl && !this.bgmEl.paused) this.bgmEl.pause();
      if (this.amb.el && !this.amb.el.paused) this.amb.el.pause();
    } else if (this.ctx && this.unlocked) {
      this.ctx.resume().catch(() => {});
    }
  },

  // 검사(tools/e2e.js)와 시험 모드가 보는 기록. 파일이 없어도 남긴다.
  record(id, hold) {
    this.history.push({ id, hold, scene: Game.sceneName, t: this.now() });
    if (this.history.length > this.HISTORY_MAX) this.history.shift();
    if (this.test && !hold) this.captions.push({ id, t: this.now() });
  },

  // 시험 모드에서 화면 왼쪽에 적는 줄. 소리 상태, 지금 배경음악, 배경 소리, 이어지는 소리, 방금 난 효과음 순서다.
  captionLines() {
    const now = this.now();
    this.captions = this.captions.filter(c => now - c.t < this.CAPTION_SEC);
    const name = id => id + ' ' + this.def(id).name;
    const lines = [];
    if (!this.enabled) lines.push('소리 꺼짐');
    else if (!this.unlocked) lines.push('처음 누르기 전');
    if (this.bgmWanted) {
      const notes = [];
      if (!this.resolve(this.bgmWanted)) notes.push('파일 없음');
      if (this.bgmWanted === 'b2' && this.hurry()) notes.push('빠르게');
      if (this.ducked()) notes.push('작게');
      lines.push('배경음악 ' + name(this.bgmWanted) + (notes.length ? ' (' + notes.join(', ') + ')' : ''));
    }
    if (this.amb.wanted) lines.push('배경 소리 ' + name(this.amb.wanted) + (this.file(this.amb.wanted) ? '' : ' (파일 없음)'));
    for (const id of Object.keys(this.holds)) lines.push(name(id) + ' (이어서)');
    for (const id of [this.preview.bgm, this.preview.amb, ...Object.keys(this.previewLoops)]) if (id) lines.push(name(id) + ' (개발자 도구)');
    for (const c of this.captions.slice(-4)) lines.push(name(c.id));
    return lines;
  }
};
