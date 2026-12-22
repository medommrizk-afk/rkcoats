{
  const P = window.RK_PRODUCT;
  const root = document.documentElement;
  const N = P.frames, Q = N / 4, PER = P.per, COLS = P.cols;
  const viewer = document.getElementById('viewer');
  const cv = document.getElementById('spin');
  const ctx = cv.getContext('2d', {alpha: false});
  const still = document.getElementById('still');
  const loadBox = viewer.querySelector('.load'), bar = loadBox.querySelector('b');
  const arrows = [...viewer.querySelectorAll('.arw')];
  const degBtns = [...viewer.querySelectorAll('.deg button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  cv.width = P.w; cv.height = P.h;
  ctx.imageSmoothingQuality = 'high';

  const sets = {};
  const loadSet = (k, prog) => {
    if (sets[k]) return sets[k];
    let got = 0;
    const imgs = new Array(P.sheets);
    sets[k] = Promise.all(imgs.fill(0).map((_, s) => new Promise(res => {
      const im = new Image();
      im.decoding = 'async';
      const done = () => { got++; if (prog) prog(got / P.sheets); res(); };
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).then(done, done);
      im.onerror = done;
      im.src = P.path + k + '-s' + s + '.jpg?v=2';
      imgs[s] = im;
    }))).then(() => imgs);
    return sets[k];
  };

  let cur = null, pos = 0;
  const cell = (imgs, i, alpha) => {
    const s = (i / PER) | 0, k = i % PER;
    ctx.globalAlpha = alpha;
    ctx.drawImage(imgs[s], (k % COLS) * P.w, ((k / COLS) | 0) * P.h, P.w, P.h, 0, 0, P.w, P.h);
  };
  const render = () => {
    if (!cur) return;
    const p = ((pos % N) + N) % N, a = Math.floor(p), f = p - a;
    cell(cur, a, 1);
    if (f > 0.02) cell(cur, (a + 1) % N, f);
    ctx.globalAlpha = 1;
  };

  // smooth motion: eased tween for arrows, damped follow for dragging
  let mode = 'rest', from = 0, to = 0, t0 = 0, dur = 0, dragTo = 0, raf = 0;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const loop = now => {
    if (mode === 'tween') {
      const t = Math.min(1, (now - t0) / dur);
      pos = from + (to - from) * ease(t);
      if (t >= 1) { pos = to; mode = 'rest'; mark(); }
    } else if (mode === 'drag' || mode === 'settle') {
      pos += (dragTo - pos) * .22;
      if (mode === 'settle' && Math.abs(dragTo - pos) < .01) { pos = dragTo; mode = 'rest'; mark(); }
    }
    render();
    raf = mode === 'rest' ? 0 : requestAnimationFrame(loop);
    if (mode === 'rest') liveSync();
  };
  const kick = () => { liveOff(); if (!raf) raf = requestAnimationFrame(loop); };
  const tween = target => {
    if (!cur) return;
    from = pos; to = target; t0 = performance.now();
    dur = Math.max(600, 1600 * Math.abs(to - from) / Q);
    mode = 'tween'; kick();
  };
  const mark = () => { const q = ((Math.round(pos / Q) % 4) + 4) % 4; degBtns.forEach((b, k) => b.classList.toggle('on', k === q)); };
  const turn = d => tween(Math.round((mode === 'tween' ? to : pos) / Q) * Q + d * Q);
  arrows.forEach(a => a.addEventListener('click', () => turn(+a.dataset.d)));
  degBtns.forEach((b, k) => b.addEventListener('click', () => {
    const base = Math.round(pos / Q); let diff = ((k - base) % 4 + 4) % 4; if (diff === 3) diff = -1;
    tween((base + diff) * Q);
  }));
  viewer.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { turn(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { turn(-1); e.preventDefault(); }
  });
  let dx0 = null, dp0 = 0;
  cv.addEventListener('pointerdown', e => { if (!cur) return; dx0 = e.clientX; dp0 = pos; dragTo = pos; mode = 'drag'; cv.setPointerCapture(e.pointerId); kick(); });
  cv.addEventListener('pointermove', e => { if (dx0 === null) return; dragTo = dp0 + (e.clientX - dx0) / cv.clientWidth * N * .7; });
  const endDrag = () => { if (dx0 === null) return; dx0 = null; dragTo = Math.round(dragTo / Q) * Q; mode = 'settle'; kick(); };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);


  // "live look": a short loop of the model breathing and shifting weight, shown while resting on the front view.
  // Its first frame is spin frame 0, so it hands over to the 360 spin without a jump.
  const live = document.getElementById('live');
  let liveKey = null, liveSeen = true;
  const liveOff = () => {
    if (!live) return;
    live.classList.remove('on');
    clearTimeout(live._t);
    live._t = setTimeout(() => { if (!live.classList.contains('on')) { live.pause(); try { live.currentTime = 0; } catch (e) {} } }, 200);
  };
  function liveSync() {
    if (!live || !P.live || !cur || !liveSeen || mode !== 'rest') return liveOff();
    const front = Math.abs((((pos % N) + N) % N)) < .01 || Math.abs((((pos % N) + N) % N) - N) < .01;
    if (!front) return liveOff();
    if (liveKey === color.k && !live.paused && live.classList.contains('on')) return;
    if (liveKey !== color.k) { liveKey = color.k; live.src = P.live + color.k + '.mp4?v=2'; live.preload = 'auto'; }
    clearTimeout(live._t);
    const show = () => { if (mode === 'rest') live.classList.add('on'); };
    try { live.currentTime = 0; } catch (e) {}
    const pr = window.rkPlay ? rkPlay(live) : live.play();
    if (pr && pr.then) pr.then(() => { if (live.requestVideoFrameCallback) live.requestVideoFrameCallback(show); else setTimeout(show, 60); }, () => {});
  }
  if (live && 'IntersectionObserver' in window) new IntersectionObserver(es => { liveSeen = es[0].isIntersecting; liveSeen ? liveSync() : liveOff(); }).observe(viewer);
  document.addEventListener('visibilitychange', () => document.hidden ? liveOff() : liveSync());

  const showLoad = v => { loadBox.hidden = !v; if (v) bar.style.width = '0'; };
  const useColour = async k => {
    if (!sets[k]) showLoad(true);
    const imgs = await loadSet(k, f => { bar.style.width = (f * 100) + '%'; });
    if (color.k !== k) return;
    cur = imgs; render(); liveKey = null; liveOff(); setTimeout(liveSync, 220);
    cv.hidden = false; still.hidden = true;
    arrows.forEach(a => a.disabled = false); viewer.classList.add('ready');
    setTimeout(() => showLoad(false), 300);
  };

  const ar = () => root.lang === 'ar';
  const cname = document.getElementById('c-name'), sname = document.getElementById('s-name');
  const sw = document.getElementById('sw');
  sw.innerHTML = P.colors.map((c, k) => `<button type="button" data-k="${k}" aria-label="${c.en}" title="${c.ar} · ${c.en}"><i style="background:${c.hex}"></i></button>`).join('');
  const swBtns = [...sw.children];
  let color = P.colors[0];
  const setColor = k => {
    color = P.colors[k];
    swBtns.forEach((b, j) => { b.classList.toggle('on', j === k); b.setAttribute('aria-pressed', j === k); });
    cname.textContent = ar() ? color.ar : color.en;
    useColour(color.k);
    order();
  };
  swBtns.forEach(b => b.addEventListener('click', () => setColor(+b.dataset.k)));

  const sz = document.getElementById('sz'), meas = document.getElementById('meas');
  const S = P.sizes;
  sz.innerHTML = S.order.map(s => `<button type="button" data-s="${s}">${s}</button>`).join('');
  const szBtns = [...sz.children];
  let size = null;
  const setSize = s => {
    size = s;
    szBtns.forEach(b => { b.classList.toggle('on', b.dataset.s === s); b.setAttribute('aria-pressed', b.dataset.s === s); });
    sname.textContent = s;
    const row = S.rows[s];
    meas.innerHTML = S.cols.map(c => `<div><small>${ar() ? c.ar : c.en}</small><b>${row[c.k]} <span>cm</span></b></div>`).join('');
    order();
  };
  szBtns.forEach(b => b.addEventListener('click', () => setSize(b.dataset.s)));

  const qIn = document.getElementById('qty');
  let qty = 1;
  const setQty = n => { qty = Math.max(1, Math.min(999, parseInt(n, 10) || 1)); if (qIn) qIn.value = qty; order(); };
  document.querySelectorAll('.qty button').forEach(b => b.addEventListener('click', () => setQty(qty + (+b.dataset.d))));
  if (qIn) qIn.addEventListener('change', () => setQty(qIn.value));

  // the order link reopens this page with the same colour, size and quantity selected
  const base = /(^|\.)rkcoats\.com$/.test(location.hostname) ? location.protocol + '//' + location.host : 'https://rkcoats.com';
  const link = () => base + '/' + P.id + '.html?c=' + encodeURIComponent(color.k) + (size ? '&s=' + encodeURIComponent(size) : '') + '&q=' + qty;
  const wa = document.getElementById('wa');
  function order() {
    const a = ar();
    const lines = a
      ? ['السلام عليكم، أبغى أطلب من RK Coats:', '', 'المنتج: ' + P.ar, 'اللون: ' + color.ar, 'المقاس: ' + (size || 'لم أحدد بعد'), 'الكمية: ' + qty, '', 'رابط الطلب: ' + link()]
      : ['Hello, I would like to order from RK Coats:', '', 'Product: ' + P.en, 'Colour: ' + color.en, 'Size: ' + (size || 'Not chosen yet'), 'Quantity: ' + qty, '', 'Order link: ' + link()];
    wa.href = 'https://wa.me/966508061505?text=' + encodeURIComponent(lines.join('\n'));
  }
  document.addEventListener('rk:lang', () => { cname.textContent = ar() ? color.ar : color.en; if (size) setSize(size); order(); });
  const qs = new URLSearchParams(location.search);
  const ci = P.colors.findIndex(c => c.k === qs.get('c'));
  setColor(ci >= 0 ? ci : 0);
  setSize(S.order.includes(qs.get('s')) ? qs.get('s') : S.def);
  setQty(qs.get('q') || 1);
}
