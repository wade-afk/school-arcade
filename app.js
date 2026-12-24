{
const G = window.GAMES, $ = id => document.getElementById(id);
const load = () => { try { return JSON.parse(localStorage.getItem('arcade-recent')) || []; } catch { return []; } };
const fresh = g => g.later && Date.now() - new Date(g.date + 'T00:00') < 14 * 864e5;

function tile(g) {
  const a = document.createElement('a'), b = document.createElement('b');
  a.className = 'tile'; a.href = 'play.html?g=' + g.id; a.title = g.title;
  if (g.img) { const i = new Image(); i.src = g.img; i.alt = ''; a.append(i); }
  b.textContent = g.title; a.append(b);
  if (fresh(g)) { const n = document.createElement('i'); n.textContent = '새 게임'; a.append(n); }
  preview(a, g);
  return a;
}

// 크기가 다른 타일을 빈칸 없이 채우는 배치를 찾는다
function pack(sizes, cols) {
  const used = new Set(), spots = []; let rows = 0;
  for (const [s, h] of sizes) for (let k = 0, done = false; !done; k++) {
    const x = k % cols, y = Math.floor(k / cols); if (x + s > cols) continue;
    const cells = []; for (let i = 0; i < s; i++) for (let j = 0; j < h; j++) cells.push(`${x + i},${y + j}`);
    if (cells.some(c => used.has(c))) continue;
    cells.forEach(c => used.add(c)); spots.push([x, y, s, h]); rows = Math.max(rows, y + h); done = true;
  }
  return { spots, gaps: rows * cols - used.size };
}
// "크게" 게임은 2칸, 나머지는 1칸. 순서를 무작위로 섞어 보고 빈칸이 가장 적은 배치를 쓴다
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 칸 수가 딱 떨어지지 않으면 남는 1~3칸을 "아무거나 하기" 타일로 채운다
function layout(items, choices, filler) {
  const area = items.reduce((n, g) => n + (g.big ? 4 : 1), 0), left = c => (c - area % c) % c;
  const cols = choices.reduce((a, b) => left(b) < left(a) ? b : a), spare = left(cols);
  if (filler && spare && spare <= 3) items = [...items, { any: spare }];
  let best;
  for (let t = 0; t < 400 && best?.gaps !== 0; t++) {
    const order = shuffle(items), p = pack(order.map(g => g.any ? [g.any, 1] : g.big ? [2, 2] : [1, 1]), cols);
    if (!best || p.gaps < best.gaps) best = { ...p, order, cols };
  }
  return best;
}

// 마우스를 올리면(휴대폰은 큰 타일이 화면에 들어오면) 실제 플레이 영상을 한 번에 하나만 재생한다
let live, wait;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || navigator.connection?.saveData;
function stop() {
  clearTimeout(wait);
  if (!live) return;
  const v = live; live = null;
  v.classList.remove('on'); v.pause(); setTimeout(() => v.remove(), 260);
}
function play(a, src) {
  stop();
  const v = document.createElement('video');
  v.muted = v.loop = v.playsInline = true; v.setAttribute('aria-hidden', 'true'); v.src = src;
  v.addEventListener('playing', () => v === live && v.classList.add('on'));
  live = v; a.append(v); v.play().catch(() => {});
}
function preview(a, g) {
  if (!g.video || calm) return;
  const start = () => { clearTimeout(wait); wait = setTimeout(() => play(a, g.video), 120); };
  a.addEventListener('pointerenter', e => e.pointerType === 'mouse' && start());
  a.addEventListener('pointerleave', e => e.pointerType === 'mouse' && stop());
  a.addEventListener('focus', () => a.matches(':focus-visible') && start()); a.addEventListener('blur', stop);
}
document.addEventListener('visibilitychange', () => document.hidden && stop());
addEventListener('pagehide', stop);

if ($('grid')) {
  let tag = '전체', band = '';
  const inView = new Set(), seen = matchMedia('(hover:none)').matches && !calm ? new IntersectionObserver(l => {
    l.forEach(e => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target));
    if (live && inView.has(live.parentNode)) return;
    const next = [...inView].find(a => a.isConnected);
    if (next) play(next, next.dataset.video); else stop();
  }, { threshold: .9 }) : null;
  const count = {}; G.forEach(g => g.tags.forEach(t => count[t] = (count[t] || 0) + 1));
  const width = () => innerWidth < 900 ? '4' : innerWidth < 1200 ? '8,7,6' : '8,9,7';
  const lucky = e => { e.preventDefault(); location.href = 'play.html?g=' + G[Math.floor(Math.random() * G.length)].id; };
  const anyTile = () => {
    const a = document.createElement('a'), b = document.createElement('b');
    a.className = 'any'; a.href = '#grid'; a.onclick = lucky; b.textContent = '아무거나 하기';
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 2h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Zm1.500 3.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm4.500 4.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm4.500 4.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg>';
    a.append(b); return a;
  };
  const draw = () => {
    band = width();
    const q = $('find').value.trim().toLowerCase();
    const all = tag === '전체' && !q; // 첫 화면에서는 학생 게임만 모자이크에, 공개 게임은 아래 구역에 둔다
    $('open').hidden = !(all && G.some(g => g.open));
    const items = G.filter(g => !(all && g.open) && (tag === '전체' || g.tags.includes(tag)) && (g.title + g.tags.join()).toLowerCase().includes(q));
    $('none').hidden = items.length > 0;
    const grid = $('grid'); grid.replaceChildren();
    if (!items.length) return;
    const p = layout(items, band.split(',').map(Number), all); grid.style.gridTemplateColumns = `repeat(${p.cols},minmax(0,1fr))`; seen?.disconnect(); inView.clear(); stop();
    const place = (el, [x, y, s, h]) => { el.style.gridArea = `${y + 1}/${x + 1}/span ${h}/span ${s}`; if (h > 1) el.classList.add('m'); grid.append(el); };
    p.order.forEach((g, i) => { const a = g.any ? anyTile() : tile(g); place(a, p.spots[i]); if (g.big && g.video) { a.dataset.video = g.video; seen?.observe(a); } });
  };
  for (const t of ['전체', ...Object.keys(count).sort((a, b) => count[b] - count[a])]) {
    const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-pressed', t === tag);
    b.onclick = () => { tag = t; for (const x of $('tags').children) x.setAttribute('aria-pressed', x === b); draw(); };
    $('tags').append(b);
  }
  $('find').oninput = draw; $('any').onclick = lucky; addEventListener('resize', () => width() !== band && draw()); draw();
  $('openRow').replaceChildren(...G.filter(g => g.open).map(tile));
  const showRecent = () => {
    const r = load().map(id => G.find(g => g.id === id)).filter(Boolean);
    $('recent').hidden = !r.length; $('recentRow').replaceChildren(...r.map(tile));
  };
  // 새로고침하면 최근에 한 게임을 비운다(게임을 하고 돌아올 때는 남는다)
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') try { localStorage.removeItem('arcade-recent'); } catch {}
  showRecent(); addEventListener('pageshow', showRecent);
}

