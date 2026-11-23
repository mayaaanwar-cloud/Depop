/* K.F. Broderick — interaction layer. No dependencies; everything degrades gracefully. */
(() => {
  const d = document;
  const root = d.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* ——— Header: tucks away on scroll down, returns on scroll up ——— */
  const header = d.querySelector('[data-header]');
  if (header) {
    let lastY = scrollY;
    let ticking = false;
    const onScroll = () => {
      const y = scrollY;
      header.classList.toggle('is-scrolled', y > 8);
      if (Math.abs(y - lastY) > 6) {
        header.classList.toggle('is-hidden', y > lastY && y > 180);
        lastY = y;
      }
      ticking = false;
    };
    addEventListener('scroll', () => {
      if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
    }, { passive: true });
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
  }

  /* ——— Reveal paintings as they enter view ——— */
  const revealables = d.querySelectorAll('.reveal, .reveal-text');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    revealables.forEach((el) => io.observe(el));
  } else {
    revealables.forEach((el) => el.classList.add('is-in'));
  }

  /* ——— Shared-element page transition: the clicked painting becomes the next page's hero ——— */
  d.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="/work/"]');
    const f = a && a.querySelector('.frame');
    if (!f) return;
    d.querySelectorAll('.frame').forEach((x) => { x.style.viewTransitionName = 'none'; });
    f.style.viewTransitionName = 'art-hero';
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) d.querySelectorAll('.frame').forEach((x) => { x.style.viewTransitionName = ''; });
  });

  /* ——— The wall: drag, glide, arrows, progress ——— */
  const track = d.querySelector('[data-wall]');
  if (track) {
    const items = [...track.querySelectorAll('.wall__item')];
    const bar = d.querySelector('[data-wall-bar]');
    const count = d.querySelector('[data-wall-count]');
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const p = max > 0 ? track.scrollLeft / max : 0;
      if (bar) bar.style.transform = `scaleX(${Math.max(0.04, p)})`;
      const mark = track.scrollLeft + track.clientWidth * 0.4;
      let idx = 0;
      items.forEach((it, i) => { if (it.offsetLeft <= mark) idx = i; });
      if (p > 0.995) idx = items.length - 1;
      if (count) count.textContent = String(idx + 1).padStart(2, '0');
    };
    let raf = 0;
    track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, { passive: true });
    addEventListener('resize', update);
    update();

    const step = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.66, behavior: reduce ? 'auto' : 'smooth' });
    d.querySelector('[data-wall-prev]')?.addEventListener('click', () => step(-1));
    d.querySelector('[data-wall-next]')?.addEventListener('click', () => step(1));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });

    // Mouse drag with a little inertia. Touch uses native scrolling.
    let down = false, moved = 0, startX = 0, startLeft = 0, lastX = 0, lastT = 0, v = 0, glide = 0;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = 0; v = 0;
      startX = lastX = e.clientX; startLeft = track.scrollLeft; lastT = performance.now();
      cancelAnimationFrame(glide);
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 4) track.classList.add('is-dragging');
      track.scrollLeft = startLeft - dx;
      const now = performance.now();
      v = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
    });
    const end = () => {
      if (!down) return;
      down = false;
      track.classList.remove('is-dragging');
      if (reduce || performance.now() - lastT > 80) return;
      let vel = -v * 16;
      const tick = () => {
        if (Math.abs(vel) < 0.4) return;
        track.scrollLeft += vel; vel *= 0.94;
        glide = requestAnimationFrame(tick);
      };
      tick();
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    track.addEventListener('click', (e) => { if (moved > 4) { e.preventDefault(); e.stopPropagation(); } }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault());
  }

  /* ——— Work: gallery / index toggle, with a floating preview in index view ——— */
  const cat = d.querySelector('.cat');
  if (cat) {
    const btns = d.querySelectorAll('[data-view-btn]');
    const setView = (v, save) => {
      cat.dataset.view = v;
      btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewBtn === v)));
      if (save) store.set('kfb-view', v);
    };
    if (location.hash === '#index' || store.get('kfb-view') === 'index') setView('index');
    btns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.viewBtn, true)));

    const pv = d.querySelector('[data-preview-el]');
    if (pv && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const pimg = pv.querySelector('img');
      let x = 0, y = 0, tx = 0, ty = 0, running = false, frameId = 0;
      const loop = () => {
        x += (tx - x) * 0.2; y += (ty - y) * 0.2;
        pv.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        frameId = requestAnimationFrame(loop);
      };
      cat.addEventListener('pointermove', (e) => {
        const w = pv.offsetWidth, h = pv.offsetHeight;
        tx = e.clientX + 28 + w > innerWidth ? e.clientX - w - 28 : e.clientX + 28;
        ty = Math.min(Math.max(12, e.clientY - h / 2), innerHeight - h - 12);
      });
      cat.querySelectorAll('.cat__link').forEach((link) => {
        link.addEventListener('pointerenter', () => {
          if (cat.dataset.view !== 'index') return;
          pv.style.setProperty('--r', link.dataset.previewRatio);
          pimg.src = link.dataset.preview;
          pv.classList.add('is-on');
          if (!running) { running = true; x = tx; y = ty; loop(); }
        });
        link.addEventListener('pointerleave', () => pv.classList.remove('is-on'));
      });
      cat.addEventListener('pointerleave', () => {
        pv.classList.remove('is-on'); running = false; cancelAnimationFrame(frameId);
      });
    }
  }

  /* ——— Single work: lightbox + arrow-key navigation ——— */
  const zoom = d.querySelector('[data-zoom]');
  const lb = d.querySelector('[data-lightbox]');
  if (zoom && lb && typeof lb.showModal === 'function') {
    zoom.addEventListener('click', () => lb.showModal());
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.tagName === 'IMG') lb.close(); });
  }
  const prev = d.querySelector('[data-key-prev]');
  const next = d.querySelector('[data-key-next]');
  if (prev || next) {
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (lb?.open || /^(INPUT|TEXTAREA|SELECT)$/.test(d.activeElement?.tagName || '')) return;
      const target = e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : null;
      if (target) target.click();
    });
  }

  /* ——— Contact form ——— */
  const form = d.querySelector('[data-form]');
  if (form) {
    let works = {};
    try { works = JSON.parse(d.getElementById('works-data').textContent); } catch { /* none */ }
    const sel = form.querySelector('#f-about');
    const msg = form.querySelector('#f-msg');
    const card = form.querySelector('[data-work-card]');

    const showCard = (slug) => {
      const w = works[slug];
      if (!w) { card.hidden = true; return; }
      const img = d.createElement('img');
      img.src = w.src; img.alt = ''; img.style.aspectRatio = w.r;
      card.querySelector('.form__work-img').replaceChildren(img);
      card.querySelector('.form__work-title').textContent = `${w.t} — ${w.d}`;
      card.hidden = false;
      msg.placeholder = `For example: is ${w.t} available, and could it ship to …?`;
    };
    const fromQuery = new URLSearchParams(location.search).get('work');
    if (fromQuery && works[fromQuery]) { sel.value = works[fromQuery].t; showCard(fromQuery); }
    sel.addEventListener('change', () => {
      const slug = sel.selectedOptions[0]?.dataset.slug;
      if (slug) showCard(slug); else { card.hidden = true; msg.placeholder = ''; }
    });

    const required = [...form.querySelectorAll('input[required], textarea[required]')];
    const check = (el) => {
      const ok = el.value.trim() !== '' && el.checkValidity();
      el.closest('.field').classList.toggle('is-invalid', !ok);
      el.setAttribute('aria-invalid', String(!ok));
      if (ok) el.removeAttribute('aria-describedby'); else el.setAttribute('aria-describedby', `${el.id}-err`);
      return ok;
    };
    required.forEach((el) => {
      el.addEventListener('blur', () => { if (el.value) check(el); });
      el.addEventListener('input', () => { if (el.closest('.field').classList.contains('is-invalid')) check(el); });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bad = required.filter((el) => !check(el));
      if (bad.length) { bad[0].focus(); return; }

      const btn = form.querySelector('button[type="submit"]');
      const label = form.querySelector('[data-btn-label]');
      const status = form.querySelector('[data-status]');
      btn.disabled = true; label.textContent = 'Sending…';
      status.textContent = ''; status.classList.remove('is-error');

      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(form)).toString(),
        });
        if (!res.ok) throw new Error(String(res.status));
        [...form.children].forEach((c) => { if (!c.hasAttribute('data-done')) c.hidden = true; });
        const done = form.querySelector('[data-done]');
        done.hidden = false; done.focus();
      } catch {
        const email = form.dataset.email;
        status.textContent = email
          ? `Sorry — that didn't send. Please try again, or write directly to ${email}.`
          : "Sorry — that didn't send. Please try again in a moment.";
        status.classList.add('is-error');
        btn.disabled = false; label.textContent = 'Send message';
      }
    });
  }
})();
