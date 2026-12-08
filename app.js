"use strict";

const canvas = document.querySelector("#canvas");
const ctx = canvas.getContext("2d");
const demo = document.querySelector("#demo");
const amount = document.querySelector("#amount");
const pause = document.querySelector("#pause");
const parameter = document.querySelector("#parameter");
const help = document.querySelector("#help");
const { width, height } = canvas;
const columns = 48;
const rows = 20;
const metadata = {
  noise: ["دامنه", "نقطهٔ روشن از میان نمونه‌های هموارشده عبور می‌کند."],
  spring: ["سختی", "روی بوم کلیک کن تا تکیه‌گاه فنر جابه‌جا شود."],
  particles: ["نرخ تولید", "روی بوم کلیک کن تا محل تولید ذرات عوض شود."],
  life: ["سرعت", "برای ویرایش سلول‌ها شبیه‌سازی را متوقف کن. بازنشانی شبکه را خالی می‌کند."],
  tree: ["زاویه", "زاویهٔ انشعاب را تغییر بده و شکل شاخه‌ها را مقایسه کن."],
};

let samples;
let state;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;

function syncPause() {
  pause.textContent = paused ? "ادامه" : "توقف";
  pause.setAttribute("aria-pressed", String(paused));
}

function reset(seedGrid = false) {
  samples = Array.from({ length: 64 }, () => Math.random() * 2 - 1);
  state = {
    time: 0,
    spring: { x: width / 2 + 95, target: width / 2, velocity: 0 },
    emitter: { x: width / 2, y: height * 0.72 },
    particles: [],
    budget: 0,
    grid: Array.from({ length: columns * rows }, () => seedGrid && Math.random() < 0.25),
  };
  [parameter.textContent, help.textContent] = metadata[demo.value];
}

function point(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function noise(x) {
  const index = Math.floor(x);
  const fraction = x - index;
  const weight = fraction * fraction * (3 - 2 * fraction);
  const a = samples[index % samples.length];
  const b = samples[(index + 1) % samples.length];
  return a + (b - a) * weight;
}

function drawNoise(intensity) {
  const base = state.time * 0.85;
  const yAt = x => height / 2 + intensity * 140 * noise(base + x / 100);
  ctx.beginPath();
  for (let x = 0; x <= width; x += 3) {
    if (x === 0) ctx.moveTo(x, yAt(x));
    else ctx.lineTo(x, yAt(x));
  }
  ctx.stroke();
  point(width / 2, yAt(width / 2), 7, "#f5d894");
}

function drawSpring(intensity, dt) {
  const spring = state.spring;
  const force = -(10 + intensity * 65) * (spring.x - spring.target) - 3.4 * spring.velocity;
  spring.velocity += force * dt;
  spring.x += spring.velocity * dt;
  ctx.beginPath();
  ctx.moveTo(spring.target, height / 2);
  ctx.lineTo(spring.x, height / 2);
  ctx.stroke();
  point(spring.target, height / 2, 4, "#a7ebc7");
  point(spring.x, height / 2, 12, "#f5d894");
}

function drawParticles(intensity, dt) {
  state.budget += intensity * 180 * dt;
  while (state.budget >= 1) {
    state.budget -= 1;
    state.particles.push({
      ...state.emitter,
      vx: (Math.random() - 0.5) * 90,
      vy: -30 - Math.random() * 75,
      age: 0,
      life: 0.55 + Math.random() * 1.5,
    });
  }
  state.particles = state.particles.filter(p => p.age + dt < p.life);
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    point(p.x, p.y, 3, `rgba(167,235,199,${1 - p.age / p.life})`);
  }
  point(state.emitter.x, state.emitter.y, 4, "#f5d894");
}

function cellIndex(x, y) {
  return ((y + rows) % rows) * columns + ((x + columns) % columns);
}

function drawLife(intensity, dt) {
  const step = 1 / (1 + intensity * 14);
  state.budget += dt;
  if (state.budget >= step) {
    state.budget %= step;
    state.grid = state.grid.map((alive, index) => {
      const x = index % columns;
      const y = Math.floor(index / columns);
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) count += Number(state.grid[cellIndex(x + dx, y + dy)]);
        }
      }
      return count === 3 || (alive && count === 2);
    });
  }
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  for (const [index, alive] of state.grid.entries()) {
    ctx.fillStyle = alive ? "#a7ebc7" : "#1d2b2a";
    ctx.fillRect((index % columns) * cellWidth, Math.floor(index / columns) * cellHeight, cellWidth - 1, cellHeight - 1);
  }
}

function branch(length, depth, angle) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -length);
  ctx.stroke();
  if (depth === 0) return;
  for (const direction of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -length);
    ctx.rotate(direction * angle);
    branch(length * 0.69, depth - 1, angle);
    ctx.restore();
  }
}

function drawTree(intensity) {
  ctx.save();
  ctx.translate(width / 2, height - 14);
  branch(92, 7, 0.1 + intensity * 1.12);
  ctx.restore();
}

const render = { noise: drawNoise, spring: drawSpring, particles: drawParticles, life: drawLife, tree: drawTree };

canvas.addEventListener("click", event => {
  const box = canvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(width - 1, (event.clientX - box.left) * width / box.width));
  const y = Math.max(0, Math.min(height - 1, (event.clientY - box.top) * height / box.height));
  if (demo.value === "spring") state.spring.target = x;
  if (demo.value === "particles") state.emitter = { x, y };
  if (demo.value === "life") {
    const index = cellIndex(Math.floor(x * columns / width), Math.floor(y * rows / height));
    state.grid[index] = !state.grid[index];
  }
});
demo.addEventListener("change", () => reset(true));
document.querySelector("#reset").addEventListener("click", () => reset());
pause.addEventListener("click", () => {
  paused = !paused;
  syncPause();
});

reset(true);
syncPause();
let previous;
function frame(now) {
  const dt = paused || previous === undefined ? 0 : Math.min((now - previous) / 1000, 1 / 30);
  previous = now;
  state.time += dt;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#a7ebc7";
  ctx.lineWidth = 2;
  render[demo.value](Number(amount.value) / 100, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
