// tools/sound.js가 만든 파일이다. 손으로 고치지 않는다.
// sound/에 넣은 소리 파일 목록. start는 앞의 무음을 건너뛸 초, gain은 소리 크기를 맞추는 배수, sec는 길이(초)다.
// end가 있는 배경음악은 그 초에 이르면 처음으로 돌아가 끝의 무음을 건너뛴다.
// 비어 있으면 게임은 소리를 내지 않고 소리 단추도 숨긴다.
const SOUND_FILES = {
  b1: { file: 'sound/b1.mp3', start: 0, gain: 0.97, sec: 140.86 },
  b2: { file: 'sound/b2.mp3', start: 0, gain: 0.78, sec: 165.31 },
  b3: { file: 'sound/b3.mp3', start: 0, gain: 0.68, sec: 151.79, end: 149.91 },
  b4: { file: 'sound/b4.mp3', start: 0, gain: 1.35, sec: 118.7 },
  b5: { file: 'sound/b5.mp3', start: 0, gain: 4.37, sec: 67.9 },
  s2: { file: 'sound/s2.mp3', start: 0.016, gain: 0.54, sec: 0.48 },
  s4: { file: 'sound/s4.mp3', start: 0.082, gain: 1.68, sec: 1.32 },
  s6: { file: 'sound/s6.mp3', start: 0.013, gain: 0.98, sec: 1.22 },
  s10: { file: 'sound/s10.mp3', start: 0.964, gain: 5.75, sec: 2 },
  s11: { file: 'sound/s11.mp3', start: 0, gain: 0.37, sec: 1.49 },
  s15: { file: 'sound/s15.mp3', start: 0.103, gain: 0.51, sec: 1.06 }
};
