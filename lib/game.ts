export type GameStatus = "idle" | "running" | "paused" | "gameOver";

export type ObstacleKind = "snowman" | "gift";

export interface GameCallbacks {
  onScore?: (score: number) => void;
  onBest?: (best: number) => void;
  onStateChange?: (state: GameStatus) => void;
  onBonus?: () => void;
}

interface Reindeer {
  x: number;
  y: number;
  width: number;
  height: number;
  velocityY: number;
  jumping: boolean;
}

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  kind: ObstacleKind;
  counted: boolean;
  clearedAirborne: boolean;
}

const STORAGE_KEY = "reindeer-run-best";

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private status: GameStatus = "idle";
  private callbacks: GameCallbacks;
  private width = 960;
  private height = 540;
  private groundY = this.height * 0.82;
  private reindeer: Reindeer = {
    x: this.width * 0.18,
    y: this.groundY - 60,
    width: 72,
    height: 52,
    velocityY: 0,
    jumping: false,
  };
  private gravity = 1400;
  private jumpForce = 560;
  private baseSpeed = 260;
  private spawnTimer = 1.4;
  private obstacles: Obstacle[] = [];
  private score = 0;
  private best = 0;
  private lastTimestamp: number | null = null;
  private animationId: number | null = null;
  private timeElapsed = 0;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks = {}) {
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas context not available");
    }

    this.canvas = canvas;
    this.ctx = context;
    this.callbacks = callbacks;

    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      this.best = stored ? Number(stored) || 0 : 0;
      this.dpr = window.devicePixelRatio || 1;
    }

    this.resize(canvas.clientWidth || this.width, canvas.clientHeight || this.height);
    this.dispatchState();
    this.dispatchBest();
  }

  getState() {
    return this.status;
  }

  getBest() {
    return this.best;
  }

  start() {
    this.score = 0;
    this.timeElapsed = 0;
    this.obstacles = [];
    this.reindeer.velocityY = 0;
    this.reindeer.jumping = false;
    this.reindeer.y = this.groundY - this.reindeer.height;
    this.lastTimestamp = null;
    this.spawnTimer = 0.8;
    this.setState("running");
    this.loop(performance.now());
  }

  pause() {
    if (this.status !== "running") return;
    this.setState("paused");
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }

  resume() {
    if (this.status !== "paused") return;
    this.lastTimestamp = null;
    this.setState("running");
    this.loop(performance.now());
  }

  triggerJump() {
    if (this.status === "idle" || this.status === "gameOver") {
      this.start();
    }

    if (this.status === "paused") {
      this.resume();
    }

    if (this.status !== "running") return;

    if (this.reindeer.jumping) return;
    this.reindeer.velocityY = -this.jumpForce;
    this.reindeer.jumping = true;
  }

  resize(width: number, height: number) {
    const safeWidth = Math.max(320, width || this.width);
    const safeHeight = Math.max(180, height || this.height);
    const ratioX = safeWidth / this.width;
    const ratioY = safeHeight / this.height;

    this.width = safeWidth;
    this.height = safeHeight;
    this.groundY = this.height * 0.82;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const groundOffset = this.groundY - (this.reindeer.y + this.reindeer.height);
    this.reindeer.width = this.width * 0.085;
    this.reindeer.height = this.reindeer.width * 0.65;
    this.reindeer.x = this.width * 0.18;
    const scaledOffset = groundOffset * ratioY;
    this.reindeer.y = this.groundY - this.reindeer.height - scaledOffset;

    this.obstacles = this.obstacles.map((ob) => {
      const sizeScale = ob.kind === "snowman" ? 1 : 0.7;
      const baseHeight = this.height * 0.22 * sizeScale;
      const baseWidth = baseHeight * (ob.kind === "gift" ? 0.9 : 0.65);
      const y = this.groundY - baseHeight;
      return {
        ...ob,
        x: ob.x * ratioX,
        y,
        width: baseWidth,
        height: baseHeight,
      };
    });
  }

  private setState(state: GameStatus) {
    this.status = state;
    this.dispatchState();
  }

  private loop = (timestamp: number) => {
    if (this.status !== "running") return;

    if (this.lastTimestamp == null) {
      this.lastTimestamp = timestamp;
    }

    const delta = Math.min(0.04, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;

    this.update(delta);
    this.draw();

    this.animationId = requestAnimationFrame(this.loop);
  };

  private update(delta: number) {
    this.timeElapsed += delta;
    const difficulty = 1 + Math.min(1.6, this.timeElapsed * 0.08);
    const speed = this.baseSpeed * difficulty;
    this.spawnTimer -= delta;

    this.score += delta * 25 * difficulty;
    this.dispatchScore();

    this.reindeer.velocityY += this.gravity * delta;
    this.reindeer.y += this.reindeer.velocityY * delta;

    if (this.reindeer.y + this.reindeer.height >= this.groundY) {
      this.reindeer.y = this.groundY - this.reindeer.height;
      this.reindeer.velocityY = 0;
      this.reindeer.jumping = false;
    }

    if (this.spawnTimer <= 0) {
      this.spawnObstacle(speed);
      const next = 1.35 / difficulty;
      this.spawnTimer = Math.max(0.55, next + Math.random() * 0.4);
    }

    this.obstacles = this.obstacles.filter((ob) => ob.x + ob.width > 0);

    for (const ob of this.obstacles) {
      ob.x -= ob.speed * delta;

      if (!ob.counted && ob.x + ob.width < this.reindeer.x) {
        ob.counted = true;
        const airborne = this.reindeer.y + this.reindeer.height < this.groundY - 6;
        ob.clearedAirborne = airborne;
        if (airborne) {
          this.score += 30;
          this.dispatchScore();
          this.callbacks.onBonus?.();
        }
      }

      if (this.isColliding(this.reindeer, ob)) {
        this.gameOver();
        return;
      }
    }
  }

  private draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.drawBackground();
    this.drawGround();
    this.drawReindeer();
    this.drawObstacles();
  }

  private drawBackground() {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, "#17344a");
    gradient.addColorStop(0.5, "#0f2432");
    gradient.addColorStop(1, "#0a1a24");
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);

    this.ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 30; i++) {
      const x = ((i * 123) % this.width) + (i % 2 === 0 ? this.timeElapsed * 10 : 0);
      const y = (i * 37) % (this.height * 0.6);
      const size = (i % 5) + 1;
      this.ctx.beginPath();
      this.ctx.arc(x % this.width, y, size * 0.6, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  private drawGround() {
    this.ctx.fillStyle = "#0d2b33";
    this.ctx.fillRect(0, this.groundY, this.width, this.height - this.groundY);

    this.ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < this.width; i += 24) {
      this.ctx.fillRect(i, this.groundY - 6, 16, 3);
    }
  }

  private drawReindeer() {
    const { x, y, width, height, jumping, velocityY } = this.reindeer;
    const bodyRadius = height * 0.35;
    const legOffset = Math.sin(this.timeElapsed * 10) * 6 * (jumping ? 0.3 : 1);

    this.ctx.save();
    this.ctx.translate(x, y);

    const bodyGradient = this.ctx.createLinearGradient(0, 0, 0, height);
    bodyGradient.addColorStop(0, "#f4e3c4");
    bodyGradient.addColorStop(1, "#d7b888");
    this.ctx.fillStyle = bodyGradient;
    this.ctx.strokeStyle = "#b68a52";
    this.ctx.lineWidth = 2;

    this.drawRoundedRect(0, height * 0.25, width, height * 0.65, height * 0.2);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.arc(width * 0.72, height * 0.3, bodyRadius, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = "#1f2f3a";
    this.ctx.beginPath();
    this.ctx.arc(width * 0.82, height * 0.28, height * 0.07, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = "#e65b5b";
    this.ctx.beginPath();
    this.ctx.arc(width * 0.92, height * 0.42, height * 0.08, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = "#1f2f3a";
    this.ctx.fillRect(width * 0.08 + legOffset, height * 0.75, height * 0.08, height * 0.25);
    this.ctx.fillRect(width * 0.26 - legOffset, height * 0.75, height * 0.08, height * 0.25);

    this.ctx.fillStyle = "#ac8b64";
    this.ctx.beginPath();
    this.ctx.moveTo(width * 0.35, height * 0.15);
    this.ctx.lineTo(width * 0.38, 0 - velocityY * 0.01);
    this.ctx.lineTo(width * 0.42, height * 0.14);
    this.ctx.lineTo(width * 0.46, 0 - velocityY * 0.015);
    this.ctx.lineTo(width * 0.5, height * 0.12);
    this.ctx.fill();

    this.ctx.restore();
  }

  private drawRoundedRect(x: number, y: number, width: number, height: number, radius: number) {
    const r = Math.min(radius, width / 2, height / 2);
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.lineTo(x + width - r, y);
    this.ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    this.ctx.lineTo(x + width, y + height - r);
    this.ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    this.ctx.lineTo(x + r, y + height);
    this.ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    this.ctx.lineTo(x, y + r);
    this.ctx.quadraticCurveTo(x, y, x + r, y);
    this.ctx.closePath();
  }

  private drawObstacles() {
    for (const ob of this.obstacles) {
      this.ctx.save();
      this.ctx.translate(ob.x, ob.y);
      if (ob.kind === "snowman") {
        const baseR = ob.width * 0.4;
        const midR = baseR * 0.7;
        const headR = midR * 0.7;
        this.ctx.fillStyle = "#f6f7fb";
        this.ctx.beginPath();
        this.ctx.arc(ob.width / 2, ob.height - baseR, baseR, 0, Math.PI * 2);
        this.ctx.arc(ob.width / 2, ob.height - baseR * 2, midR, 0, Math.PI * 2);
        this.ctx.arc(ob.width / 2, ob.height - baseR * 2 - midR * 1.2, headR, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.fillStyle = "#d9534f";
        this.ctx.fillRect(ob.width / 2 - headR, ob.height - baseR * 2 - midR * 1.2 - headR * 0.8, headR * 2, headR * 0.45);
      } else {
        const gradient = this.ctx.createLinearGradient(0, 0, ob.width, ob.height);
        gradient.addColorStop(0, "#f6d365");
        gradient.addColorStop(1, "#fda085");
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, ob.height * 0.2, ob.width, ob.height * 0.8);
        this.ctx.fillStyle = "#e65b5b";
        this.ctx.fillRect(ob.width * 0.45, 0, ob.width * 0.12, ob.height);
        this.ctx.fillRect(0, ob.height * 0.55, ob.width, ob.height * 0.12);
      }
      this.ctx.restore();
    }
  }

  private spawnObstacle(speed: number) {
    const kind: ObstacleKind = Math.random() > 0.4 ? "snowman" : "gift";
    const sizeScale = kind === "snowman" ? 1 : 0.8;
    const height = this.height * 0.22 * sizeScale;
    const width = height * (kind === "gift" ? 0.9 : 0.65);
    const y = this.groundY - height;

    this.obstacles.push({
      x: this.width + width,
      y,
      width,
      height,
      speed: speed + Math.random() * 60,
      kind,
      counted: false,
      clearedAirborne: false,
    });
  }

  private isColliding(reindeer: Reindeer, obstacle: Obstacle) {
    return (
      reindeer.x < obstacle.x + obstacle.width * 0.85 &&
      reindeer.x + reindeer.width * 0.9 > obstacle.x &&
      reindeer.y < obstacle.y + obstacle.height * 0.9 &&
      reindeer.y + reindeer.height > obstacle.y + obstacle.height * 0.25
    );
  }

  private gameOver() {
    this.setState("gameOver");
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    const roundedScore = Math.floor(this.score);
    this.score = roundedScore;
    this.dispatchScore();
    if (roundedScore > this.best) {
      this.best = roundedScore;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, String(this.best));
      }
      this.dispatchBest();
    }
  }

  private dispatchScore() {
    this.callbacks.onScore?.(Math.floor(this.score));
  }

  private dispatchBest() {
    this.callbacks.onBest?.(this.best);
  }

  private dispatchState() {
    this.callbacks.onStateChange?.(this.status);
  }
}
