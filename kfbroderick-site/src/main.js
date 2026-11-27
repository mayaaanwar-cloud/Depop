/* K.F. Broderick — interaction layer. No dependencies; everything degrades gracefully. */
(() => {
  const d = document;
  const root = d.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* ——— Toast: one quiet status message at a time ——— */
  let toastEl, toastTimer;
  const toast = (html) => {
    if (!toastEl) {
      toastEl = d.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      d.body.appendChild(toastEl);
    }
    toastEl.innerHTML = html;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 4200);
  };

  /* ——— Shortlist: collectors save works, then ask about all of them in one message ——— */
  const SL = 'kfb-shortlist';
  const shortlist = {
    read() {
      try {
        const v = JSON.parse(localStorage.getItem(SL) || '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 50) : [];
      } catch { return []; }
    },
    write(list) {
      try { localStorage.setItem(SL, JSON.stringify(list)); } catch { /* private mode: still works for this page */ }
      shortlist.mem = list;
      syncShortlist();
    },
    mem: null,
  };
  const currentList = () => shortlist.mem || shortlist.read();
  const syncShortlist = () => {
    const list = currentList();
    d.querySelectorAll('[data-save]').forEach((b) => {
      b.hidden = false;
      b.setAttribute('aria-pressed', String(list.includes(b.dataset.save)));
    });
    root.classList.toggle('has-sl', list.length > 0);
    const nav = d.querySelector('[data-saved-nav]');
    if (nav) {
      nav.hidden = list.length === 0;
      nav.querySelector('[data-saved-count]').textContent = list.length;
      nav.querySelector('a').setAttribute('aria-label', `Shortlist: ${list.length} ${list.length === 1 ? 'work' : 'works'}`);
    }
    d.dispatchEvent(new CustomEvent('shortlist:change', { detail: list }));
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-save]');
    if (!b) return;
    e.preventDefault();
    const list = [...currentList()];
    const i = list.indexOf(b.dataset.save);
    if (i >= 0) list.splice(i, 1); else list.push(b.dataset.save);
    shortlist.write(list);
    const n = list.length;
    toast(i >= 0
      ? `Removed from your shortlist${n ? ` · ${n} ${n === 1 ? 'work' : 'works'}` : ''}`
      : `Saved to your shortlist · ${n} ${n === 1 ? 'work' : 'works'} <a href="/contact/#shortlist">Inquire</a>`);
  });
  addEventListener('storage', (e) => { if (e.key === SL) { shortlist.mem = null; syncShortlist(); } });
  syncShortlist();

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

  /* ——— Work: filter by colour family and format (state lives in the URL, so it's shareable) ——— */
  const filters = d.querySelector('[data-filters]');
  if (filters && cat) {
    filters.hidden = false;
    const items = [...cat.querySelectorAll('.cat__item')];
    const status = filters.querySelector('[data-filter-status]');
    const empty = cat.querySelector('[data-empty]');
    const params = new URLSearchParams(location.search);
    const state = { colour: params.get('colour') || '', format: params.get('format') || '' };
    const valid = (k, v) => !v || !!filters.querySelector(`[data-filter="${k}"][data-value="${CSS.escape(v)}"]`);
    if (!valid('colour', state.colour)) state.colour = '';
    if (!valid('format', state.format)) state.format = '';

    const apply = () => {
      let shown = 0;
      items.forEach((li) => {
        const ok = (!state.colour || li.dataset.colours.split(' ').includes(state.colour)) &&
          (!state.format || li.dataset.format === state.format);
        li.hidden = !ok;
        if (ok) { shown++; li.classList.add('is-in'); }
      });
      filters.querySelectorAll('[data-filter]').forEach((b) =>
        b.setAttribute('aria-pressed', String(state[b.dataset.filter] === b.dataset.value)));
      status.textContent = shown === items.length ? `${items.length} works` : `${shown} of ${items.length} works`;
      empty.hidden = shown > 0;
      const q = new URLSearchParams(location.search);
      ['colour', 'format'].forEach((k) => (state[k] ? q.set(k, state[k]) : q.delete(k)));
      history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
    };
    const run = () => {
      if (reduce || !d.startViewTransition) return apply();
      cat.classList.add('is-filtering');
      root.classList.add('vt-local');
      const t = d.startViewTransition(apply);
      // A transition is skipped when clicks come faster than the animation: clean up either way.
      const done = () => { cat.classList.remove('is-filtering'); root.classList.remove('vt-local'); };
      t.ready.catch(done);
      t.finished.then(done, done);
    };
    filters.addEventListener('click', (e) => {
      const b = e.target.closest('[data-filter]');
      if (!b || state[b.dataset.filter] === b.dataset.value) return;
      state[b.dataset.filter] = b.dataset.value;
      run();
    });
    empty.querySelector('[data-filter-clear]').addEventListener('click', () => { state.colour = state.format = ''; run(); });
    if (state.colour || state.format) apply();
  }

  /* ——— Single work: choose a wall colour; see it to scale in a room ——— */
  const stage = d.querySelector('[data-stage]');
  const bar = d.querySelector('[data-stage-bar]');
  if (stage && bar) {
    bar.hidden = false;
    const setWall = (v, save) => {
      stage.dataset.wall = v;
      bar.querySelectorAll('[data-wall-colour]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wallColour === v)));
      if (save) store.set('kfb-wall', v);
    };
    const savedWall = store.get('kfb-wall');
    if (savedWall && bar.querySelector(`[data-wall-colour="${CSS.escape(savedWall)}"]`)) setWall(savedWall);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-wall-colour]');
      if (b) setWall(b.dataset.wallColour, true);
    });

    const roomBtn = bar.querySelector('[data-room]');
    const scene = stage.querySelector('[data-room-scene]');
    if (roomBtn && scene) {
      const W = parseFloat(stage.dataset.wIn), H = parseFloat(stage.dataset.hIn);
      const art = scene.querySelector('.room__art');
      const sofa = scene.querySelector('.room__sofa');
      const floor = scene.querySelector('.room__floor');
      // The scene is a 150″ × 100″ slice of wall. Paintings hang centred at 57″,
      // or at least 9″ above the sofa back — the usual curatorial rules.
      const layout = () => {
        const sw = stage.clientWidth, sh = stage.clientHeight;
        const floorPx = Math.round(sh * 0.14);
        const ppi = Math.min(sw / 150, (sh - floorPx) / Math.max(100, H + 50));
        const centre = Math.max(57, 33 + 9 + H / 2);
        floor.style.height = `${floorPx}px`;
        sofa.style.width = `${84 * ppi}px`;
        sofa.style.bottom = `${floorPx}px`;
        art.style.width = `${W * ppi}px`;
        art.style.height = `${H * ppi}px`;
        art.style.bottom = `${floorPx + (centre - H / 2) * ppi}px`;
      };
      roomBtn.addEventListener('click', () => {
        const on = roomBtn.getAttribute('aria-pressed') !== 'true';
        roomBtn.setAttribute('aria-pressed', String(on));
        stage.classList.toggle('is-room', on);
        scene.hidden = !on;
        if (on) layout();
      });
      addEventListener('resize', () => { if (!scene.hidden) layout(); });
    }
  }

  /* ——— Share (native sheet on phones, copy link elsewhere) and print a tear sheet ——— */
  const shareBtn = d.querySelector('[data-share]');
  if (shareBtn) {
    shareBtn.hidden = false;
    shareBtn.addEventListener('click', async () => {
      const data = { title: shareBtn.dataset.shareTitle, url: location.href.split('#')[0] };
      if (navigator.share) {
        try { await navigator.share(data); } catch { /* dismissed */ }
        return;
      }
      try { await navigator.clipboard.writeText(data.url); toast('Link copied'); }
      catch { prompt('Copy this link:', data.url); }
    });
  }
  const printBtn = d.querySelector('[data-print]');
  if (printBtn) {
    printBtn.hidden = false;
    printBtn.addEventListener('click', () => print());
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
      if (slug) showCard(slug); else { card.hidden = true; msg.placeholder = slug === undefined && sel.value === SHORT ? listPlaceholder : ''; }
    });

    // The shortlist travels with the message.
    const SHORT = 'Works on my shortlist';
    const listPlaceholder = 'For example: are these available, and could they ship to …?';
    const box = form.querySelector('[data-shortlist]');
    const listEl = box.querySelector('[data-shortlist-list]');
    const hiddenList = form.querySelector('input[name="shortlist"]');
    let shortOpt = null;
    const renderShortlist = () => {
      const list = currentList().filter((s) => works[s]);
      box.hidden = list.length === 0;
      box.querySelector('[data-shortlist-n]').textContent = list.length ? `(${list.length})` : '';
      listEl.replaceChildren(...list.map((slug) => {
        const w = works[slug];
        const li = d.createElement('li');
        const a = d.createElement('a');
        a.href = w.url;
        const im = d.createElement('img');
        im.src = w.src; im.alt = ''; im.style.aspectRatio = w.r; im.loading = 'lazy';
        const txt = d.createElement('span');
        txt.innerHTML = '<span class="no"></span><span class="t"></span>';
        txt.firstChild.textContent = `No. ${w.n}`;
        txt.lastChild.textContent = w.d;
        a.append(im, txt);
        const rm = d.createElement('button');
        rm.type = 'button';
        rm.className = 'shortlist__rm';
        rm.dataset.save = slug;
        rm.setAttribute('aria-label', `Remove No. ${w.n} from your shortlist`);
        rm.textContent = 'Remove';
        li.append(a, rm);
        return li;
      }));
      hiddenList.value = list.map((s) => `No. ${works[s].n} — ${works[s].t} (${works[s].d})`).join('; ');
      if (list.length && !shortOpt) {
        shortOpt = new Option(SHORT, SHORT);
        sel.add(shortOpt, 1);
        if (!fromQuery && sel.value === 'General inquiry') { sel.value = SHORT; msg.placeholder = listPlaceholder; }
      } else if (!list.length && shortOpt) {
        if (sel.value === SHORT) sel.value = 'General inquiry';
        shortOpt.remove(); shortOpt = null;
      }
    };
    box.querySelector('[data-shortlist-clear]').addEventListener('click', () => {
      shortlist.write([]);
      toast('Shortlist cleared');
    });
    d.addEventListener('shortlist:change', renderShortlist);
    renderShortlist();
    // Arriving from the "Inquire" link in the toast or header lands on the list.
    if (location.hash === '#shortlist' && !box.hidden) box.scrollIntoView({ block: 'center' });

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
        if (hiddenList.value) shortlist.write([]); // sent — start a fresh list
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

  /* ——— Studio list sign-up (footer, every page) ——— */
  const list = d.querySelector('[data-list-form]');
  if (list) {
    const email = list.querySelector('input[type="email"]');
    const statusEl = list.querySelector('[data-list-status]');
    const label = list.querySelector('[data-list-label]');
    list.addEventListener('submit', async (e) => {
      e.preventDefault();
      statusEl.classList.remove('is-error');
      if (!email.value.trim() || !email.checkValidity()) {
        statusEl.textContent = 'Please enter a valid email address.';
        statusEl.classList.add('is-error');
        email.setAttribute('aria-invalid', 'true');
        email.focus();
        return;
      }
      email.removeAttribute('aria-invalid');
      label.textContent = 'Joining…';
      list.querySelector('button').disabled = true;
      try {
        const res = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(new FormData(list)).toString(),
        });
        if (!res.ok) throw new Error(String(res.status));
        list.classList.add('is-done');
        statusEl.textContent = "Thank you — you're on the list.";
        email.value = '';
      } catch {
        statusEl.textContent = "Sorry — that didn't go through. Please try again.";
        statusEl.classList.add('is-error');
      } finally {
        label.textContent = 'Join';
        list.querySelector('button').disabled = false;
      }
    });
  }
})();
