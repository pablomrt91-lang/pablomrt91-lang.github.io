/**
 * CMS de la web — edita content.json y sube fotos al repositorio de GitHub.
 * Todo ocurre en el navegador: la clave (token) solo se envía a api.github.com.
 */
(() => {
  const DEFAULT_REPO = 'pablomrt91-lang/pablomrt91-lang.github.io';
  const DEFAULT_BRANCH = 'main';
  const MAX_SIDE = 2400;          // lado mayor de las fotos subidas (px)
  const JPEG_Q = 0.86;
  const MAX_VIDEO_MB = 40;

  const $ = (id) => document.getElementById(id);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: se pedirá la clave cada vez */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* nada */ } },
  };

  let cfg = { token: store.get('cms-token') || '', repo: store.get('cms-repo') || DEFAULT_REPO, branch: store.get('cms-branch') || DEFAULT_BRANCH };
  let content = null;        // contenido que se está editando
  let baseJSON = '';         // contenido publicado (para saber si hay cambios)
  let contentSha = '';       // sha de content.json al cargarlo (detecta cambios hechos desde otro sitio)
  const pending = new Map(); // ruta → { blob, url } fotos nuevas aún sin publicar
  const local = new Map();   // ruta → url  (fotos ya publicadas en esta sesión: GitHub Pages tarda en servirlas)
  const sizes = new Map();   // ruta → 'v' | 'h'  (para el esquema de maquetación)
  let mediaTab = 'desktop';   // orden de fotos que se edita: desktop | mobile
  let dragFrom = null;        // índice del bloque que se está arrastrando
  let view = 'body';         // header | body | footer | id de proyecto

  // ---------- utilidades ----------
  function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
    return el;
  }
  const url = (path) => (pending.get(path) || {}).url || local.get(path) || `../${path}`;
  const slug = (s) => (s || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'proyecto';
  const isVideo = (s) => /\.mp4$/i.test(s);
  const kindOf = (s) => (s.startsWith('flip:') ? 'flip' : s.startsWith('build:') ? 'build' : s.startsWith('anim:') ? 'anim' : s.startsWith('row:') ? 'row' : s.startsWith('full:') ? 'full' : isVideo(s) ? 'video' : 'image');
  const pathsOf = (s) => {
    const k = kindOf(s);
    if (k === 'row') return s.slice(4).split('|');
    if (k === 'full') return [s.slice(5)];
    if (k === 'flip') return s.slice(5).split('|').map((x) => x.replace(/^~/, ''));
    if (k === 'build') return s.slice(6).split('|');
    if (k === 'anim') return [s];
    return [s];
  };
  const project = () => content.projects.find((p) => p.id === view);

  let toastTimer;
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function setStatus(text, kind = '') {
    const s = $('status');
    s.textContent = text;
    s.className = `status ${kind ? `is-${kind}` : ''}`;
  }

  function isDirty() { return JSON.stringify(content) !== baseJSON; }
  function changed() {
    const d = isDirty();
    $('publishBtn').disabled = !d;
    if (d) setStatus('Cambios sin publicar', 'dirty');
    else setStatus('Todo publicado', 'ok');
  }

  // ---------- GitHub ----------
  async function api(path, opts = {}) {
    const res = await fetch(`https://api.github.com/repos/${cfg.repo}${path}`, {
      ...opts,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cfg.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (!res.ok) {
      let msg = `${res.status}`;
      try { msg += ` ${(await res.json()).message}`; } catch { /* sin cuerpo */ }
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  const b64ToText = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const textToB64 = (txt) => {
    const bytes = new TextEncoder().encode(txt);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const blobToB64 = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });

  async function loadRemote() {
    const f = await api(`/contents/content.json?ref=${encodeURIComponent(cfg.branch)}`);
    contentSha = f.sha;
    return JSON.parse(b64ToText(f.content));
  }

  async function publish() {
    if (!isDirty()) return;
    const problems = content.projects.filter((p) => !p.title.trim() || !p.cover).map((p) => p.title || '(sin título)');
    if (problems.length) { alert(`Falta título o portada en: ${problems.join(', ')}`); return; }

    const btn = $('publishBtn');
    btn.disabled = true;
    setStatus('Publicando…');
    try {
      const remote = await api(`/contents/content.json?ref=${encodeURIComponent(cfg.branch)}`);
      if (remote.sha !== contentSha) {
        setStatus('La web ha cambiado desde otro sitio', 'err');
        alert('El contenido de la web se ha cambiado desde otro sitio desde que abriste el panel. Recarga la página para traer la última versión (perderás los cambios que no hayas publicado).');
        btn.disabled = false;
        return;
      }
      const json = `${JSON.stringify(content, null, 2)}\n`;
      // Solo se suben las fotos nuevas que se usan
      const used = new Set(json.match(/images\/[^"|]+/g) || []);
      const files = [...pending.entries()].filter(([p]) => used.has(p));

      const ref = await api(`/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
      const head = await api(`/git/commits/${ref.object.sha}`);
      const tree = [];
      let n = 0;
      for (const [path, f] of files) {
        setStatus(`Subiendo fotos ${++n}/${files.length}…`);
        const blob = await api('/git/blobs', { method: 'POST', body: JSON.stringify({ content: await blobToB64(f.blob), encoding: 'base64' }) });
        tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const cj = await api('/git/blobs', { method: 'POST', body: JSON.stringify({ content: textToB64(json), encoding: 'base64' }) });
      tree.push({ path: 'content.json', mode: '100644', type: 'blob', sha: cj.sha });
      const newTree = await api('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
      const commit = await api('/git/commits', {
        method: 'POST',
        body: JSON.stringify({ message: `CMS: actualiza contenido${files.length ? ` y ${files.length} foto(s)` : ''}`, tree: newTree.sha, parents: [ref.object.sha] }),
      });
      await api(`/git/refs/heads/${encodeURIComponent(cfg.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });

      files.forEach(([p, f]) => { local.set(p, f.url); pending.delete(p); });
      contentSha = cj.sha;
      baseJSON = JSON.stringify(content);
      changed();
      setStatus('Publicado · la web se actualiza en 1–2 minutos', 'ok');
      toast('Publicado');
      render();
    } catch (e) {
      console.error(e);
      setStatus(`No se pudo publicar (${e.message})`, 'err');
      btn.disabled = false;
    }
  }

  // ---------- fotos ----------
  async function prepareFile(file, base) {
    const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    if (file.type === 'video/mp4') {
      if (file.size > MAX_VIDEO_MB * 1e6) throw new Error(`El vídeo pesa más de ${MAX_VIDEO_MB} MB`);
      const path = `images/${base}-${stamp}.mp4`;
      pending.set(path, { blob: file, url: URL.createObjectURL(file) });
      return path;
    }
    if (file.type === 'image/svg+xml') {   // logotipos en SVG: se suben tal cual, sin convertir
      const path = `images/${base}-${stamp}.svg`;
      pending.set(path, { blob: file, url: URL.createObjectURL(file) });
      return path;
    }
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k);
    const hh = Math.round(bmp.height * k);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = hh;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bmp, 0, 0, w, hh);
    // ¿Tiene transparencia? (PNG/WebP con fondo transparente se guarda como WebP para no perderla)
    let alpha = false;
    if (file.type !== 'image/jpeg') {
      const s = document.createElement('canvas');
      s.width = 64; s.height = 64;
      const sc = s.getContext('2d');
      sc.drawImage(bmp, 0, 0, 64, 64);
      const d = sc.getImageData(0, 0, 64, 64).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
    }
    const type = alpha ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise((res) => canvas.toBlob(res, type, alpha ? 0.9 : JPEG_Q));
    const path = `images/${base}-${stamp}.${alpha ? 'webp' : 'jpg'}`;
    pending.set(path, { blob, url: URL.createObjectURL(blob) });
    sizes.set(path, hh > w ? 'v' : 'h');
    return path;
  }

  async function addFiles(files, { cover = false } = {}) {
    const p = project();
    if (!p || !files.length) return;
    const base = slug(p.title);
    setStatus('Preparando fotos…');
    for (const f of files) {
      try {
        const path = await prepareFile(f, base);
        if (cover) p.cover = path;
        else { p.media.push(path); if (p.mediaMobile) p.mediaMobile.push(path); }
      } catch (e) {
        alert(`${f.name}: ${e.message || 'no se pudo leer el archivo'}`);
      }
    }
    changed();
    render();
  }

  function orient(path) {
    if (sizes.has(path)) return sizes.get(path);
    const img = new Image();
    img.onload = () => {
      sizes.set(path, img.naturalHeight > img.naturalWidth ? 'v' : 'h');
      const s = document.querySelector('.schema');
      if (s && project()) s.replaceWith(schema(project()));
    };
    img.src = url(path);
    return 'v';
  }

  // ---------- vistas ----------
  function render() {
    renderNav();
    const ed = $('editor');
    const editors = { header: headerEditor, body: bodyEditor, footer: footerEditor };
    ed.replaceChildren(editors[view] ? editors[view]() : projectEditor(project()));
  }

  function renderNav() {
    document.querySelectorAll('.sidebar > .nav-item').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
    const list = $('navProjects');
    list.replaceChildren(...content.projects.map((p, i) => h('li', {},
      h('button', { type: 'button', class: `nav-item ${view === p.id ? 'is-on' : ''} ${p.hidden ? 'is-hidden' : ''}`, text: (p.title || '(sin título)') + (p.hidden ? ' · oculto' : ''), onclick: () => { view = p.id; render(); } }),
      h('button', { type: 'button', class: 'btn btn-icon', title: 'Subir', 'aria-label': `Subir ${p.title}`, disabled: i === 0, onclick: () => moveProject(i, -1), text: '↑' }),
      h('button', { type: 'button', class: 'btn btn-icon', title: 'Bajar', 'aria-label': `Bajar ${p.title}`, disabled: i === content.projects.length - 1, onclick: () => moveProject(i, 1), text: '↓' }),
    )));
  }

  function moveProject(i, d) {
    const a = content.projects;
    [a[i], a[i + d]] = [a[i + d], a[i]];
    changed();
    render();
  }

  // Campo de texto ligado a obj[key]
  function field(label, obj, key, { area = false, hint = '', type = 'text', onInput } = {}) {
    const input = area ? h('textarea', { rows: 3 }) : h('input', { type });
    input.value = obj[key] ?? '';
    input.addEventListener('input', () => { obj[key] = input.value; if (onInput) onInput(); changed(); });
    return h('label', {}, h('span', {}, label, hint ? h('span', { class: 'hint', text: ` · ${hint}` }) : null), input);
  }
  // Lista (una línea por elemento)
  function listField(label, obj, key, hint = 'una por línea') {
    const ta = h('textarea', { rows: Math.max(3, obj[key].length + 1) });
    ta.value = obj[key].join('\n');
    ta.addEventListener('input', () => { obj[key] = ta.value.split('\n').map((s) => s.trim()).filter(Boolean); changed(); });
    return h('label', {}, h('span', {}, label, h('span', { class: 'hint', text: ` · ${hint}` })), ta);
  }

  // Interruptor «se muestra en la web». invert: guarda obj[key] = true cuando está OCULTO
  function showToggle(label, obj, key, { invert = false, onChange } = {}) {
    const cb = h('input', { type: 'checkbox' });
    cb.checked = invert ? !obj[key] : obj[key] !== false;
    cb.onchange = () => {
      if (invert) { if (cb.checked) delete obj[key]; else obj[key] = true; } else obj[key] = cb.checked;
      changed();
      if (onChange) onChange();
    };
    return h('label', { class: 'check show-toggle' }, cb, label);
  }

  // Lista editable de enlaces { label, url }
  // Contenido antiguo (columnas fijas) → columnas que se pueden añadir
  function migrate(c) {
    const s = c.site;
    if (!s.aboutCols && (s.aboutServices || s.aboutClients)) {
      s.aboutCols = [
        { title: s.aboutServicesTitle || '', items: s.aboutServices || [], show: s.aboutServicesShow !== false },
        { title: s.aboutClientsTitle || '', items: s.aboutClients || [], show: s.aboutClientsShow !== false },
      ];
      ['aboutServicesTitle', 'aboutServices', 'aboutServicesShow', 'aboutClientsTitle', 'aboutClients', 'aboutClientsShow'].forEach((k) => delete s[k]);
    }
    if (!s.nav) s.nav = [{ label: 'About', url: '#about' }, { label: 'Contact', url: '#contact' }];
    if (!s.blocks) s.blocks = [];
    return c;
  }

  function linkList(arr, { placeholder = 'Nombre', urlPlaceholder = 'https://…', addText = '+ Añadir enlace', fresh = () => ({ label: '', url: 'https://' }) } = {}) {
    const box = h('div', { class: 'links' });
    const draw = () => box.replaceChildren(
      ...arr.map((l, i) => h('div', { class: 'link-row' },
        (() => { const x = h('input', { type: 'text', placeholder }); x.value = l.label; x.oninput = () => { l.label = x.value; changed(); }; return x; })(),
        (() => { const x = h('input', { type: 'text', placeholder: urlPlaceholder }); x.value = l.url; x.oninput = () => { l.url = x.value; changed(); }; return x; })(),
        h('button', { type: 'button', class: 'btn btn-icon', title: 'Subir', text: '↑', disabled: i === 0, onclick: () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; draw(); changed(); } }),
        h('button', { type: 'button', class: 'btn btn-icon btn-danger', title: 'Quitar', text: '✕', onclick: () => { arr.splice(i, 1); draw(); changed(); } }),
      )),
      h('div', {}, h('button', { type: 'button', class: 'btn btn-small', text: addText, onclick: () => { arr.push(fresh()); draw(); changed(); } })),
    );
    draw();
    return box;
  }

  // Tarjetas que se pueden añadir, ocultar, mover y quitar (columnas y bloques)
  function cardList(arr, { name, fresh, fields }) {
    const box = h('div', { class: 'cards' });
    const draw = () => box.replaceChildren(
      ...arr.map((it, i) => h('div', { class: `card ${it.show === false ? 'is-off' : ''}` },
        h('div', { class: 'card-head' },
          h('strong', { text: `${name} ${i + 1}` }),
          showToggle('Mostrar', it, 'show', { onChange: draw }),
          h('span', { class: 'spacer' }),
          h('button', { type: 'button', class: 'btn btn-icon', title: 'Subir', text: '↑', disabled: i === 0, onclick: () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; draw(); changed(); } }),
          h('button', { type: 'button', class: 'btn btn-icon', title: 'Bajar', text: '↓', disabled: i === arr.length - 1, onclick: () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; draw(); changed(); } }),
          h('button', { type: 'button', class: 'btn btn-icon btn-danger', title: `Eliminar ${name.toLowerCase()}`, text: '✕', onclick: () => { if (!confirm(`¿Eliminar ${name.toLowerCase()} ${i + 1}?`)) return; arr.splice(i, 1); draw(); changed(); } })),
        ...fields(it))),
      h('div', {}, h('button', { type: 'button', class: 'btn btn-small', text: `+ Añadir ${name.toLowerCase()}`, onclick: () => { arr.push(fresh()); draw(); changed(); } })),
    );
    draw();
    return box;
  }

  function headerEditor() {
    const s = content.site;
    if (!s.nav) s.nav = [{ label: 'About', url: '#about' }, { label: 'Contact', url: '#contact' }];
    const pickLogo = () => {
      const fp = $('filePicker');
      const prev = fp.accept;
      fp.multiple = false;
      fp.accept = 'image/svg+xml,image/png,image/webp,image/jpeg';
      fp.onchange = async () => {
        const f = fp.files[0]; fp.value = ''; fp.accept = prev;
        if (!f) return;
        try { s.logo = await prepareFile(f, 'logo'); changed(); render(); } catch (e) { alert(`${f.name}: ${e.message || 'no se pudo leer el archivo'}`); }
      };
      fp.click();
    };
    return h('div', { class: 'section' },
      h('h2', { text: 'Cabecera (nav)' }),
      h('div', { class: 'section' }, h('h3', { text: 'Logotipo' }),
        h('div', { class: 'logo-pick' },
          s.logo
            ? h('div', { class: 'logo-box' }, h('img', { src: url(s.logo), alt: '' }))
            : h('div', { class: 'logo-box is-text', text: 'Pablo — Martín (nombre animado)' }),
          h('div', { class: 'logo-actions' },
            h('button', { type: 'button', class: 'btn btn-small', text: s.logo ? 'Cambiar logotipo' : 'Subir logotipo', onclick: pickLogo }),
            s.logo ? h('button', { type: 'button', class: 'btn btn-small btn-danger', text: 'Quitar (volver al nombre animado)', onclick: () => { s.logo = ''; changed(); render(); } }) : null,
            h('span', { class: 'muted', text: 'SVG (mejor), PNG o WebP con fondo transparente.' }))),
        s.logo ? field('Altura del logotipo en píxeles', s, 'logoHeight', { type: 'number', hint: 'vacío = tamaño automático' }) : null),
      h('div', { class: 'section' }, h('h3', { text: 'Texto junto al logo' }),
        field('Rol', s, 'role')),
      h('div', { class: 'section' }, h('h3', { text: 'Menú' }),
        h('p', { class: 'muted', text: 'Para ir a una parte de la web usa #about, #contact o #bloque-1, #bloque-2… Para otra web, la dirección completa (https://…).' }),
        linkList(s.nav, { placeholder: 'Texto (p. ej. About)', urlPlaceholder: '#about o https://…', fresh: () => ({ label: '', url: '#' }) })),
    );
  }

  function bodyEditor() {
    const s = content.site;
    if (!s.aboutCols) s.aboutCols = [];
    if (!s.blocks) s.blocks = [];
    return h('div', { class: 'section' },
      h('h2', { text: 'Contenido (body)' }),
      h('div', { class: 'section' }, h('h3', { text: 'Inicio' }),
        field('Frase de inicio', s, 'intro', { area: true })),
      h('div', { class: 'section' }, h('h3', { text: 'About' }),
        field('Presentación', s, 'aboutLead', { area: true }),
        field('Texto del botón de contacto', s, 'cta', { hint: 'botón negro y botón fijo del móvil' }),
        field('Enlace del botón de contacto', s, 'ctaUrl', { hint: 'el formulario de Notion; vacío = abre el correo' })),
      h('div', { class: 'section' }, h('h3', { text: 'Columnas de About' }),
        h('p', { class: 'muted', text: 'Listas debajo de la presentación (p. ej. Qué hago, Clientes). Las ocultas o vacías no salen.' }),
        cardList(s.aboutCols, {
          name: 'Columna',
          fresh: () => ({ title: '', items: [], show: true }),
          fields: (it) => [field('Título', it, 'title'), listField('Lista', it, 'items')],
        })),
      h('div', { class: 'section' }, h('h3', { text: 'Bloques extra' }),
        h('p', { class: 'muted', text: 'Secciones nuevas debajo de About, con el título a la izquierda y el texto a la derecha. Deja una línea en blanco para separar párrafos: el primero sale grande y el resto en pequeño.' }),
        cardList(s.blocks, {
          name: 'Bloque',
          fresh: () => ({ title: '', text: '', show: true }),
          fields: (it) => [field('Título', it, 'title', { hint: 'a la izquierda, p. ej. Premios' }), field('Texto', it, 'text', { area: true })],
        })),
    );
  }

  function footerEditor() {
    const s = content.site;
    return h('div', { class: 'section' },
      h('h2', { text: 'Pie (footer)' }),
      h('div', { class: 'section' }, h('h3', { text: 'Contacto' }),
        field('Email', s, 'email', { type: 'email', hint: 'también lo usa el botón de contacto' })),
      h('div', { class: 'section' }, h('h3', { text: 'Enlaces' }),
        linkList(s.links, { placeholder: 'Nombre (p. ej. Instagram)' })),
      h('div', { class: 'section' }, h('h3', { text: 'Copyright' }),
        field('Texto', s, 'copyright')),
      h('div', { class: 'section' }, h('h3', { text: 'Google Analytics' }),
        field('ID de medición', s, 'gaId', { hint: 'empieza por G-; vacío = sin estadísticas ni aviso de cookies' })),
    );
  }

  function schema(p) {
    // Esquema de cómo quedan las fotos en escritorio (mismas reglas que la web)
    const out = [];
    const items = p.media.map((src) => {
      const k = kindOf(src);
      if (k === 'image') return { k, o: orient(src) };
      if (k === 'full') { orient(src.slice(5)); return { k }; }
      if (k === 'row') return { k, n: pathsOf(src).length };
      return { k };
    });
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const nx = items[i + 1];
      if (it.k === 'image' && it.o === 'v' && nx && nx.k === 'image' && nx.o === 'v') {
        out.push(h('div', { class: 's-v', text: `${i + 1}` }), h('div', { class: 's-v', text: `${i + 2}` }));
        i++;
      } else if (it.k === 'row') {
        out.push(h('div', { class: 's-row' }, ...Array.from({ length: it.n }, (_, k) => h('span', { text: `${i + 1}.${k + 1}` }))));
      } else if (it.k === 'flip' || it.k === 'build' || it.k === 'anim' || it.k === 'video') {
        out.push(h('div', { class: 's-full s-special', text: `${i + 1} · ${({ flip: 'logos', build: 'construcción', anim: 'animación', video: 'vídeo' })[it.k]}` }));
      } else {
        out.push(h('div', { class: "s-full s-h", text: `${i + 1}` }));
      }
    }
    return h('div', { class: 'schema', 'aria-label': 'Esquema de la maquetación' }, ...out);
  }

  function block(p, src, i, media = p.media) {
    const k = kindOf(src);
    const paths = pathsOf(src);
    const isNew = paths.some((x) => pending.has(x));
    const skip = p.cardSkip || (p.cardSkip = []);
    const redraw = () => { changed(); render(); };
    // dentro de una fila: mover una foto a izquierda/derecha o sacarla de la fila
    const setRow = (list) => { media[i] = list.length > 1 ? `row:${list.join('|')}` : list[0]; };
    const rowCtrl = (n) => h('div', { class: 'thumb-ctrl' },
      h('button', { type: 'button', title: 'Mover a la izquierda', text: '←', disabled: n === 0, onclick: () => { const l = [...paths]; [l[n - 1], l[n]] = [l[n], l[n - 1]]; setRow(l); redraw(); } }),
      h('button', { type: 'button', title: 'Mover a la derecha', text: '→', disabled: n === paths.length - 1, onclick: () => { const l = [...paths]; [l[n + 1], l[n]] = [l[n], l[n + 1]]; setRow(l); redraw(); } }),
      h('button', { type: 'button', title: 'Sacar de la fila (queda debajo, suelta)', text: '⤓', onclick: () => { const l = paths.filter((_, x) => x !== n); setRow(l); media.splice(i + 1, 0, paths[n]); redraw(); } }));

    const thumb = (path, tag, n) => h('div', { class: 'thumb-wrap' },
      h('div', { class: 'thumb' },
        path.startsWith('anim:') ? h('span', { class: 'tag', text: 'animación' }) : isVideo(path) ? h('video', { src: url(path), muted: true, playsInline: true }) : h('img', { src: url(path), alt: '', loading: 'lazy' }),
        tag ? h('span', { class: 'tag', text: tag }) : null),
      k === 'row' ? rowCtrl(n) : null);

    const titles = { image: 'Foto', full: 'Foto a todo el ancho', row: `Fila de ${paths.length} fotos`, video: 'Vídeo', flip: 'Animación de logos', build: 'Construcción del logotipo (animación)', anim: 'Animación de la curva' };
    const opts = h('div', { class: 'block-opts' });

    if (k === 'image' || k === 'full') {
      const path = paths[0];
      const sel = h('select', { 'aria-label': 'Maquetación' },
        h('option', { value: 'auto', text: 'Automático (dos verticales seguidas van en pareja)' }),
        h('option', { value: 'full', text: 'Sola a todo el ancho' }));
      sel.value = k === 'full' ? 'full' : 'auto';
      sel.onchange = () => { media[i] = sel.value === 'full' ? `full:${path}` : path; redraw(); };
      opts.append(sel);
    }
    if (k !== 'video' && k !== 'flip' && k !== 'build' && k !== 'anim') {
      paths.forEach((path, n) => {
        if (path.startsWith('anim:')) return;
        const cb = h('input', { type: 'checkbox' });
        cb.checked = !skip.includes(path);
        cb.onchange = () => {
          const at = skip.indexOf(path);
          if (cb.checked && at > -1) skip.splice(at, 1);
          if (!cb.checked && at < 0) skip.push(path);
          changed();
        };
        opts.append(h('label', { class: 'check' }, cb, paths.length > 1 ? `Sale en la card (${n + 1})` : 'Sale al pasar el ratón por la card'));
      });
    }
    if (k === 'flip' || k === 'build' || k === 'anim') opts.append(h('span', { class: 'muted', text: 'Efecto especial: se puede mover o quitar, pero no editar aquí.' }));

    // mover directamente a una posición
    const moveTo = (to) => { const [m] = media.splice(i, 1); media.splice(to, 0, m); redraw(); };
    const pos = h('select', { class: 'pos-select', title: 'Mover a la posición…', 'aria-label': 'Posición' },
      ...media.map((_, n) => h('option', { value: String(n), text: `Posición ${n + 1}` })));
    pos.value = String(i);
    pos.onchange = () => moveTo(Number(pos.value));
    opts.prepend(pos);

    const canJoin = ['image', 'full', 'row', 'anim'].includes(k) && media[i + 1] && ['image', 'full', 'row', 'anim'].includes(kindOf(media[i + 1]));
    const ctrl = h('div', { class: 'block-ctrl' },
      h('button', { type: 'button', class: 'btn btn-icon', title: 'Subir', 'aria-label': 'Subir', disabled: i === 0, text: '↑', onclick: () => { [media[i - 1], media[i]] = [media[i], media[i - 1]]; redraw(); } }),
      h('button', { type: 'button', class: 'btn btn-icon', title: 'Bajar', 'aria-label': 'Bajar', disabled: i === media.length - 1, text: '↓', onclick: () => { [media[i + 1], media[i]] = [media[i], media[i + 1]]; redraw(); } }),
      canJoin ? h('button', {
        type: 'button', class: 'btn btn-small', title: 'Ponerla en fila con la siguiente, a la misma altura', text: 'Fila con la siguiente',
        onclick: () => { media.splice(i, 2, `row:${[...pathsOf(media[i]), ...pathsOf(media[i + 1])].join('|')}`); redraw(); },
      }) : null,
      k === 'row' ? h('button', { type: 'button', class: 'btn btn-small', text: 'Separar fila', onclick: () => { media.splice(i, 1, ...paths); redraw(); } }) : null,
      h('button', {
        type: 'button', class: 'btn btn-icon btn-danger', title: 'Quitar del proyecto', 'aria-label': 'Quitar', text: '✕',
        onclick: () => {
          if (!confirm('¿Quitar este elemento del proyecto? (la foto no se borra del servidor)')) return;
          media.splice(i, 1);
          // también sale del otro orden (ordenador/móvil), para que no se quede colgada
          const other = media === p.media ? p.mediaMobile : p.media;
          if (other) dropPaths(other, paths);
          redraw();
        },
      }),
    );

    // Arrastrar y soltar para cambiar el orden (se coge por el asa ⠿)
    const handle = h('span', { class: 'drag-handle', title: 'Arrastra el bloque para cambiar el orden', 'aria-hidden': 'true', text: '⠿' });
    const el = h('div', { class: `block ${isNew ? 'is-new' : ''}` },
      handle,
      h('div', { class: 'thumbs' }, k === 'flip' ? thumb(paths[0], 'logos') : k === 'build' ? thumb(paths[paths.length - 1], 'construcción') :  paths.map((x, n) => thumb(x, isVideo(x) ? 'vídeo' : null, n))),
      h('div', { class: 'block-info' },
        h('span', { class: 'block-title', text: `${i + 1}. ${titles[k]}${isNew ? ' · nueva' : ''}` }),
        h('span', { class: 'block-file', text: paths.join(' · ') }),
        opts),
      ctrl);
    el.dataset.i = String(i);
    // con el dedo (móvil / tablet): arrastrar por el asa ⠿
    const clearDrop = () => document.querySelectorAll('.block').forEach((b) => b.classList.remove('drop-before', 'drop-after'));
    let touchTarget = null;
    let scrollTimer = null;
    handle.onpointerdown = (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      dragFrom = i;
      el.classList.add('is-dragging');
      handle.setPointerCapture(e.pointerId);
    };
    handle.onpointermove = (e) => {
      if (dragFrom !== i || e.pointerType === 'mouse') return;
      const edge = 70;
      clearInterval(scrollTimer);
      const dir = e.clientY < edge ? -1 : e.clientY > innerHeight - edge ? 1 : 0;
      if (dir) scrollTimer = setInterval(() => scrollBy(0, dir * 12), 16);
      const over = document.elementFromPoint(e.clientX, e.clientY);
      const b = over && over.closest('.block');
      clearDrop();
      touchTarget = null;
      if (!b || b === el) return;
      const r = b.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      b.classList.add(after ? 'drop-after' : 'drop-before');
      touchTarget = Number(b.dataset.i) + (after ? 1 : 0);
    };
    const endTouch = (e) => {
      if (dragFrom !== i || e.pointerType === 'mouse') return;
      clearInterval(scrollTimer);
      clearDrop();
      el.classList.remove('is-dragging');
      dragFrom = null;
      if (touchTarget === null) return;
      let to = touchTarget;
      touchTarget = null;
      if (i < to) to -= 1;
      if (to !== i) moveTo(to);
    };
    handle.onpointerup = endTouch;
    handle.onpointercancel = endTouch;

    el.draggable = true;
    el.ondragstart = (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); el.classList.add('is-dragging'); };
    el.ondragend = () => { dragFrom = null; document.querySelectorAll('.block').forEach((b) => b.classList.remove('is-dragging', 'drop-before', 'drop-after')); };
    el.ondragover = (e) => {
      if (dragFrom === null) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      el.classList.toggle('drop-after', after);
      el.classList.toggle('drop-before', !after);
    };
    el.ondragleave = () => el.classList.remove('drop-before', 'drop-after');
    el.ondrop = (e) => {
      if (dragFrom === null) return;
      e.preventDefault();
      const after = el.classList.contains('drop-after');
      let to = i + (after ? 1 : 0);
      const [moved] = media.splice(dragFrom, 1);
      if (dragFrom < to) to -= 1;
      media.splice(to, 0, moved);
      dragFrom = null;
      redraw();
    };
    return el;
  }

  // Quita unas fotos de una lista de bloques (también de dentro de las filas)
  function dropPaths(list, paths) {
    for (let j = list.length - 1; j >= 0; j--) {
      const left = pathsOf(list[j]).filter((x) => !paths.includes(x));
      if (!left.length) list.splice(j, 1);
      else if (kindOf(list[j]) === 'row' && left.length !== pathsOf(list[j]).length) list[j] = left.length > 1 ? `row:${left.join('|')}` : left[0];
    }
  }

  const currentMedia = (p) => (mediaTab === 'mobile' && p.mediaMobile ? p.mediaMobile : p.media);
  // Ordenador / Móvil: el móvil puede tener su propio orden de fotos
  function mediaTabs(p) {
    if (!p.mediaMobile && mediaTab === 'mobile') mediaTab = 'desktop';
    const tab = (id, text) => h('button', { type: 'button', class: `btn btn-small ${mediaTab === id ? 'btn-dark' : ''}`, text, onclick: () => { mediaTab = id; render(); } });
    return h('div', { class: 'media-tabs' },
      p.mediaMobile
        ? [tab('desktop', 'Orden en ordenador'), tab('mobile', 'Orden en móvil'),
          h('button', { type: 'button', class: 'btn btn-small btn-ghost', text: 'Usar el mismo orden en móvil', onclick: () => { if (!confirm('¿Quitar el orden propio del móvil? Se usará el mismo que en ordenador.')) return; delete p.mediaMobile; mediaTab = 'desktop'; changed(); render(); } })]
        : h('label', { class: 'check' },
          (() => { const cb = h('input', { type: 'checkbox' }); cb.onchange = () => { p.mediaMobile = [...p.media]; mediaTab = 'mobile'; changed(); render(); }; return cb; })(),
          'Orden distinto en el móvil'),
      h('span', { class: 'muted', text: mediaTab === 'mobile' ? 'Estás ordenando la versión de móvil.' : 'Arrastra por ⠿ (también con el dedo), usa las flechas o elige la posición para cambiar el orden.' }));
  }

  function projectEditor(p) {
    if (!p) { view = 'body'; return bodyEditor(); }
    const pick = (path) => {
      const b = h('button', { type: 'button', class: p.cover === path ? 'is-on' : '', title: path, onclick: () => { p.cover = path; changed(); render(); } },
        h('img', { src: url(path), alt: '' }));
      return b;
    };
    const imgs = [...new Set([p.cover, ...p.media.filter((s) => !['flip', 'build', 'anim', 'video'].includes(kindOf(s))).flatMap(pathsOf)].filter((x) => x && !x.startsWith('anim:')))];

    const drop = h('div', { class: 'dropzone', tabindex: '0', role: 'button', text: 'Arrastra aquí fotos o vídeos (o haz clic) para añadirlos al final del proyecto' });
    const openPicker = (cover) => {
      const fp = $('filePicker');
      fp.multiple = !cover;
      fp.onchange = () => { addFiles([...fp.files], { cover }); fp.value = ''; };
      fp.click();
    };
    drop.onclick = () => openPicker(false);
    drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(false); } };
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('is-over'); };
    drop.ondragleave = () => drop.classList.remove('is-over');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('is-over'); addFiles([...e.dataTransfer.files].filter((f) => /^(image|video)\//.test(f.type))); };

    const onTitle = () => { const b = document.querySelector('.nav-projects .is-on'); if (b) b.textContent = (p.title || '(sin título)') + (p.hidden ? ' · oculto' : ''); };

    return h('div', { class: 'section' },
      h('div', { class: 'head-row' },
        h('h2', { text: p.title || 'Proyecto nuevo' }),
        h('button', {
          type: 'button', class: 'btn btn-small btn-danger', text: 'Eliminar proyecto',
          onclick: () => {
            if (!confirm(`¿Eliminar «${p.title}» de la web? (las fotos no se borran del servidor)`)) return;
            content.projects = content.projects.filter((x) => x !== p);
            view = 'body'; changed(); render();
          },
        })),
      showToggle('Mostrar este proyecto en la web', p, 'hidden', { invert: true, onChange: renderNav }),
      h('div', { class: 'section' }, h('h3', { text: 'Card de inicio' }),
        h('div', { class: 'grid2' }, field('Título', p, 'title', { onInput: onTitle }), field('Etiquetas', p, 'tags', { hint: 'debajo del título' })),
        h('label', {}, h('span', { text: 'Portada', class: '' }), h('div', { class: 'cover-pick' }, ...imgs.map(pick),
          h('button', { type: 'button', class: 'add', title: 'Subir una portada', 'aria-label': 'Subir una portada', text: '+', onclick: () => openPicker(true) }))),
        field('Descripción de la portada', p, 'coverAlt', { hint: 'para buscadores y lectores de pantalla' })),
      h('div', { class: 'section' }, h('h3', { text: 'Ficha del proyecto' }),
        field('Subtítulo', p, 'subtitle'),
        field('Descripción', p, 'desc', { area: true }),
        h('div', { class: 'grid3' }, field('Cliente', p, 'client'), field('Disciplina', p, 'category'), field('Año', p, 'year'))),
      h('div', { class: 'section' }, h('h3', { text: 'Fotos y vídeos' }),
        h('p', { class: 'layout-hint', text: 'Reglas de la maquetación: dos fotos verticales seguidas van en pareja; las horizontales y las que no tienen pareja van a todo el ancho. «Fila con la siguiente» las pone juntas a la misma altura, cada una con su proporción. En el móvil todo va en una columna.' }),
        h('div', { class: 'grid2' }, h('div', { class: 'section' }, h('span', { class: 'muted', text: 'Así queda en ordenador:' }), schema(p)), drop),
        mediaTabs(p),
        h('div', { class: 'blocks' }, ...currentMedia(p).map((src, i) => block(p, src, i, currentMedia(p))))),
    );
  }

  // ---------- vista previa ----------
  let previewReady = null;
  function sendPreview() {
    const files = {};
    pending.forEach((f, path) => { files[path] = f.url; });
    local.forEach((u, path) => { files[path] = u; });
    $('previewFrame').contentWindow.postMessage({ type: 'cms-preview', content: JSON.parse(JSON.stringify(content)), files }, location.origin);
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'cms-ready') return;
    if (e.source === $('previewFrame').contentWindow) sendPreview();
  });
  function openPreview() {
    $('preview').hidden = false;
    $('previewFrame').src = `../?preview=${Date.now()}`;
  }

  // ---------- arranque ----------
  async function connect() {
    $('loginError').textContent = '';
    try {
      content = migrate(await loadRemote());
      content.projects.forEach((p) => { p.cardSkip = p.cardSkip || []; });
      baseJSON = JSON.stringify(content);
      $('login').hidden = true;
      $('app').hidden = false;
      changed();
      render();
      return true;
    } catch (e) {
      const msg = e.status === 401 ? 'La clave no es válida o ha caducado.'
        : e.status === 404 ? 'No se encuentra el repositorio o la clave no tiene acceso a él.'
          : e.status === 403 ? 'La clave no tiene permiso (necesita Contents: Read and write).'
            : `No se pudo conectar (${e.message}).`;
      $('loginError').textContent = msg;
      $('login').hidden = false;
      $('app').hidden = true;
      return false;
    }
  }

  function showLogin() {
    $('tokenInput').value = '';
    $('repoInput').value = cfg.repo;
    $('branchInput').value = cfg.branch;
    $('login').hidden = false;
    $('app').hidden = true;
  }

  $('connectBtn').addEventListener('click', async () => {
    cfg = { token: $('tokenInput').value.trim(), repo: $('repoInput').value.trim() || DEFAULT_REPO, branch: $('branchInput').value.trim() || DEFAULT_BRANCH };
    if (!cfg.token) { $('loginError').textContent = 'Pega la clave de GitHub.'; return; }
    $('connectBtn').disabled = true;
    if (await connect()) {
      store.set('cms-token', cfg.token);
      store.set('cms-repo', cfg.repo);
      store.set('cms-branch', cfg.branch);
    }
    $('connectBtn').disabled = false;
  });
  $('tokenInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('connectBtn').click(); });

  $('logoutBtn').addEventListener('click', () => {
    if (isDirty() && !confirm('Hay cambios sin publicar. ¿Salir igualmente?')) return;
    store.del('cms-token');
    cfg.token = '';
    content = null;
    showLogin();
  });
  $('publishBtn').addEventListener('click', publish);
  $('previewBtn').addEventListener('click', openPreview);
  $('previewClose').addEventListener('click', () => { $('preview').hidden = true; $('previewFrame').src = 'about:blank'; });
  document.querySelectorAll('.preview-modes .btn').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.preview-modes .btn').forEach((x) => x.classList.toggle('is-on', x === b));
    $('preview').classList.toggle('is-mobile', b.dataset.mode === 'mobile');
  }));
  document.querySelectorAll('.sidebar > .nav-item').forEach((b) => b.addEventListener('click', () => { view = b.dataset.view; render(); }));
  $('addProjectBtn').addEventListener('click', () => {
    const p = { id: `p${Date.now().toString(36)}`, title: 'Proyecto nuevo', tags: '', cover: '', coverAlt: '', subtitle: '', category: '', client: '', year: String(new Date().getFullYear()), desc: '', media: [], cardSkip: [] };
    content.projects.push(p);
    view = p.id;
    changed();
    render();
  });
  window.addEventListener('beforeunload', (e) => { if (content && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  if (cfg.token) connect().then((ok) => { if (!ok) showLogin(); });
  else showLogin();
})();
