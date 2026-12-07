// 대사 창의 타자기 효과다. 대사 한 줄의 글자를 CONFIG.TYPE_CPS 빠르기(1초에 나오는 글자 수, 공백 포함)로 하나씩 보여 준다.
// 문장 끝 부호(. ? ! …) 뒤에서는 TYPE_PAUSE_END초, 쉼표 뒤에서는 TYPE_PAUSE_COMMA초를 더 쉰다. 부호 뒤에 빈칸이 올 때만 쉬므로
// 숫자 속 마침표(2025.05.14)에서는 쉬지 않고, 부호가 이어지면(?” …") 마지막 부호 뒤에서 한 번만 쉰다.
// 줄이 나오는 중에 누르면 그 줄을 한 번에 다 보여 주고(skip), 다 나온 뒤에 누른 것만 장면이 다음 줄로 넘긴다.
// 대사 창(UI.drawDialogue)이 그릴 때마다 see(line)를 부르고, 말한 사람이나 글이 앞 줄과 다르면 처음부터 센다.
// 대사를 띄우는 장면과 창은 들어올 때 reset()을 불러, 같은 줄을 다시 보여 줄 때도 처음부터 나오게 한다.
// 오프닝에서 [이전]으로 돌아간 줄과 이미 본 줄은 showWhole()로 한 번에 보여 준다.

const Typer = {
  END: '.?!…',
  CLOSE: '"”’\')',
  key: null,      // 지금 줄의 말한 사람과 글
  chars: [],      // 지금 줄의 글자. 서로게이트 쌍도 한 글자로 센다
  times: [],      // 글자마다 나타나는 시각(초). 첫 글자는 0초다
  t: 0,           // 이 줄을 보여 준 지 흐른 시간(초)

  reset() {
    this.key = null;
    this.chars = [];
    this.times = [];
    this.t = 0;
  },

  // sketch.js가 매 프레임 게임 시간(dt)을 넘긴다. 탭이 가려지거나 디버그 키 P로 멈추면 0이 들어와 대사도 멈춘다.
  update(dt) {
    this.t += dt;
  },

  // 대사 창이 그릴 줄을 알린다. 앞 줄과 다르면 처음부터 센다.
  // 게임 안내 줄(line.strong, 엔딩의 '놓친 물건')과 TYPE_CPS가 0일 때는 한 번에 다 나온다.
  see(line) {
    const key = (line.speaker || '') + '\n' + line.text;
    if (key === this.key) return;
    this.key = key;
    this.chars = Array.from(line.text);
    this.times = line.strong || !(CONFIG.TYPE_CPS > 0) ? this.chars.map(() => 0) : this.schedule(this.chars);
    this.t = 0;
  },

  // 줄을 처음부터 다 보여 준다. 이미 본 줄을 다시 띄울 때 쓴다.
  showWhole(line) {
    this.see(line);
    this.skip();
  },

  // 글자마다 나타나는 시각을 센다.
  schedule(chars) {
    const step = 1 / CONFIG.TYPE_CPS;
    const times = [];
    let t = 0;
    for (let i = 0; i < chars.length; i++) {
      times.push(t);
      t += step + this.pauseAfter(chars, i);
    }
    return times;
  },

  // i번째 글자 뒤에 더 쉴 시간(초)
  pauseAfter(chars, i) {
    const next = chars[i + 1];
    if (next !== ' ' && next !== '\n') return 0;
    let k = i;
    while (k > 0 && this.CLOSE.includes(chars[k])) k--;
    if (this.END.includes(chars[k])) return CONFIG.TYPE_PAUSE_END;
    if (chars[k] === ',') return CONFIG.TYPE_PAUSE_COMMA;
    return 0;
  },

  // 지금 보이는 글자 수
  shown() {
    let n = 0;
    while (n < this.times.length && this.times[n] <= this.t) n++;
    return n;
  },

  // 줄이 아직 나오는 중인지
  busy() {
    return this.times.length > 0 && this.t < this.times[this.times.length - 1];
  },

  // 나오는 중이면 줄을 한 번에 다 보여 주고 true를 돌려준다. 이미 다 나왔으면 아무것도 하지 않고 false를 돌려준다.
  skip() {
    if (!this.busy()) return false;
    this.t = this.times[this.times.length - 1];
    return true;
  },

  // 글(text)을 줄로 나눈 lines에서 지금 보이는 만큼만 남긴다.
  // 줄을 나누는 자리는 다 나온 글을 기준으로 정해 두므로, 글자가 늘어나는 동안 낱말이 다음 줄로 옮겨 가지 않는다.
  visibleLines(text, lines) {
    const units = this.chars.slice(0, this.shown()).join('').length;
    let pos = 0;
    return lines.map(ln => {
      const at = text.indexOf(ln, pos);
      const start = at < 0 ? pos : at;
      pos = start + ln.length;
      return ln.slice(0, Math.max(0, units - start));
    });
  }
};