if ($('stage')) {
  const g = G.find(x => x.id === new URLSearchParams(location.search).get('g'));
  if (g) {
    document.title = g.title + ' | ' + document.title;
    $('title').textContent = g.title; $('text').textContent = g.text;
    $('by').textContent = g.by ? '만든 사람: ' + g.by : '';
    if (g.keys) { const s = document.createElement('strong'); s.textContent = '조작'; $('keys').append(s, g.keys); }
    $('note').textContent = g.note; $('note').hidden = !g.note;
    $('kb').hidden = !(g.kb && matchMedia('(hover:none)').matches);
    try { localStorage.setItem('arcade-recent', JSON.stringify([g.id, ...load().filter(x => x !== g.id)].slice(0, 8))); } catch {}
    const start = () => {
      const f = document.createElement('iframe');
      f.title = g.title; f.src = g.src;
      f.allow = 'autoplay; fullscreen; gamepad; microphone' + (g.src.startsWith('https:') ? ' ' + new URL(g.src).origin : '');
      f.onload = () => {
        f.focus();
        try { // 방향키와 Space가 바깥 페이지를 스크롤하지 않게 한다
          f.contentWindow.addEventListener('keydown', e => {
            if (/^(Arrow|Page)|^ $/.test(e.key) && !e.target.closest?.('input,textarea,select,button,a,[contenteditable]')) e.preventDefault();
          });
        } catch {}
      };
      $('stage').replaceChildren(f);
    };
    start(); $('again').onclick = start;
    // 마우스가 게임 위에 있는 동안은 방향키를 눌러도 페이지가 움직이지 않게 고정한다
    if (matchMedia('(hover:hover)').matches) {
      const lock = on => document.documentElement.classList.toggle('locked', on);
      lock(true);
      $('stage').addEventListener('pointerenter', () => lock(true));
      document.addEventListener('pointerover', e => { if (!$('stage').contains(e.target)) lock(false); });
      document.addEventListener('focusin', e => { if (!$('stage').contains(e.target)) lock(false); });
      addEventListener('keydown', e => { if (/^(Arrow| $)/.test(e.key) && document.activeElement === document.body) e.preventDefault(); });
    }
    $('full').onclick = () => $('stage').requestFullscreen?.().then(() => $('stage').firstChild.focus());
    if (!document.fullscreenEnabled) $('full').hidden = true;
  } else { $('again').hidden = $('full').hidden = true; $('stage').hidden = true; }
  const others = G.filter(x => x !== g), rank = x => g ? x.tags.filter(t => g.tags.includes(t)).length : 0;
  $('more').replaceChildren(...others.sort((a, b) => rank(b) - rank(a)).slice(0, 6).map(tile));
}
}
