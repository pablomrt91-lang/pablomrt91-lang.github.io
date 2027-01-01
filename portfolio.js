/**
 * VERSIONES DE LA WEB
 *   /            → freelance (la web de siempre)
 *   /portfolio/  → empresas
 * Todo sale de content.json:
 *   "versions": { "portfolio": {...} }   textos propios de esa versión (lo que no se ponga, se hereda de "site")
 *   en cada proyecto, "in": ["web", "portfolio"]   dónde sale (sin "in": solo en la web)
 *   en cada proyecto, "case": {...}   lo convierte en caso: contexto, reto, sistema y visor interactivo
 *     case.viewer.type: "canales" (pestañas) · "paginas" (documento) · "pasos" (recorrido)
 */
const Version = (() => {
  const html = document.documentElement;
  if (!html.dataset.version) html.dataset.version = 'portfolio';
  const name = html.dataset.version;
  const isPortfolio = name === 'portfolio';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const image = (src, alt) => { const i = el('img'); i.src = R(src); i.alt = alt || ''; return i; };
  let cases = [];
  let open = () => {};

  // Deja solo los proyectos y los textos de esta versión
  function apply(c) {
    const extra = (c.versions && c.versions[name]) || {};
    return { ...c, extra, site: { ...c.site, ...(extra.site || {}) }, projects: c.projects.filter((p) => (p.in || ['web']).includes(name)) };
  }

  function render(c) {
    if (!isPortfolio) return;
    const x = c.extra;
    cases = c.projects.filter((p) => p.case && !p.hidden);

    // ---- lista de casos ----
    $('casesNote').hidden = !cases.some((p) => p.case.sample);
    const stage = $('casesStage');
    const shots = cases.map((p) => { const i = image(p.cover); stage.append(i); return i; });
    let on = 0;
    const show = (n) => {
      if (n === on) return;
      shots.forEach((s, k) => { s.classList.toggle('is-under', k === on); s.classList.remove('is-on'); });
      void stage.offsetWidth;
      shots[n].classList.add('is-on');
      on = n;
    };
    if (shots[0]) shots[0].classList.add('is-under');
    $('casesList').replaceChildren(...cases.map((p, n) => {
      const b = el('button', 'case-row');
      b.type = 'button';
      b.append(image(p.cover), el('span', 'case-title', p.title), el('span', 'case-tags', p.tags));
      b.addEventListener('pointerenter', () => show(n));
      b.addEventListener('focus', () => show(n));
      b.addEventListener('click', () => open(p.id, b));
      return b;
    }));
    stage.addEventListener('click', () => open(cases[on].id, $('casesList').children[on]));
    $('cases').hidden = !cases.length;

    // ---- cómo trabajo ----
    const steps = x.process || [];
    $('process').hidden = !steps.length;
    $('processList').replaceChildren(...steps.map((s) => { const li = el('li'); li.append(el('h3', '', s.title), el('p', '', s.text)); return li; }));

    // ---- en un minuto ----
    const dlg = $('quick');
    $('quickLead').textContent = x.quickLead || c.site.aboutLead;
    $('quickCases').replaceChildren(...cases.map((p) => {
      const b = el('button'); b.type = 'button';
      b.append(image(p.cover), el('strong', '', p.title), el('span', '', p.case.short));
      b.addEventListener('click', () => { dlg.close(); open(p.id, $('quickBtn')); });
      return b;
    }));
    const facts = [...(x.facts || []), { label: 'Contacto', value: c.site.email }];
    $('quickFacts').replaceChildren(...facts.map((f) => { const d = el('div'); d.append(el('dt', '', f.label), el('dd', '', f.value)); return d; }));
    $('quickBtn').addEventListener('click', () => { dlg.showModal(); dlg.scrollTop = 0; document.body.style.overflow = 'hidden'; });
    $('quickClose').addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { if (!$('projectView').classList.contains('active')) document.body.style.overflow = ''; });

    // Los enlaces internos bajan a su sección sin tocar la dirección: así no se sale de esta versión
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.dataset.goto || a.getAttribute('href').length < 2) return;
      const t = document.getElementById(a.getAttribute('href').slice(1));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // Pestañas (canales) y recorrido (pasos)
  function tabs(v, title) {
    const box = el('div', `viewer${v.type === 'pasos' ? ' is-steps' : ''}`);
    box.style.setProperty('--n', v.items.length);
    const bar = el('div', 'viewer-tabs'); bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', title);
    const stage = el('div', 'viewer-stage');
    const text = el('p'); text.setAttribute('aria-live', 'polite');
    const foot = el('div', 'viewer-foot');
    const imgs = v.items.map((it) => { const i = image(it.image, `${title}: ${it.label}`); stage.append(i); return i; });
    const btns = v.items.map((it, n) => {
      const b = el('button', '', it.label); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', () => set(n));
      bar.append(b);
      return b;
    });
    let prev, next, now = 0;
    foot.append(text);
    if (v.type === 'pasos') { const nav = arrows(() => set(now - 1), () => set(now + 1)); [prev, next] = nav.buttons; foot.append(nav.box); }
    function set(n) {
      if (n < 0 || n >= btns.length) return;
      now = n;
      btns.forEach((b, k) => { b.setAttribute('aria-selected', k === n); b.tabIndex = k === n ? 0 : -1; b.classList.toggle('is-done', k <= n); });
      imgs.forEach((i, k) => i.classList.toggle('is-on', k === n));
      text.textContent = v.items[n].text || '';
      if (prev) { prev.disabled = n === 0; next.disabled = n === btns.length - 1; }
    }
    bar.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); set(now + d); btns[now].focus(); }
    });
    set(0);
    box.append(bar, stage, foot);
    return box;
  }

  function arrows(back, fwd) {
    const box = el('div', 'viewer-nav');
    const mk = (t, label, fn) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };
    const buttons = [mk('←', 'Anterior', back), mk('→', 'Siguiente', fwd)];
    box.append(...buttons);
    return { box, buttons };
  }

  // Documento: páginas que se pasan de lado
  function pages(v, title) {
    const box = el('div', 'viewer');
    const strip = el('div', 'pages'); strip.tabIndex = 0; strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', `${title}, páginas`);
    v.items.forEach((it) => strip.append(image(it.image, `${title}: ${it.label}`)));
    const go = (d) => strip.scrollBy({ left: d * (strip.children[1].offsetLeft - strip.children[0].offsetLeft), behavior: 'smooth' });
    const nav = arrows(() => go(-1), () => go(1));
    const upd = () => { nav.buttons[0].disabled = strip.scrollLeft < 4; nav.buttons[1].disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 4; };
    strip.addEventListener('scroll', upd, { passive: true });
    strip.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d && e.target === strip) { e.preventDefault(); go(d); } });
    new ResizeObserver(upd).observe(strip);
    const foot = el('div', 'viewer-foot');
    foot.append(el('p', '', v.text || ''), nav.box);
    box.append(strip, foot);
    return box;
  }

  // Bloque de un capítulo, en orden: párrafo, lista o imagen (con versión para móvil)
  function items(list) {
    const l = el('dl', `ch-items${list.length % 3 === 0 ? ' is-3' : ''}`);
    list.forEach((it) => { const d = el('div'); d.append(el('dt', '', it.t)); [].concat(it.d).forEach((t) => d.append(el('dd', '', t))); l.append(d); });
    return l;
  }
  // Selector de emociones de muestra: se eligen hasta tres
  function pills(d) {
    const db = [...d.querySelectorAll('#demo button')], out = d.querySelector('#cuenta');
    if (!db.length) return;
    const hue = ['film', 'event', 'read'], sel = db.filter((b) => b.getAttribute('aria-pressed') === 'true');
    const pin = (m) => { db.forEach((b) => { const k = sel.indexOf(b); b.setAttribute('aria-pressed', k >= 0); if (k >= 0) b.style.setProperty('--c', `var(--${hue[k]})`); }); if (out) out.textContent = m || `${sel.length} de 3 elegidas`; };
    db.forEach((b) => { b.onclick = () => { const k = sel.indexOf(b); if (k >= 0) sel.splice(k, 1); else if (sel.length > 2) return pin('Ya tienes 3. Pulsa una de las elegidas para cambiarla.'); else sel.push(b); pin(); }; });
  }
  function block(x, title) {
    if (x.p) return el('p', `ch-text${x.big ? ' is-big' : ''}`, x.p);
    if (x.items) return items(x.items);
    if (x.html) {   // fragmento del case study con sus estilos (.ej en portfolio.css)
      const d = el('div', 'ej'); d.innerHTML = x.html;
      d.querySelectorAll('img[data-src]').forEach((i) => { i.src = R(i.dataset.src); });
      pills(d);
      return d;
    }
    const f = el('figure', 'ch-fig'); const im = image(x.image, x.alt || title); im.loading = 'lazy';
    if (x.imageMobile) { const pic = el('picture'), so = el('source'); so.media = '(max-width: 700px)'; so.srcset = R(x.imageMobile); pic.append(so, im); f.append(pic); } else f.append(im);
    if (x.caption) f.append(el('figcaption', '', x.caption));
    return f;
  }

  // Capítulo de un caso narrado: etiqueta, titular, texto, lista y una imagen o un visor
  function chapter(c, title) {
    const s = el('section', 'case-ch');
    if (c.label) s.append(el('h3', '', c.label));
    if (c.title) s.append(el('p', 'ch-title', c.title));
    [].concat(c.text || []).forEach((t) => s.append(el('p', 'ch-text', t)));
    if (c.items) {
      const l = el('dl', `ch-items${c.items.length % 3 === 0 ? ' is-3' : ''}`);
      c.items.forEach((it) => { const d = el('div'); d.append(el('dt', '', it.t), el('dd', '', it.d)); l.append(d); });
      s.append(l);
    }
    if (c.blocks) c.blocks.forEach((x) => s.append(block(x, title)));
    if (c.image) { const f = el('figure', 'ch-fig'); const im = image(c.image, c.alt || `${title}: ${c.label || ''}`);
      if (c.imageMobile) { const pic = el('picture'), so = el('source'); so.media = '(max-width: 700px)'; so.srcset = R(c.imageMobile); pic.append(so, im); f.append(pic); } else f.append(im); if (c.caption) f.append(el('figcaption', '', c.caption)); s.append(f); }
    if (c.viewer) s.append(c.viewer.type === 'paginas' ? pages(c.viewer, title) : tabs(c.viewer, title));
    return s;
  }

  // Un caso por dentro
  function renderCase(p) {
    const k = p.case;
    const body = el('div', 'case-body');
    const sec = (title, text, ...more) => { const s = el('section'); s.append(el('h3', '', title)); if (text) s.append(el('p', '', text)); s.append(...more); return s; };
    const duo = el('section', 'case-duo');
    [['Contexto', k.context], ['Reto', k.challenge]].forEach(([t, x]) => { const d = el('div'); d.append(el('h3', '', t), el('p', '', x)); duo.append(d); });
    if (k.sample) body.append(el('p', 'sample-note', 'Marca, textos e imágenes de ejemplo'));
    if (k.chapters) body.append(...k.chapters.map((c) => chapter(c, p.title)));
    else body.append(
      sec('Aplicaciones', k.applications, k.viewer.type === 'paginas' ? pages(k.viewer, p.title) : tabs(k.viewer, p.title)),
      duo,
      sec('Sistema', k.system, ...(k.systemImage ? [image(k.systemImage, `${p.title}: sistema visual`)] : [])),
    );
    if (k.result && !k.chapters) body.append(sec('Resultado', k.result));
    const nx = cases[(cases.indexOf(p) + 1) % cases.length];
    if (nx && nx !== p) {
      const b = el('button', 'next-case'); b.type = 'button';
      b.append(el('span', '', 'Siguiente caso'), el('strong', '', nx.title));
      b.addEventListener('click', () => open(nx.id, null));
      body.append(b);
    }
    return body;
  }

  return { name, isPortfolio, apply, render, renderCase, ready(fn) { open = fn; } };
})();
