/** Whatever is blowing: `Air`, or a part of it. */
export interface Breeze {
  at(x: number, y: number): readonly [number, number];
}

const STILL = [0, 0] as const;

/**
 * Something that hangs: a thread, a ribbon, a tail, a row of flags. A few points a fixed way apart, the first
 * of them tied to something. It falls, it is blown about, and it is always a little behind.
 */
export class Rope {
  /** x and y of each, from where it is tied to its loose end. */
  readonly x: number[];
  readonly y: number[];
  private readonly px: number[];
  private readonly py: number[];

  constructor(
    x: number,
    y: number,
    n: number,
    /** Between one point and the next. */
    private readonly gap: number,
    /** How much of its speed it keeps from one tick to the next: heavy things more than paper. */
    private readonly keep = 0.96
  ) {
    this.x = Array.from({ length: n }, () => x);
    this.y = Array.from({ length: n }, (_, i) => y + i * gap);
    this.px = [...this.x];
    this.py = [...this.y];
  }

  /** One tick. `end`, if the other end is tied as well. */
  step(x: number, y: number, dt: number, air: Breeze | null, gravity = 1500, end?: readonly [number, number]): void {
    // There are a great many of these, and four goes at each of them a tick, so it is written out plainly.
    const { x: xs, y: ys, px, py, gap, keep } = this;
    const n = xs.length;
    const [ax, ay] = air ? air.at(xs[n >> 1], ys[n >> 1]) : STILL;
    const gx = ax * dt * dt;
    const gy = (gravity + ay) * dt * dt;
    for (let i = 1; i < n; i++) {
      const vx = (xs[i] - px[i]) * keep;
      const vy = (ys[i] - py[i]) * keep;
      px[i] = xs[i];
      py[i] = ys[i];
      xs[i] += vx + gx;
      ys[i] += vy + gy;
    }
    px[0] = x;
    py[0] = y;
    for (let k = 0; k < 4; k++) {
      xs[0] = x;
      ys[0] = y;
      if (end) [xs[n - 1], ys[n - 1]] = end;
      for (let i = 1; i < n; i++) {
        const dx = xs[i] - xs[i - 1];
        const dy = ys[i] - ys[i - 1];
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const pull = (d - gap) / d / (i === 1 ? 1 : 2);
        xs[i] -= dx * pull;
        ys[i] -= dy * pull;
        if (i === 1) continue;
        xs[i - 1] += dx * pull;
        ys[i - 1] += dy * pull;
      }
    }
  }

  shift(dx: number, dy: number): void {
    for (let i = 0; i < this.x.length; i++) {
      this.x[i] += dx;
      this.px[i] += dx;
      this.y[i] += dy;
      this.py[i] += dy;
    }
  }

  /** Adds itself to the path, from the tied end, as one smooth line. */
  trace(ctx: CanvasRenderingContext2D): void {
    const n = this.x.length;
    ctx.moveTo(this.x[0], this.y[0]);
    for (let i = 1; i < n - 1; i++)
      ctx.quadraticCurveTo(this.x[i], this.y[i], (this.x[i] + this.x[i + 1]) / 2, (this.y[i] + this.y[i + 1]) / 2);
    ctx.lineTo(this.x[n - 1], this.y[n - 1]);
  }

  /** Which way the loose end is pointing. */
  get lean(): number {
    const n = this.x.length;
    return Math.atan2(this.y[n - 1] - this.y[n - 2], this.x[n - 1] - this.x[n - 2]);
  }
}
