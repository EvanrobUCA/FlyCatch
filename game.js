'use strict';

const area = document.getElementById('area');
const male = document.getElementById('male-wrap');
const overlay = document.getElementById('overlay');
const scoreEl = document.getElementById('score');
const timerEl = document.getElementById('timer');
const playBtn = document.getElementById('playBtn');
const bestEl = document.getElementById('best');

const GAME_DURATION = 30;      // secondes
const MAX_FEMALES = 6;
const SPAWN_MIN = 350;         // ms
const SPAWN_MAX = 700;

let score = 0;
let endTime = 0;
let running = false;
let females = [];
let spawnTimer = null;
let rafId = null;
let lastFrame = 0;

// Position de la souris (proportions de la zone)
const mouse = { x: 0.15, y: 0.45 };

const best = Number(localStorage.getItem('mouches-best') || 0);
bestEl.textContent = best > 0 ? `Record : ${best} 💘` : '';

function areaSize() {
  return { w: area.clientWidth, h: area.clientHeight };
}

// Haut de la corbeille : les femelles volent strictement au-dessus
function flightCeiling() {
  const basket = document.getElementById('basket');
  return basket.offsetTop - 5;
}

function startGame() {
  score = 0;
  scoreEl.textContent = '💘 0';
  timerEl.textContent = GAME_DURATION.toFixed(1) + ' s';
  timerEl.classList.remove('low');
  clearFemales();
  overlay.classList.remove('visible');
  running = true;
  lastFrame = performance.now();
  endTime = lastFrame + GAME_DURATION * 1000;

  mouse.x = 0.15;
  mouse.y = 0.45;

  scheduleSpawn();
  rafId = requestAnimationFrame(loop);
}

function scheduleSpawn() {
  spawnTimer = setTimeout(() => {
    spawnFemale();
    if (running) scheduleSpawn();
  }, rand(SPAWN_MIN, SPAWN_MAX));
}

function endGame() {
  running = false;
  clearTimeout(spawnTimer);
  cancelAnimationFrame(rafId);
  clearFemales();

  if (score > best) {
    localStorage.setItem('mouches-best', score);
  }

  let msg = '';
  if (score >= 20) msg = 'Incroyable ! Un Casanova de la mouche ! 🏆';
  else if (score >= 12) msg = 'Excellent vol ! 🕊️';
  else if (score >= 6) msg = 'Pas mal, la femelle apprécie ! 😄';
  else msg = 'Les mouches ont pris leur revanche… Revanche ! 💪';

  const record = Number(localStorage.getItem('mouches-best') || 0);
  overlay.innerHTML = `
    <div class="card">
      <h1>Temps écoulé !</h1>
      <div id="finalScore">${score} 💘</div>
      <p class="intro">${msg}</p>
      <p id="best">Record : ${record} 💘</p>
      <button id="playBtn">Rejouer</button>
    </div>`;
  overlay.classList.add('visible');
  document.getElementById('playBtn').addEventListener('click', startGame);
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function spawnFemale() {
  if (!running || females.length >= MAX_FEMALES) return;

  const s = areaSize();
  const floor = flightCeiling();
  const el = document.createElement('img');
  el.src = 'femelle.png';
  el.className = 'femelle';
  el.draggable = false;
  el.alt = 'femelle';

  const f = {
    el,
    x: 0,
    y: 0,
    vx: (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 2.6),
    vy: (Math.random() < 0.5 ? -1 : 1) * rand(0.8, 2.0),
    t: 0,
  };
  females.push(f);
  area.appendChild(el);
  f.w = el.offsetWidth;
  f.h = el.offsetHeight;
  f.x = rand(0, Math.max(0, s.w - f.w));
  f.y = rand(60, Math.max(70, floor - f.h));

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    catchFemale(f);
  });
}

function catchFemale(f) {
  if (!running || f.caught) return;
  f.caught = true;
  score++;
  scoreEl.textContent = `💘 ${score}`;

  const rect = f.el.getBoundingClientRect();
  const areaRect = area.getBoundingClientRect();
  const heart = document.createElement('div');
  heart.className = 'heart-pop';
  heart.textContent = '💘';
  heart.style.left = (rect.left - areaRect.left + rect.width / 2) + 'px';
  heart.style.top = (rect.top - areaRect.top) + 'px';
  area.appendChild(heart);
  setTimeout(() => heart.remove(), 650);

  f.el.classList.add('caught');
  setTimeout(() => f.el.remove(), 350);
  females = females.filter((x) => x !== f);
}

function clearFemales() {
  females.forEach((f) => f.el.remove());
  females = [];
}

function loop(now) {
  if (!running) return;
  const dt = Math.min(50, now - lastFrame) / 16.7; // normalisé ~60fps
  lastFrame = now;

  const timeLeft = Math.max(0, (endTime - now) / 1000);
  timerEl.textContent = timeLeft.toFixed(1) + ' s';
  timerEl.classList.toggle('low', timeLeft <= 5);
  if (timeLeft <= 0) {
    endGame();
    return;
  }

  const s = areaSize();
  const floor = flightCeiling();

  // Le mâle est centré exactement au point de la souris
  const mw = male.offsetWidth;
  const mh = male.offsetHeight;
  const mx = Math.max(0, Math.min(s.w - mw, mouse.x * s.w - mw / 2));
  const my = Math.max(0, Math.min(s.h - mh, mouse.y * s.h - mh / 2));
  male.style.transform = `translate(${mx}px, ${my}px)`;

  // Les femelles volent en zigzag au-dessus de la corbeille
  for (const f of females) {
    f.t += dt;
    if (f.t > rand(40, 90)) { // change de cap de temps en temps
      f.t = 0;
      f.vx += rand(-1, 1) * 0.6;
      f.vy += rand(-1, 1) * 0.6;
      f.vx = Math.max(-3.2, Math.min(3.2, f.vx));
      f.vy = Math.max(-2.6, Math.min(2.6, f.vy));
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.x < 0) { f.x = 0; f.vx = Math.abs(f.vx); }
    if (f.x > s.w - f.w) { f.x = s.w - f.w; f.vx = -Math.abs(f.vx); }
    if (f.y < 56) { f.y = 56; f.vy = Math.abs(f.vy); }
    if (f.y > floor - f.h) { f.y = floor - f.h; f.vy = -Math.abs(f.vy); }

    f.el.style.transform = `translate(${f.x}px, ${f.y}px) rotate(${f.vx * 6}deg)`;
  }

  rafId = requestAnimationFrame(loop);
}

// --- Entrées ---
function updateMouse(e) {
  const rect = area.getBoundingClientRect();
  mouse.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  mouse.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
}
area.addEventListener('pointermove', updateMouse);
area.addEventListener('pointerdown', updateMouse);

playBtn.addEventListener('click', startGame);
