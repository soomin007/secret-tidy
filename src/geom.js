// 화면 좌표의 다각형 계산과 안내용 도형(점선 화살표, 손 표시)을 모은다.
// 다각형은 점 { x, y }의 배열이고, 윤곽은 볼록 다각형의 목록이다. 방 전체의 구역 판정과 검사 도구의 겹침 검사가 쓴다.
// 계산 함수는 p5를 부르지 않아서 tools/check.js가 브라우저 없이 그대로 쓴다. 그리는 함수만 p5를 쓴다.

const Geom = {
  rectPoly(r) {
    return [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
  },

  // 다각형 여러 개를 감싸는 사각형
  bbox(polys) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const poly of polys) {
      for (const q of poly) {
        x0 = Math.min(x0, q.x);
        y0 = Math.min(y0, q.y);
        x1 = Math.max(x1, q.x);
        y1 = Math.max(y1, q.y);
      }
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  },

  // 점이 다각형 안(경계 포함)에 있는지. 볼록하지 않아도 되고, 같은 꼭짓점이 겹쳐 있어도 된다.
  inPoly(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (this.segDist(p, a, b) < 1e-6) return true;
      if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  },

  segDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  },

  // 볼록 다각형 두 개 사이의 거리. 서로 닿거나 겹치면 0 이하(겹치면 -1)를 돌려준다.
  // 분리축으로 겹침을 먼저 보고, 떨어져 있으면 꼭짓점과 변 사이 거리의 최솟값을 잰다.
  gap(a, b) {
    for (const poly of [a, b]) {
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i];
        const q = poly[(i + 1) % poly.length];
        const nx = q.y - p.y;
        const ny = p.x - q.x;
        if (nx === 0 && ny === 0) continue;
        const proj = list => list.map(r => r.x * nx + r.y * ny);
        const pa = proj(a);
        const pb = proj(b);
        if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) {
          let d = Infinity;
          for (const [s, t] of [[a, b], [b, a]]) {
            for (const r of s) {
              for (let k = 0; k < t.length; k++) d = Math.min(d, this.segDist(r, t[k], t[(k + 1) % t.length]));
            }
          }
          return d;
        }
      }
    }
    return -1;
  },

  // 윤곽(볼록 다각형 목록) 두 개 사이의 거리
  outlineGap(A, B) {
    let d = Infinity;
    for (const a of A) for (const b of B) d = Math.min(d, this.gap(a, b));
    return d;
  },

  // ---------- 그리기(p5) ----------

  poly(pts) {
    beginShape();
    for (const q of pts) vertex(q.x, q.y);
    endShape(CLOSE);
  },

  // 점선 화살표. 끝에 열린 세모 촉을 단다.
  drawArrow(a, b, opts = {}) {
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const head = opts.head || 12;
    push();
    noFill();
    stroke(...(opts.color || UI.COLOR.line));
    strokeWeight(opts.weight || 2.5);
    drawingContext.setLineDash(opts.solid ? [] : [9, 7]);
    line(a.x, a.y, b.x - Math.cos(ang) * 4, b.y - Math.sin(ang) * 4);
    drawingContext.setLineDash([]);
    line(b.x, b.y, b.x - Math.cos(ang - 0.5) * head, b.y - Math.sin(ang - 0.5) * head);
    line(b.x, b.y, b.x - Math.cos(ang + 0.5) * head, b.y - Math.sin(ang + 0.5) * head);
    pop();
  },

  // 손 표시. (x, y)는 집게손가락 끝이고, s는 크기 배율, alpha는 0~1의 불투명도다.
  // 게임 방법 안내와 청소 시범(SceneZone.drawDemo)이 함께 쓴다.
  drawHand(x, y, s = 1, alpha = 1) {
    const pts = [
      [0, 0], [6, 0], [6, 14], [10, 12], [14, 13], [18, 15], [22, 17], [22, 30], [19, 38], [3, 38], [-4, 26], [-8, 19],
      [-6, 16], [-2, 18], [0, 21]
    ];
    push();
    translate(x - 3 * s, y);
    scale(s);
    fill(255, 253, 248, 255 * alpha);
    stroke(...UI.COLOR.line, 255 * alpha);
    strokeWeight(1.8 / s);
    beginShape();
    for (const [px, py] of pts) vertex(px, py);
    endShape(CLOSE);
    line(6, 14, 6, 20);
    line(10, 12, 10, 20);
    line(14, 13, 14, 20);
    pop();
  }
};
