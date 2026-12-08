// 효과음의 가장 큰 표본만 눌러 주는 한도기다.
// 딸깍 소리처럼 짧은 소리는 크기에 비해 가장 큰 표본이 커서, 표본이 넘치지 않을 만큼만 키우면 다른 효과음만큼 크게 나지 않는다.
// gain을 곱했을 때 ceil을 넘는 표본이 있으면 그 앞 ATTACK_SEC부터 배수를 줄이고, 지나간 뒤 RELEASE_SEC에 걸쳐 되돌린다.
// 표본을 그 자리에서 고치고 가장 많이 줄인 배수를 돌려준다. gain은 곱하지 않는다(게임이 재생할 때 곱한다).
// 게임(src/sound.js의 prepare)과 소리를 넣는 도구(tools/sound.js)가 이 함수를 함께 써서, 도구가 잰 크기가 게임에서 나는 크기와 같다.
const Limiter = {
  ATTACK_SEC: 0.0015,
  RELEASE_SEC: 0.06,

  apply(chans, gain, ceil, rate) {
    const n = chans.length ? chans[0].length : 0;
    const A = Math.max(1, Math.round(this.ATTACK_SEC * rate));
    // 표본마다 넘치지 않으려면 곱해야 하는 배수
    const need = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (const x of chans) m = Math.max(m, Math.abs(x[i]));
      need[i] = m * gain > ceil ? ceil / (m * gain) : 1;
    }
    // 앞으로 A칸 안에서 가장 작은 배수. 이 값을 쓰면 줄이기가 A칸 먼저 시작된다.
    const env = new Float32Array(n);
    const queue = new Int32Array(n);
    let head = 0, tail = 0;
    for (let i = n - 1; i >= 0; i--) {
      while (tail > head && need[queue[tail - 1]] >= need[i]) tail--;
      queue[tail++] = i;
      while (queue[head] > i + A - 1) head++;
      env[i] = need[queue[head]];
    }
    // 줄일 때는 바로 줄이고, 되돌릴 때는 RELEASE_SEC에 걸쳐 천천히 1로 돌아간다.
    const back = 1 - Math.exp(-1 / (this.RELEASE_SEC * rate));
    let g = 1;
    for (let i = 0; i < n; i++) {
      g = Math.min(env[i], g + (1 - g) * back);
      env[i] = g;
    }
    // 뒤로 A칸의 평균을 내어 배수가 계단처럼 바뀌지 않게 한다. 평균에 드는 값은 모두 이 표본의 배수 이하라서 넘치지 않는다.
    const out = new Float32Array(n);
    let sum = 0, least = 1;
    for (let i = 0; i < n; i++) {
      sum += env[i];
      if (i >= A) sum -= env[i - A];
      out[i] = sum / Math.min(i + 1, A);
      if (out[i] < least) least = out[i];
    }
    for (const x of chans) for (let i = 0; i < n; i++) x[i] *= out[i];
    return least;
  }
};
