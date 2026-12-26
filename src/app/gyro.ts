import { Quat, Vec3 } from 'playcanvas';
import type { GyroControls, MoveMode } from '../ui/api.ts';

const DEG = Math.PI / 180;

/** A turn of the phone moves the view once. At the wheel the angle from the resting position holds the turn. */
export class Motion {
  yaw = 0; pitch = 0; right = 0; level = false;
  sensitivity = 1;
  private readonly pose = new Quat();
  private readonly reference = new Quat();
  private readonly turn = new Quat();
  private readonly before = new Vec3();
  private readonly after = new Vec3();
  private angle = NaN;
  private mode: MoveMode | null = null;

  play(mode: MoveMode | null): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.reset();
  }

  reset(): void {
    this.angle = NaN;
    this.yaw = this.pitch = this.right = 0;
    this.level = false;
  }

  recenter(): void {
    this.reference.copy(this.pose);
    this.yaw = this.pitch = this.right = 0;
    this.level = this.mode === 'walk' || this.mode === 'fly';
  }

  sample(alpha: number, beta: number, gamma: number, angle: number): void {
    if (!this.mode || this.mode === 'tour') return;
    // DeviceOrientation uses intrinsic Z, X', Y'' rotations. Express the result in the axes of the glass.
    const q = this.pose, d = this.turn;
    q.setFromAxisAngle(Vec3.BACK, alpha)
      .mul(d.setFromAxisAngle(Vec3.RIGHT, beta))
      .mul(d.setFromAxisAngle(Vec3.UP, gamma))
      .mul(d.setFromAxisAngle(Vec3.BACK, -angle));
    if (angle !== this.angle) {
      this.reset();
      this.angle = angle;
      this.reference.copy(q);
      return;
    }
    d.invert(this.reference).mul(q);
    if (d.w < 0) d.mulScalar(-1); // shortest turn, including across north
    if (this.mode === 'drive') {
      // Clockwise as seen by the driver. Leave 3° of play, with full lock at 30°.
      const roll = -2 * Math.atan2(d.z, d.w) / DEG;
      this.right = Math.sign(roll) * Math.min(1, Math.max(0, (Math.abs(roll) - 3) * this.sensitivity / 27));
    } else {
      // Track where the back camera points. Turning through a full circle must bring the city
      // back to the same place even when the phone is held at a comfortable incline.
      const a = this.reference.transformVector(Vec3.FORWARD, this.before);
      const b = q.transformVector(Vec3.FORWARD, this.after);
      this.reference.copy(q);
      if (d.w < Math.cos(30 * DEG)) return; // a sensor reset, over 60° in one reading
      if (Math.max(Math.abs(a.z), Math.abs(b.z)) < 0.96) {
        this.yaw += Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * this.sensitivity;
        this.pitch += (Math.asin(b.z) - Math.asin(a.z)) * this.sensitivity;
      } else {
        // Almost straight up or down, a heading is unstable. Follow the screen axes there.
        this.yaw += 2 * Math.atan2(d.y, d.w) * this.sensitivity;
        this.pitch += 2 * Math.atan2(d.x, d.w) * this.sensitivity;
      }
    }
  }
}

/** No sensor access until the switch is tapped. A permission grant alone doesn't mean readings are available. */
export class Gyroscope extends Motion implements GyroControls {
  status: GyroControls['status'] = 'off';
  private session?: AbortController;

  async enable(on: boolean): Promise<void> {
    this.session?.abort();
    this.reset();
    this.status = 'off';
    if (!on) return;
    const sensor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> };
    if (!window.isSecureContext || !sensor) { this.status = 'unavailable'; return; }
    this.status = 'waiting';
    const session = this.session = new AbortController(), { signal } = session;
    if (sensor.requestPermission) {
      let answer: PermissionState;
      try { answer = await sensor.requestPermission(); } catch { answer = 'denied'; }
      if (signal.aborted) return;
      if (answer !== 'granted') { this.status = 'denied'; return; }
    }
    const timeout = window.setTimeout(() => { session.abort(); this.status = 'unavailable'; }, 5000);
    signal.addEventListener('abort', () => clearTimeout(timeout));
    let blurred = false;
    window.addEventListener('blur', () => { blurred = true; this.reset(); }, { signal });
    window.addEventListener('focus', () => { blurred = false; this.reset(); }, { signal });
    screen.orientation?.addEventListener('change', () => this.reset(), { signal });
    document.addEventListener('visibilitychange', () => this.reset(), { signal });
    window.addEventListener('deviceorientation', ({ alpha, beta, gamma }) => {
      if (alpha === null || beta === null || gamma === null || !Number.isFinite(alpha + beta + gamma)) return;
      if (this.status === 'waiting') { clearTimeout(timeout); this.status = 'on'; }
      if (!blurred && !document.hidden) this.sample(alpha, beta, gamma, screen.orientation?.angle ?? window.orientation ?? 0);
    }, { signal });
  }
}
