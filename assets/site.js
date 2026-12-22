// Safari-safe autoplay: force muted/inline, retry when data arrives, and fall back to the first tap or click if the browser still blocks it (e.g. Low Power Mode)
window.rkPlay = (() => {
  const waiting = new Set();
  const kick = () => waiting.forEach(v => { const p = v.play(); if (p && p.then) p.then(() => waiting.delete(v), () => {}); });
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(e => addEventListener(e, kick, {passive: true}));
  return v => {
    if (!v) return Promise.resolve();
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    const p = v.play();
    if (!p || !p.then) return Promise.resolve();
    return p.then(() => { waiting.delete(v); }, () => {
      waiting.add(v);
      v.addEventListener('canplay', () => { const q = v.play(); if (q && q.catch) q.then(() => waiting.delete(v), () => {}); }, {once: true});
      throw new Error('blocked');
    });
  };
})();
{
  const root = document.documentElement;
  const langBtn = document.getElementById('lang');
  const setLang = l => {
    root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr';
    langBtn.textContent = l === 'ar' ? 'EN' : 'ع';
    try { localStorage.setItem('rk-lang', l); } catch (e) {}
    document.dispatchEvent(new CustomEvent('rk:lang', {detail: l}));
  };
  let saved = null;
  try { saved = localStorage.getItem('rk-lang'); } catch (e) {}
  setLang(saved === 'en' ? 'en' : 'ar');
  langBtn.addEventListener('click', () => setLang(root.lang === 'ar' ? 'en' : 'ar'));

  const menu = document.getElementById('menu'), burger = document.getElementById('burger');
  burger.addEventListener('click', () => { const o = menu.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });

  const esc = v => String(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const arrow = '<svg aria-hidden="true"><use href="#i-arrow"/></svg>';

  const tick = document.getElementById('tick');
  if (tick) {
    const words = ['Lab Coats', 'Scrubs', 'Jackets', 'Saudi Brand', 'From Jeddah to the World'];
    const flw = '<svg viewBox="-50 -50 100 100"><g fill="#ef4b42"><use href="#petals"/></g></svg>';
    const once = words.map(w => `<span>${w}${flw}</span>`).join('');
    tick.innerHTML = once + once;
  }

  document.querySelectorAll('[data-pgrid]').forEach(grid => {
    const skip = grid.dataset.skip || '';
    const list = window.RK_PRODUCTS.filter(p => p.id !== skip).slice(0, +grid.dataset.limit || 99);
    grid.innerHTML = list.map(p => `
      <a class="pcard" href="${p.id}.html">
        <div class="pic">
          <span class="tag"><span class="ar">${esc(p.forAr)}</span><span class="en">${esc(p.forEn)}</span></span>
          <img src="${p.card}" alt="${esc(p.en)}" loading="lazy">${p.live ? `<video class="lv" data-src="${p.live}" muted playsinline loop preload="none" aria-hidden="true"></video>` : ''}<img class="b" src="${p.cardB}" alt="" loading="lazy">
          <span class="go"><span class="ar">عرض المنتج</span><span class="en">View product</span>${arrow}</span>
        </div>
        <div class="meta"><h3><span class="ar">${esc(p.ar)}</span><span class="en">${esc(p.en)}</span></h3></div>
        <div class="dots" aria-hidden="true">${p.colors.map(c => `<i style="background:${c.hex}"></i>`).join('')}</div>
        <p><span class="ar">${esc(p.shortAr)}</span><span class="en">${esc(p.shortEn)}</span></p>
      </a>`).join('');
  });

  // product cards: "live look" loops play only while on screen
  const lvs = [...document.querySelectorAll('.pcard video.lv')];
  if (lvs.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src) { v.src = v.dataset.src; v.addEventListener('playing', () => v.classList.add('on'), {once: true}); }
        rkPlay(v).catch(() => {});
      } else v.pause();
    }), {rootMargin: '120px'});
    lvs.forEach(v => io.observe(v));
  }

  const track = document.getElementById('track');
  if (track) {
    const look = ['walk','coat-full','set-burgundy','top-white','jacket','burgundy-front','top-black-back','scrubs-white-full','coat','top-black'];
    const row = look.map(n => `<img src="img/${n}.jpg" alt="" loading="lazy">`).join('');
    track.innerHTML = row + row;
  }

  // marquees run on measured pixel distances: WebKit freezes a CSS translateX(-50%) when the row
  // was empty or narrower at animation start (content filled by JS, fonts and images arriving late)
  const marquee = (el, speed, hoverEl) => {
    if (!el) return;
    let anim = null, t = 0;
    const start = () => {
      const w = el.scrollWidth / 2;
      if (w < 50) return;
      let frac = 0;
      if (anim) { const d = anim.effect.getTiming().duration; frac = ((anim.currentTime || 0) % d) / d; anim.cancel(); }
      el.style.animation = 'none';
      const dur = w / speed * 1000;
      anim = el.animate([{transform: 'translateX(0)'}, {transform: 'translateX(' + (-w) + 'px)'}], {duration: dur, iterations: Infinity});
      anim.currentTime = frac * dur;
    };
    const soon = () => { clearTimeout(t); t = setTimeout(start, 120); };
    start();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
    addEventListener('load', soon); addEventListener('resize', soon);
    el.querySelectorAll('img').forEach(i => { if (!i.complete) i.addEventListener('load', soon); });
    if (hoverEl) { hoverEl.addEventListener('mouseenter', () => anim && anim.pause()); hoverEl.addEventListener('mouseleave', () => anim && anim.play()); }
  };
  marquee(document.getElementById('tick'), 45);
  marquee(document.getElementById('track'), 40, document.querySelector('.look'));

  const fgrid = document.getElementById('fgrid');
  if (fgrid) {
    const ic = {
      comfort:'<path d="M4 15c3-1 5-4 8-4s5 3 8 4M4 19h16M7 11V7a5 5 0 0 1 10 0v4"/>',
      look:'<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
      pocket:'<path d="M5 6h14v8a7 7 0 0 1-14 0zM5 10h14M10 3v5"/>',
      sizes:'<path d="M3 17l14-14 4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2"/>',
      chat:'<path d="M4 20l1.3-4.1A8 8 0 1 1 8.4 19z"/><path d="M9 11h6M9 14h4"/>',
      detail:'<path d="M14 4l6 6M4 20l9.5-9.5M17 3l4 4-3 3-4-4z"/>'
    };
    const feats = [
      ['comfort','راحة طوال الدوام','All-shift comfort','قطع خفيفة تتحرك معك من بداية المناوبة لنهايتها.','Light pieces that move with you from the start of a shift to the end.'],
      ['look','مظهر احترافي','A professional look','قصّات مدروسة تعطيك حضورًا أنيقًا أمام مرضاك وزملائك.','Considered cuts that give you a polished presence with patients and colleagues.'],
      ['pocket','جيوب عملية','Practical pockets','مساحة لأدواتك وقلمك وجوالك، كلها في متناول يدك.','Room for your tools, pen and phone, all within reach.'],
      ['sizes','مقاسات متعددة','A range of sizes','مقاسات للرجال والنساء من XS إلى 3XL.',"Men's and women's sizes from XS to 3XL."],
      ['chat','طلب سهل ومباشر','Easy, direct ordering','راسلنا على واتساب ونرتب طلبك معك بدون تعقيد.','Message us on WhatsApp and we will sort out your order with you, no hassle.'],
      ['detail','اهتمام بالتفاصيل','Attention to detail','نهتم بالخياطة والتشطيب في كل قطعة نقدمها.','We care about the stitching and finish of every piece we make.']
    ];
    fgrid.innerHTML = feats.map(f => `
      <div class="feat"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[f[0]]}</svg></div>
      <h3><span class="ar">${f[1]}</span><span class="en">${f[2]}</span></h3><p><span class="ar">${f[3]}</span><span class="en">${f[4]}</span></p></div>`).join('');
  }

  const form = document.getElementById('order');
  if (form) {
    const sel = document.getElementById('f-product');
    const fill = () => {
      const ar = root.lang === 'ar', cur = sel.value;
      sel.innerHTML = `<option value="">${ar ? 'اختر المنتج' : 'Choose a product'}</option>` +
        window.RK_PRODUCTS.map(p => `<option value="${p.id}">${esc(ar ? p.ar : p.en)}</option>`).join('');
      sel.value = cur;
    };
    fill(); document.addEventListener('rk:lang', fill);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = id => document.getElementById(id).value.trim();
      const p = window.RK_PRODUCTS.find(x => x.id === v('f-product'));
      const isAr = root.lang === 'ar';
      const L = isAr ? {hi: 'السلام عليكم، عندي طلب من موقع RK Coats:', name: 'الاسم: ', prod: 'المنتج: ', size: 'المقاس: ', qty: 'الكمية: ', link: 'رابط المنتج: '}
                  : {hi: 'Hello, I have an order from the RK Coats website:', name: 'Name: ', prod: 'Product: ', size: 'Size: ', qty: 'Quantity: ', link: 'Product link: '};
      const lines = [L.hi];
      if (v('f-name')) lines.push(L.name + v('f-name'));
      if (p) lines.push(L.prod + (isAr ? p.ar : p.en));
      if (v('f-size')) lines.push(L.size + v('f-size'));
      if (v('f-qty')) lines.push(L.qty + v('f-qty'));
      if (v('f-msg')) lines.push(v('f-msg'));
      if (p) lines.push('', L.link + (/(^|\.)rkcoats\.com$/.test(location.hostname) ? location.protocol + '//' + location.host : 'https://rkcoats.com') + '/' + p.id + '.html');
      const url = 'https://wa.me/966508061505?text=' + encodeURIComponent(lines.join('\n'));
      const a = document.getElementById('f-open'); a.href = url; a.hidden = false; a.click();
    });
  }
}
