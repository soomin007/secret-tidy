// tools/sound.js가 만든 파일이다. 손으로 고치지 않는다.
// sound/에 넣은 소리 파일 목록. start는 앞의 무음을 건너뛸 초, gain은 소리 크기를 맞추는 배수, sec는 길이(초)다.
// loud는 크기를 맞추기 전에 잰 크기(LUFS)다. 효과음은 가장 큰 순간 크기, 배경음악과 배경 소리는 통합 크기이고, tools/check.js가 이것으로 게임 안 크기를 비교한다.
// limit이 있는 효과음은 gain을 곱하면 가장 큰 표본이 limit을 넘으므로, 게임이 한도기(src/limiter.js)로 그 표본을 눌러 둔다. 이런 효과음의 loud는 한도기를 건 뒤의 크기다.
// end가 있는 배경음악과 배경 소리는 그 초에 이르면 처음으로 돌아가 끝의 무음을 건너뛴다.
// 비어 있으면 게임은 소리를 내지 않고 소리 단추도 숨긴다.
const SOUND_FILES = {
  b1: { file: 'sound/b1.mp3', start: 0, gain: 0.99, sec: 140.86, loud: -15.2 },
  b2: { file: 'sound/b2.mp3', start: 0, gain: 0.77, sec: 165.31, loud: -13.1 },
  b3: { file: 'sound/b3.mp3', start: 0, gain: 0.64, sec: 151.79, loud: -11.5, end: 149.91 },
  b4: { file: 'sound/b4.mp3', start: 0, gain: 1.41, sec: 118.7, loud: -18.3 },
  b5: { file: 'sound/b5.mp3', start: 0, gain: 4.18, sec: 67.9, loud: -27.7 },
  s1: { file: 'sound/s1.mp3', start: 0.049, gain: 3.19, sec: 1.36, loud: -27.6 },
  s2: { file: 'sound/s2.mp3', start: 0.016, gain: 0.54, sec: 0.48, loud: -12.1 },
  s3: { file: 'sound/s3.mp3', start: 0.31, gain: 1, sec: 1.18, loud: -17.5, limit: 0.95 },
  s4: { file: 'sound/s4.mp3', start: 0.082, gain: 1.54, sec: 1.32, loud: -21.2 },
  s5: { file: 'sound/s5.mp3', start: 0.065, gain: 2.21, sec: 0.31, loud: -24.4, limit: 0.95 },
  s6: { file: 'sound/s6.mp3', start: 0.103, gain: 1.13, sec: 1.06, loud: -18.5 },
  s7: { file: 'sound/s7.mp3', start: 0, gain: 0.81, sec: 1.02, loud: -15.6 },
  s8: { file: 'sound/s8.mp3', start: 0.092, gain: 2.35, sec: 19.03, loud: -24.9 },
  s9: { file: 'sound/s9.mp3', start: 0.199, gain: 1.47, sec: 3.03, loud: -20.9 },
  s10: { file: 'sound/s10.mp3', start: 0.964, gain: 3.04, sec: 2, loud: -27.2 },
  s11: { file: 'sound/s11.mp3', start: 0, gain: 0.28, sec: 1.49, loud: -6.5 },
  s13: { file: 'sound/s13.mp3', start: 0, gain: 2.37, sec: 1.19, loud: -25 },
  s14: { file: 'sound/s14.mp3', start: 0.036, gain: 0.6, sec: 1.3, loud: -13.1 },
  s15: { file: 'sound/s15.mp3', start: 0.103, gain: 1.13, sec: 1.06, loud: -18.5 },
  s16: { file: 'sound/s16.mp3', start: 0.102, gain: 0.54, sec: 1.28, loud: -12.1 },
  s17: { file: 'sound/s17.mp3', start: 0.106, gain: 3.77, sec: 0.77, loud: -29, limit: 0.95 },
  s18: { file: 'sound/s18.mp3', start: 0.031, gain: 0.9, sec: 1.04, loud: -16.6 },
  s19: { file: 'sound/s19.mp3', start: 0.222, gain: 0.4, sec: 1.28, loud: -9.6 },
  s20: { file: 'sound/s20.mp3', start: 0.052, gain: 3.53, sec: 0.57, loud: -31.2, limit: 0.95 },
  s21: { file: 'sound/s21.mp3', start: 0.013, gain: 0.87, sec: 1.22, loud: -16.3 },
  s22: { file: 'sound/s22.mp3', start: 0.02, gain: 1.77, sec: 5.18, loud: -22.4, limit: 0.95 },
  s23: { file: 'sound/s23.mp3', start: 0.202, gain: 1.93, sec: 16.61, loud: -24.9, limit: 0.95 },
  s24: { file: 'sound/s24.mp3', start: 0.116, gain: 3.28, sec: 1.02, loud: -27.8, limit: 0.95 },
  s25: { file: 'sound/s25.mp3', start: 0.018, gain: 2.59, sec: 0.7, loud: -25.8 },
  s26: { file: 'sound/s26.mp3', start: 0.136, gain: 1.54, sec: 4.87, loud: -21.3 },
  a1: { file: 'sound/a1.mp3', start: 0, gain: 4.88, sec: 7.29, loud: -29.1, end: 6.65 },
  a2: { file: 'sound/a2.mp3', start: 0, gain: 5.76, sec: 150.58, loud: -30.5 }
};
