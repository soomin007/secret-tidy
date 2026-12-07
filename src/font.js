// 게임 글자에 쓰는 글꼴을 불러온다. 글꼴은 마포구가 만든 마포다카포(손글씨, 굵기 하나)다.
// 마포구 글꼴은 라이선스가 파일을 고치거나 다시 배포하는 것을 막는다. 그래서 저장소에 글꼴 파일을 넣지 않고,
// 눈누가 웹 글꼴로 내주는 주소에서 받는다. 받지 못하거나 TIMEOUT_MS가 지나면 기기의 기본 고딕으로 그린다.
// 받은 글꼴은 제때 받았을 때만 문서에 더한다. 늦게 온 글꼴이 게임 도중에 글자 모양을 바꾸지 않게 하려는 것이다.
// 글꼴에 없는 글자(★, ♥)는 브라우저가 FALLBACK 글꼴로 그린다.

const GameFont = {
  FAMILY: 'MapoDacapo',
  URL: 'https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/MapoDacapoA.woff',
  FALLBACK: 'sans-serif',
  TIMEOUT_MS: 10000,
  // 굵기가 하나뿐인 글꼴이라, 이 글꼴이 모든 굵기를 맡는다고 알려 브라우저가 굵은 글씨를 흉내 내지 않게 한다.
  // textStyle(BOLD)로 쓴 글자도 글꼴 본래 굵기로 나온다.
  WEIGHT_RANGE: '100 900',

  // idle, loading, loaded, failed
  state: 'idle',

  // setup()이 한 번 부른다. 불러오는 동안과 받지 못했을 때는 family()의 뒤쪽 글꼴로 그려진다.
  load() {
    if (typeof FontFace === 'undefined' || !document.fonts) {
      this.state = 'failed';
      return;
    }
    this.state = 'loading';
    const face = new FontFace(this.FAMILY, 'url(' + this.URL + ") format('woff')", { weight: this.WEIGHT_RANGE });
    const timer = setTimeout(() => {
      if (this.state === 'loading') this.state = 'failed';
    }, this.TIMEOUT_MS);
    face.load().then(() => {
      clearTimeout(timer);
      if (this.state !== 'loading') return;
      document.fonts.add(face);
      this.state = 'loaded';
    }, () => {
      clearTimeout(timer);
      if (this.state === 'loading') this.state = 'failed';
    });
  },

  // 받았든 못 받았든 기다림이 끝났는지. 못 받았으면 기본 글꼴로 시작한다.
  settled() {
    return this.state === 'loaded' || this.state === 'failed';
  },

  // textFont()에 넘기는 글꼴 이름 줄
  family() {
    return this.FAMILY + ', ' + this.FALLBACK;
  }
};
