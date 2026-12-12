// 얼룩 닦기의 판정을 계산하는 순수 함수 모음이다. 이불은 2026-12-12부터 누를 때마다 접혀서 따로 판정할 손짓이 없다.
// p5 함수를 쓰지 않고 숫자만 주고받으므로 브라우저 밖에서도 그대로 시험할 수 있다.

const Gestures = {
  // 얼룩: 판정 격자(grid)에서 손 둘레의 원(반지름 radius)이 prev에서 cur까지 지나간 칸을 지우고, 새로 지운 칸 수를 돌려준다.
  // grid는 { x, y, cell(한 칸의 논리 px), cols, rows, on(얼룩이 있는 칸 1), off(지운 칸 1) }이다. 칸 가운데가 원 안에 들면 지운다.
  wipeCells(grid, prev, cur, radius) {
    const col = x => Math.floor((x - grid.x) / grid.cell);
    const row = y => Math.floor((y - grid.y) / grid.cell);
    const c0 = Math.max(0, col(Math.min(prev.x, cur.x) - radius));
    const c1 = Math.min(grid.cols - 1, col(Math.max(prev.x, cur.x) + radius));
    const r0 = Math.max(0, row(Math.min(prev.y, cur.y) - radius));
    const r1 = Math.min(grid.rows - 1, row(Math.max(prev.y, cur.y) + radius));
    let n = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * grid.cols + c;
        if (!grid.on[i] || grid.off[i]) continue;
        const p = { x: grid.x + (c + 0.5) * grid.cell, y: grid.y + (r + 0.5) * grid.cell };
        if (Geom.segDist(p, prev, cur) <= radius) {
          grid.off[i] = 1;
          n += 1;
        }
      }
    }
    return n;
  }
};
