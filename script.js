/**
 * PABLO MARTÍN — PORTFOLIO
 * Los textos y los proyectos están en content.json y se editan desde /admin.
 * Aquí solo queda cómo se pinta todo (y los efectos especiales: giro de logos, trazo dibujado...).
 *
 * Fotos de un proyecto ("media" en content.json), una por elemento:
 *   'images/foto.jpg'        automático: dos verticales seguidas van en pareja; las horizontales, a todo el ancho
 *   'full:images/foto.jpg'   siempre sola, a todo el ancho
 *   'row:a.jpg|b.jpg'        varias en una fila, a la misma altura (cada una con su proporción)
 *   'images/video.mp4'       vídeo en bucle
 *   'flip:...'               animación de logos girando (ver buildFlip)
 *                            '^logo.svg' = boceto a lápiz de ese logo antes de que aparezca (ver buildSketch)
 *   'anim:jt-curva'          animación dibujada en SVG (ver ANIMS)
 *   'build:a|b|c...'         construcción de un logo: capas del mismo tamaño que entran con un barrido inclinado (ver buildBuild)
 */

let PROJECTS = {};
let EMAIL = '';
// En la vista previa del admin, las fotos aún sin publicar llegan como blob: (ruta → url temporal)
let PREVIEW_MAP = {};
// Las rutas de content.json parten de la raíz de la web; /portfolio/ está una carpeta más adentro
const ROOT = document.documentElement.dataset.root || '';
// La versión de empresas (portfolio.js) solo se carga en su propia página; aquí, sin ella, todo es la web freelance
const V = typeof Version !== 'undefined' ? Version : {
  apply: (c) => ({ ...c, extra: {}, projects: c.projects.filter((p) => (p.in || ['web']).includes('web')) }),
  render() {}, renderCase: () => document.createDocumentFragment(), ready() {},
};
const R = (src) => PREVIEW_MAP[src] || (/^(https?:|blob:|data:|\/)/.test(src) ? src : ROOT + src);

const isVideo = (src) => /\.mp4$/i.test(src);
const isFlip = (src) => src.startsWith('flip:');
const isFull = (src) => src.startsWith('full:');
const isBuild = (src) => src.startsWith('build:');
const isAnim = (src) => src.startsWith('anim:');
// 'row:a|b' = varias fotos en una misma fila, a la misma altura (cada una con su proporción)
const isRow = (src) => src.startsWith('row:');

// Logos que giran sobre su eje vertical: al quedar de canto (90°) se cambia al siguiente.
const FLIP_HOLD = 1200;   // tiempo que se ve cada logo (ms)
const FLIP_TURN = 300;    // duración de cada medio giro (ms)
const FADE = 350;         // duración de cada fundido del logotipo LAVARA (ms)
let flipTimers = [];

let flipStops = [];   // observadores y animaciones que hay que cortar al cerrar el proyecto

function stopFlips() {
  flipTimers.forEach(clearTimeout);
  flipTimers = [];
  flipStops.forEach((fn) => fn());
  flipStops = [];
}

// ---------- Boceto a lápiz ----------
// '^images/logo.svg' dentro de un flip: antes del logo se dibuja su boceto a lápiz
// (líneas guía, un primer encaje suelto, el contorno repasado y un sombreado a trazos),
// y luego el logo definitivo entra "entintado" encima.
const SKETCH_DRAW = 3000;   // lo que tarda en dibujarse el boceto (ms)
const SKETCH_HOLD = 600;    // pausa con el boceto terminado (ms)
const SKETCH_INK = 800;     // fundido del boceto al logo (ms)
const CLAIM_IN = 700;       // entrada del claim tras el logo (ms)
const svgText = {};
const loadSvg = (src) => (svgText[src] ||= fetch(R(src)).then((r) => r.text()));

function buildSketch(fig, img, src) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const svg = el('svg', { class: 'flip-sketch', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet' });
  fig.appendChild(svg);
  let anims = [];
  let ready = null;

  // Semilla fija: el boceto es siempre el mismo dibujo
  let seed = 7;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * ((seed - 1) / 2147483646); };

  const place = () => {
    svg.style.left = `${img.offsetLeft}px`;
    svg.style.top = `${img.offsetTop}px`;
    svg.style.width = `${img.offsetWidth}px`;
    svg.style.height = `${img.offsetHeight}px`;
  };
  window.addEventListener('resize', place);
  flipStops.push(() => window.removeEventListener('resize', place));

  const make = (text) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const vb = doc.documentElement.getAttribute('viewBox').split(/[\s,]+/).map(Number);
    const [vx, vy, w, h] = vb;
    svg.setAttribute('viewBox', vb.join(' '));
    const u = w / 600;   // una "unidad de lápiz" ≈ 1px con el logo a 600px de ancho

    const defs = el('defs', {}, svg);
    // Lápiz: el trazo tiembla un poco (desplazamiento) y el grafito no cubre del todo (grano)
    const f = el('filter', { id: 'pencil', filterUnits: 'userSpaceOnUse', x: vx - w * .2, y: vy - h, width: w * 1.4, height: h * 3 }, defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.4 / (w / 146), numOctaves: 2, seed: 4, result: 'wob' }, f);
    el('feDisplacementMap', { in: 'SourceGraphic', in2: 'wob', scale: 2.4 * u, xChannelSelector: 'R', yChannelSelector: 'G', result: 'moved' }, f);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: 1.1 / u, numOctaves: 1, seed: 9, result: 'noise' }, f);
    el('feColorMatrix', { in: 'noise', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -0.55', result: 'grain' }, f);
    el('feComposite', { in: 'moved', in2: 'grain', operator: 'in' }, f);

    const ds = [...doc.querySelectorAll('path')].map((p) => p.getAttribute('d'));
    // Medir cada trazo en un svg oculto para separar letras grandes del claim
    const probe = el('g', { opacity: 0 }, svg);
    const parts = [];
    ds.forEach((d) => d.split(/(?=M)/).forEach((sub) => {
      const p = el('path', { d: sub }, probe);
      const b = p.getBBox();
      parts.push({ d: sub, b, len: p.getTotalLength(), whole: d });
    }));
    probe.remove();
    const tall = Math.max(...parts.map((p) => p.b.height));
    // Letras grandes (y sus contraformas) frente al claim, que va por debajo
    const letters = parts.filter((p) => p.b.height > tall * .5);
    const bigTop = Math.min(...letters.map((p) => p.b.y));
    const bigBase = Math.max(...letters.map((p) => p.b.y + p.b.height));
    const big = parts.filter((p) => p.b.y + p.b.height <= bigBase + tall * .05);
    const small = parts.filter((p) => !big.includes(p));
    const box = (list) => ({
      x0: Math.min(...list.map((p) => p.b.x)), x1: Math.max(...list.map((p) => p.b.x + p.b.width)),
      y0: Math.min(...list.map((p) => p.b.y)), y1: Math.max(...list.map((p) => p.b.y + p.b.height)),
    });
    const B = box(big);
    const S = small.length ? box(small) : null;

    const ink = '#2a2826';
    const root = el('g', { filter: 'url(#pencil)', fill: 'none', stroke: ink, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    const steps = [];   // [elemento, inicio, duración]
    const line = (g, x1, y1, x2, y2) => el('path', { d: `M${x1},${y1} L${x2},${y2}`, pathLength: 1 }, g);

    // 1 · Líneas guía (muy suaves, se salen del dibujo)
    const guides = el('g', { 'stroke-width': .7 * u, opacity: .32 }, root);
    const gy = [bigTop, bigBase];
    gy.forEach((y, i) => {
      const x1 = B.x0 - rnd(4, 9) * u * 6, x2 = B.x1 + rnd(4, 9) * u * 6;
      steps.push([line(guides, x1, y + rnd(-.6, .6) * u, x2, y + rnd(-.6, .6) * u), i * 110, 520]);
    });
    // marcas verticales del encaje de cada letra
    const cols = big.filter((p) => p.b.height > tall * .5).sort((a, b) => a.b.x - b.b.x);
    cols.forEach((p, i) => {
      const x = p.b.x + rnd(-.8, .8) * u;
      steps.push([line(guides, x, bigTop - rnd(5, 10) * u, x + rnd(-.8, .8) * u, bigBase + rnd(5, 10) * u), 250 + i * 70, 300]);
    });

    // 2 · Encaje suelto: un primer contorno rápido, algo desplazado
    const loose = el('g', { 'stroke-width': .9 * u, opacity: .38, transform: `translate(${1.3 * u} ${-1 * u}) rotate(-.35 ${w / 2} ${h / 2})` }, root);
    const order = [...big].sort((a, b) => a.b.x - b.b.x);
    order.forEach((p, i) => steps.push([el('path', { d: p.d, pathLength: 1 }, loose), 500 + i * 90, 520]));

    // 3 · Contorno repasado, letra a letra
    const clean = el('g', { 'stroke-width': 1.25 * u, opacity: .88 }, root);
    order.forEach((p, i) => steps.push([el('path', { d: p.d, pathLength: 1 }, clean), 1050 + i * 120, 620]));

    // El claim no se boceta: es tipografía y aparece después, ya con el logo entintado
    aspect = w / h;
    claimTop = S ? (S.y0 - vy - (S.y0 - B.y1) * .4) / h : null;

    // 5 · Sombreado a trazos inclinados dentro de las letras
    const clip = el('clipPath', { id: 'sketch-fill' }, defs);
    [...new Set(big.map((p) => p.whole))].forEach((d) => el('path', { d }, clip));
    const hatch = el('g', { 'clip-path': 'url(#sketch-fill)' }, root);
    const hg = el('g', { 'stroke-width': .6 * u, opacity: .5 }, hatch);
    const gap = 3.2 * u;
    const H = B.y1 - B.y0;
    for (let x = B.x0 - H; x < B.x1; x += gap * rnd(.8, 1.2)) {
      const t = (x - B.x0 + H) / (B.x1 - B.x0 + H);
      steps.push([line(hg, x, B.y1 + 2 * u, x + H + 4 * u, B.y0 - 2 * u), 2300 + t * 650, 120]);
    }

    steps.forEach(([n]) => { n.style.strokeDasharray = '1 2'; n.style.strokeDashoffset = 1; });
    return steps;
  };

  let steps = [];
  let claimTop = null;
  let aspect = 1;
  const api = {
    claimTop: () => claimTop,
    aspect: () => aspect,
    load() { return (ready ||= loadSvg(src).then((t) => { steps = make(t); })); },
    reset() {
      anims.forEach((a) => a.cancel());
      anims = [];
      svg.style.transition = 'none';
      svg.style.opacity = '0';
    },
    play() {
      place();
      api.reset();
      svg.style.opacity = '1';
      anims = steps.map(([n, at, dur]) => n.animate(
        [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: dur, delay: at, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' }));
    },
    fadeOut() {
      svg.style.transition = `opacity ${SKETCH_INK + 200}ms ease ${150}ms`;
      svg.style.opacity = '0';
    },
  };
  flipStops.push(() => api.reset());
  return api;
}

function buildFlip(fig, src, title) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const logos = src.slice(5).split('|')
    .map((l) => ({ src: l.replace(/^[~^]/, ''), fade: l.startsWith('~'), sketch: l.startsWith('^') }))
    .filter((l) => !(still && l.sketch));
  logos.forEach((l) => { if (!l.sketch) new Image().src = R(l.src); });
  fig.classList.add('is-flip');
  const img = document.createElement('img');
  img.className = 'flip-logo';
  img.alt = `${title}, logotipos`;
  fig.appendChild(img);

  let i = 0;
  const later = (fn, ms) => flipTimers.push(setTimeout(fn, ms));
  const show = (l) => {
    img.src = R(l.src);
    img.classList.toggle('is-wordmark', l.fade || l.sketch);
  };

  // Boceto: el logo (aún invisible) ocupa su sitio y el lápiz se dibuja encima
  const sketches = {};
  logos.forEach((l) => { if (l.sketch) sketches[l.src] ||= buildSketch(fig, img, l.src); });
  const playSketch = (l) => {
    const sk = sketches[l.src];
    img.style.transition = 'none';
    img.style.transform = 'none';
    img.style.opacity = '0';
    show(l);
    sk.load().then(() => {
      sk.play();
      later(() => {
        // del lápiz a la tinta: el logo aparece encima y el boceto se desvanece
        sk.fadeOut();
        // el claim se queda tapado y entra después, de izquierda a derecha
        const ct = sk.claimTop();
        let claimWait = 0;
        if (ct != null) {
          // la imagen va en 'contain': se calcula dónde cae de verdad el claim dentro de su caja
          const bw = img.clientWidth, bh = img.clientHeight;
          const ch = Math.min(bh, bw / sk.aspect());
          const T = `${((bh - ch) / 2 + ct * ch).toFixed(1)}px`;
          const cut = (r) => `polygon(0 0, 100% 0, 100% ${T}, ${r} ${T}, ${r} 100%, 0 100%)`;
          img.style.clipPath = cut('0%');
          later(() => {
            img.style.transition = `clip-path ${CLAIM_IN}ms cubic-bezier(.6,.05,.3,1)`;
            img.style.clipPath = cut('100%');
          }, SKETCH_INK + 250);
          later(() => { img.style.transition = 'none'; img.style.clipPath = ''; }, SKETCH_INK + 300 + CLAIM_IN);
          claimWait = CLAIM_IN + 250;
        }
        img.style.transition = `opacity ${SKETCH_INK}ms ease`;
        img.style.opacity = '1';
        // si el siguiente es el mismo logo ya entintado, se salta
        if (logos[(i + 1) % logos.length].src === l.src) i = (i + 1) % logos.length;
        later(next, SKETCH_INK + claimWait + FLIP_HOLD + 400);
      }, SKETCH_DRAW + SKETCH_HOLD);
    });
  };

  const next = () => {
    const from = logos[i];
    i = (i + 1) % logos.length;
    const to = logos[i];
    if (to.sketch) {
      // fuera el logo actual y empieza el boceto
      img.style.transition = `opacity ${FADE}ms ease`;
      img.style.opacity = '0';
      later(() => playSketch(to), FADE + 150);
      return;
    }
    if (still) { show(to); later(next, FLIP_HOLD + FLIP_TURN * 2); return; }

    if (from.fade || to.fade || from.sketch) {
      // Fundido: el logotipo LAVARA no gira, se desvanece y vuelve a aparecer.
      img.style.transition = `opacity ${FADE}ms ease`;
      img.style.opacity = '0';
      later(() => {
        show(to);
        img.style.opacity = '1';
        later(next, FADE + FLIP_HOLD);
      }, FADE);
      return;
    }

    img.style.transition = `transform ${FLIP_TURN}ms cubic-bezier(.55,0,.9,.4)`;
    img.style.transform = 'rotateY(90deg)';
    later(() => {
      show(to);
      img.style.transition = 'none';
      img.style.transform = 'rotateY(-90deg)';
      void img.offsetWidth; // aplica el -90° antes de volver a girar
      img.style.transition = `transform ${FLIP_TURN}ms cubic-bezier(.1,.6,.45,1)`;
      img.style.transform = 'rotateY(0deg)';
      later(next, FLIP_TURN + FLIP_HOLD);
    }, FLIP_TURN);
  };

  if (!logos[0].sketch) {
    show(logos[0]);
    later(next, FLIP_HOLD);
    return;
  }
  // Empieza con el boceto: se dibuja cuando la animación entra en pantalla
  show(logos[0]);
  img.style.opacity = '0';
  sketches[logos[0].src].load();
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { io.disconnect(); playSketch(logos[0]); }
  }, { threshold: 0.5 });
  io.observe(fig);
  flipStops.push(() => io.disconnect());
}

// Card de inicio: fotos con un encuadre propio para la card (las que no salen se marcan en content.json)
const CARD_ALT = { 'images/lavara-campo.webp': 'images/lavara-campo-card.jpg' };
// Fotos que solo salen en la card (no dentro del proyecto)
const CARD_EXTRA = { p1: ['images/lavara-botella.jpg'] };

// Imágenes con un trazo a mano que se dibuja al verlas: se enseña la foto sin el trazo
// y encima el trazo (PNG transparente) se va descubriendo siguiendo el recorrido 'd'.
// En la home se sigue usando la imagen original, con el trazo ya hecho.
const DRAWN = {
  'images/lavara-lujo.jpg': {
    base: 'images/lavara-lujo-base.jpg',
    ink: 'images/lavara-lujo-trazo.png',
    size: [1113, 1169],
    box: [397, 386, 292, 158],
    d: 'M627 503 L624 503 L621 504 L617 505 L613 507 L609 508 L605 509 L599 511 L593 513 L586 515 L577 518 L568 521 L560 523 L553 525 L546 527 L540 528 L533 529 L527 530 L520 531 L513 531 L507 531 L500 530 L493 530 L487 529 L480 528 L473 527 L466 526 L460 525 L453 523 L447 521 L441 519 L435 516 L430 513 L426 510 L422 507 L419 504 L417 500 L414 496 L412 492 L411 488 L410 483 L410 478 L411 473 L412 468 L413 463 L415 459 L418 455 L420 451 L423 447 L427 442 L431 438 L435 434 L440 430 L445 426 L451 423 L457 420 L463 417 L471 414 L478 411 L486 409 L493 407 L500 405 L505 403 L511 401 L517 400 L522 399 L528 397 L533 396 L540 395 L547 394 L556 393 L564 392 L573 392 L583 392 L593 392 L604 393 L613 394 L622 395 L631 397 L639 399 L647 402 L653 405 L660 408 L665 413 L670 417 L674 421 L677 426 L680 430 L682 435 L682 440 L682 444 L681 449 L680 453 L678 458 L676 462 L673 466 L670 470 L666 474 L662 478 L658 482 L653 485 L649 488 L644 490 L638 493 L633 495 L628 497 L623 499 L618 501 L613 503 L608 506 L604 508 L599 510 L593 513 L587 515 L580 517 L574 519 L570 520',
  },
};
const DRAW_TIME = 1000;   // duración del trazo (ms)
const DRAW_HOLD = 3200;   // tiempo que se queda dibujado antes de repetirse (ms)
let drawObservers = [];

function stopDraws() {
  drawObservers.forEach((o) => o.disconnect());
  drawObservers = [];
}

function buildDrawn(fig, img, cfg) {
  const [w, h] = cfg.size;
  const id = `ink${Math.random().toString(36).slice(2, 8)}`;
  const wrap = document.createElement('span');
  wrap.className = 'drawn';
  img.src = R(cfg.base);
  wrap.appendChild(img);
  wrap.insertAdjacentHTML('beforeend',
    `<svg class="drawn-ink" viewBox="0 0 ${w} ${h}" aria-hidden="true">` +
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}">` +
    `<path d="${cfg.d}" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</mask></defs>` +
    `<image href="${R(cfg.ink)}" x="${cfg.box[0]}" y="${cfg.box[1]}" width="${cfg.box[2]}" height="${cfg.box[3]}" mask="url(#${id})"/></svg>`);
  fig.appendChild(wrap);

  const svg = wrap.querySelector('svg');
  const path = svg.querySelector('path');
  const len = Math.ceil(path.getTotalLength()) + 2;
  // Mismo encuadre que la foto (recortada en escritorio, entera en móvil)
  const fit = () => svg.setAttribute('preserveAspectRatio',
    getComputedStyle(img).objectFit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet');
  fit();
  img.addEventListener('load', fit);
  window.addEventListener('resize', fit);

  path.style.strokeDasharray = `${len} ${len}`;
  const reset = () => { path.style.transition = 'none'; path.style.strokeDashoffset = len; };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    path.style.strokeDashoffset = 0;
    return;
  }
  reset();
  // Se dibuja al verse, se queda un rato, se borra y vuelve a dibujarse (en bucle mientras se ve)
  let timers = [], on = false;
  const ink = svg.querySelector('image');
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const cycle = () => {
    ink.style.transition = 'none'; ink.style.opacity = 1;
    reset();
    void path.getBoundingClientRect();
    fit();
    path.style.transition = `stroke-dashoffset ${DRAW_TIME}ms cubic-bezier(.55,.05,.35,1) 250ms`;
    path.style.strokeDashoffset = 0;
    timers.push(setTimeout(() => { ink.style.transition = 'opacity .6s ease'; ink.style.opacity = 0; }, 250 + DRAW_TIME + DRAW_HOLD));
    timers.push(setTimeout(() => { if (on) cycle(); }, 250 + DRAW_TIME + DRAW_HOLD + 900));
  };
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.5) { if (!on) { on = true; cycle(); } }
    else if (!e.isIntersecting) { on = false; clear(); ink.style.opacity = 1; reset(); }
  }, { threshold: [0, 0.5] });
  io.observe(wrap);
  drawObservers.push({ disconnect: () => { on = false; clear(); io.disconnect(); } });
}

// ---------- Animaciones dibujadas en SVG ----------
// 'anim:jt-curva': el monograma JT en vectores (nodos y manejadores, como en Illustrator).
// Plano general → la cámara se acerca al remate de la T, un cursor tira del manejador y la curva
// se vuelve más cuadrada → viaja al remate de abajo de la J y hace lo mismo → vuelve al plano general.
const ANIMS = {
  'jt-curva'(fig) {
    const NS = 'http://www.w3.org/2000/svg';
    const BLUE = '#4a7cf7';
    // Coordenadas del dibujo (las del plano de vectores original)
    const T_NODE = [889, 228], T_H = [905, 988, 1000];      // manejador de la T: suave → cuadrado (y se pasa un poco)
    const J_NODE = [271, 1065], J_H = [205, 148, 138];      // manejador de abajo de la J
    const VIEWS = {
      all: [-42, -14, 1250],    // x, y, lado (encuadre cuadrado, con aire alrededor)
      t: [606, 115, 500],
      j: [102, 742, 440],
    };
    const NODES = [[305, 158], [490, 158], [639, 158], [616, 277], [508, 891], J_NODE, [144, 963], [295, 933],
      [270, 1013], [330, 920], [465, 228], [424, 228], [299, 368], [269, 368],
      [673, 158], [1031, 158], [993, 368], [963, 368], T_NODE, [834, 228], [742, 747], [767, 854], [769, 872], [546, 872]];
    const HANDLES = [[[144, 963], [165, 873]], [[144, 963], [136, 997]], [[295, 933], [285, 863]], [[330, 920], [320, 983]],
      [[270, 1013], [291, 1009]], [[424, 228], [322, 228]], [[742, 747], [726, 843]], [[767, 854], [747, 853]]];
    fig.classList.add('is-anim');
    fig.dataset.solo = '1';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'anim-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Josema Trujillo: ajuste de las curvas del monograma JT');
    svg.innerHTML = `
      <g class="c-ink" fill="none" stroke="#141414" stroke-linejoin="miter">
        <path class="c-j"/>
        <path class="c-t"/>
      </g>
      <g class="c-hand" stroke="${BLUE}" fill="${BLUE}">
        ${HANDLES.map(([n, h]) => `<line x1="${n[0]}" y1="${n[1]}" x2="${h[0]}" y2="${h[1]}"/><circle cx="${h[0]}" cy="${h[1]}"/>`).join('')}
        <line class="c-tl" x1="${T_NODE[0]}" y1="${T_NODE[1]}" y2="${T_NODE[1]}"/><circle class="c-td" cy="${T_NODE[1]}"/>
        <line class="c-jl" x1="${J_NODE[0]}" y1="${J_NODE[1]}" y2="${J_NODE[1]}"/><circle class="c-jd" cy="${J_NODE[1]}"/>
      </g>
      <g class="c-nodes" fill="#fff" stroke="${BLUE}">${NODES.map(() => '<rect/>').join('')}</g>
      <image class="c-cursor" href="${ROOT}images/cursor-pluma@2x.png"/>`;
    fig.appendChild(svg);
    const q = (c) => svg.querySelector(c);
    const pj = q('.c-j'), pt = q('.c-t'), ink = q('.c-ink'), hand = q('.c-hand');
    const tl = q('.c-tl'), td = q('.c-td'), jl = q('.c-jl'), jd = q('.c-jd');
    const rects = [...svg.querySelectorAll('.c-nodes rect')], nodesG = q('.c-nodes');
    const dots = [...hand.querySelectorAll('circle')];
    const cursor = q('.c-cursor');

    // cámara: [x, y, lado]; th, jh: posición x de cada manejador; cur: [x, y, pulsado] o null
    const draw = (cam, th, jh, cur) => {
      const [vx, vy, vw] = cam;
      svg.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vw}`);
      const k = vw / 600;   // así trazos, nodos y cursor miden lo mismo en pantalla con cualquier zoom
      pj.setAttribute('d', `M305 158 L639 158 L508 891 C485 1010 380 1065 271 1065 C${jh} 1065 136 997 144 963 ` +
        'C165 873 285 863 295 933 C250 925 215 1012 270 1013 C291 1009 320 983 330 920 L465 228 L424 228 C322 228 320 320 299 368 L269 368 Z');
      pt.setAttribute('d', `M673 158 L1031 158 L993 368 L963 368 C964 335 ${th} 228 889 228 L834 228 L742 747 C726 843 747 853 767 854 L769 872 L546 872 Z`);
      ink.setAttribute('stroke-width', 1.4 * k);
      hand.setAttribute('stroke-width', 1.2 * k);
      nodesG.setAttribute('stroke-width', 1.4 * k);
      tl.setAttribute('x2', th); td.setAttribute('cx', th);
      jl.setAttribute('x2', jh); jd.setAttribute('cx', jh);
      dots.forEach((d) => d.setAttribute('r', 4 * k));
      const r = 4.5 * k;
      rects.forEach((el, i) => {
        el.setAttribute('x', NODES[i][0] - r); el.setAttribute('y', NODES[i][1] - r);
        el.setAttribute('width', 2 * r); el.setAttribute('height', 2 * r);
      });
      if (cur) {
        if (cur[2]) (cur[3] === 't' ? td : jd).setAttribute('r', 5.5 * k);
        const cw = 44 * k;
        cursor.setAttribute('width', cw); cursor.setAttribute('height', cw);
        // la punta de la pluma (5,4 de 32) cae justo en el punto
        cursor.setAttribute('x', cur[0] - cw * 5 / 32); cursor.setAttribute('y', cur[1] - cw * 4 / 32);
        cursor.style.display = '';
      } else cursor.style.display = 'none';
    };
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const out = (t) => 1 - Math.pow(1 - t, 3);
    const lerp = (a, b, t) => a + (b - a) * t;
    // viaje de cámara: el centro se desliza y el zoom cambia de forma proporcional (con un pequeño
    // alejamiento a mitad de camino cuando va de un detalle a otro)
    const travel = (A, B, k, lift = 0) => {
      const e = ease(k);
      const ca = [A[0] + A[2] / 2, A[1] + A[2] / 2], cb = [B[0] + B[2] / 2, B[1] + B[2] / 2];
      const w = A[2] * Math.pow(B[2] / A[2], e) * (1 + lift * Math.sin(Math.PI * e));
      const cx = lerp(ca[0], cb[0], e), cy = lerp(ca[1], cb[1], e);
      return [cx - w / 2, cy - w / 2, w];
    };
    // acción en un detalle: llega el cursor → coge el manejador → tira (se pasa y vuelve) → suelta → se va
    const ACT = [900, 250, 1500, 300, 850];
    const ACT_T = ACT.reduce((a, b) => a + b, 0);
    const act = (ms, cam, node, H, which) => {
      const off = [cam[0] + cam[2] * 1.08, cam[1] + cam[2] * 1.15];
      const y = node[1];
      let t = ms;
      if (t < ACT[0]) { const k = ease(t / ACT[0]); return { h: H[0], cur: [lerp(off[0], H[0], k), lerp(off[1], y, k), false, which] }; }
      t -= ACT[0];
      if (t < ACT[1]) return { h: H[0], cur: [H[0], y, true, which] };
      t -= ACT[1];
      if (t < ACT[2]) {
        const k = t / ACT[2];
        const x = k < 0.75 ? lerp(H[0], H[2], ease(k / 0.75)) : lerp(H[2], H[1], out((k - 0.75) / 0.25));
        return { h: x, cur: [x, y, true, which] };
      }
      t -= ACT[2];
      if (t < ACT[3]) return { h: H[1], cur: [H[1], y, false, which] };
      t -= ACT[3];
      const k = ease(Math.min(1, t / ACT[4]));
      return { h: H[1], cur: [lerp(H[1], off[0], k), lerp(y, off[1], k), false, which] };
    };
    // Guion (ms)
    const P = { hold: 1300, toT: 1500, t: ACT_T, toJ: 1800, j: ACT_T, back: 1500, rest: 1500, reset: 900 };
    const total = Object.values(P).reduce((a, b) => a + b, 0);
    const frame = (ms) => {
      let t = ms;
      const V = VIEWS;
      if (t < P.hold) return draw(V.all, T_H[0], J_H[0], null);
      t -= P.hold;
      if (t < P.toT) return draw(travel(V.all, V.t, t / P.toT), T_H[0], J_H[0], null);
      t -= P.toT;
      if (t < P.t) { const a = act(t, V.t, T_NODE, T_H, 't'); return draw(V.t, a.h, J_H[0], a.cur); }
      t -= P.t;
      if (t < P.toJ) return draw(travel(V.t, V.j, t / P.toJ, 0.45), T_H[1], J_H[0], null);
      t -= P.toJ;
      if (t < P.j) { const a = act(t, V.j, J_NODE, J_H, 'j'); return draw(V.j, T_H[1], a.h, a.cur); }
      t -= P.j;
      if (t < P.back) return draw(travel(V.j, V.all, t / P.back), T_H[1], J_H[1], null);
      t -= P.back;
      if (t < P.rest) return draw(V.all, T_H[1], J_H[1], null);
      t -= P.rest;
      // vuelve con suavidad a las curvas de partida para empezar otra vez
      const k = ease(Math.min(1, t / P.reset));
      return draw(V.all, lerp(T_H[1], T_H[0], k), lerp(J_H[1], J_H[0], k), null);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(VIEWS.all, T_H[1], J_H[1], null); return null; }
    frame(0);
    let raf = 0, t0 = 0, running = false;
    const tick = (now) => { frame((now - t0) % total); raf = requestAnimationFrame(tick); };
    return {
      start() { if (running) return; running = true; t0 = performance.now(); raf = requestAnimationFrame(tick); },
      stop() { running = false; cancelAnimationFrame(raf); frame(0); },
    };
  },
};

function buildAnim(fig, src) {
  const make = ANIMS[src.slice(5)];
  if (!make) return;
  const ctl = make(fig);
  if (!ctl) return;
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.5) ctl.start();
    else if (!e.isIntersecting) ctl.stop();
  }, { threshold: [0, 0.5] });
  io.observe(fig);
  buildRuns.push({ stop: () => { io.disconnect(); ctl.stop(); } });
}

// Construcción de un logotipo: cada capa (PNG/WebP transparente, todas del mismo tamaño) entra
// con un barrido inclinado como la cursiva del monograma y, al terminar, las anteriores se desvanecen.
// Al acabar se queda un rato el logo final y vuelve a empezar. Solo corre mientras se ve.
const BUILD_WIPE = 1100;   // duración de cada barrido (ms)
const BUILD_GAP = 450;     // pausa entre capas (ms)
const BUILD_HOLD = 2600;   // tiempo que se queda el logo final (ms)
let buildRuns = [];

function stopBuilds() {
  buildRuns.forEach((r) => r.stop());
  buildRuns = [];
}

function buildBuild(fig, src, title) {
  const layers = src.slice(6).split('|');
  fig.classList.add('is-build');
  fig.dataset.solo = '1';
  const stage = document.createElement('div');
  stage.className = 'build-stage';
  // la última capa, invisible, da el tamaño a la caja
  const sizer = document.createElement('img');
  sizer.className = 'build-sizer';
  sizer.alt = `${title}, construcción del logotipo`;
  sizer.src = R(layers[layers.length - 1]);
  stage.appendChild(sizer);
  const imgs = layers.map((l) => {
    const img = document.createElement('img');
    img.className = 'build-layer';
    img.alt = '';
    img.src = R(l);
    stage.appendChild(img);
    return img;
  });
  fig.appendChild(stage);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    imgs[imgs.length - 1].classList.add('is-in');
    return;
  }
  let timers = [];
  let running = false;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const reset = () => {
    timers.forEach(clearTimeout); timers = [];
    imgs.forEach((im) => { im.classList.add('no-anim'); im.classList.remove('is-in', 'is-gone'); });
    void stage.offsetWidth;   // aplica el estado inicial sin animar
    imgs.forEach((im) => im.classList.remove('no-anim'));
  };
  const play = () => {
    reset();
    let t = 300;
    imgs.forEach((im, i) => {
      later(() => im.classList.add('is-in'), t);
      if (i > 0) later(() => imgs.slice(0, i).forEach((x) => x.classList.add('is-gone')), t + BUILD_WIPE);
      t += BUILD_WIPE + BUILD_GAP;
    });
    // el logo final se queda y, tras una pausa, se desvanece y vuelve a empezar
    later(() => imgs[imgs.length - 1].classList.add('is-gone'), t + BUILD_HOLD);
    later(() => { if (running) play(); }, t + BUILD_HOLD + 700);
  };
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.5) { if (!running) { running = true; play(); } }
    else if (!e.isIntersecting && running) { running = false; reset(); }
  }, { threshold: [0, 0.5] });
  io.observe(stage);
  buildRuns.push({ stop: () => { running = false; io.disconnect(); timers.forEach(clearTimeout); } });
}

// Empareja las fotos verticales seguidas de dos en dos (escritorio: dos a lo ancho).
// Una vertical sin pareja, las horizontales y los vídeos van a todo el ancho.
function pairVerticals(container) {
  const figs = [...container.children];
  figs.forEach((f) => f.classList.remove('is-half'));
  for (let i = 0; i < figs.length - 1; i++) {
    if (figs[i].dataset.orient === 'v' && figs[i + 1].dataset.orient === 'v'
      && !figs[i].dataset.solo && !figs[i + 1].dataset.solo) {
      figs[i].classList.add('is-half');
      figs[i + 1].classList.add('is-half');
      i++;
    }
  }
}

// ---------- Contenido (content.json) ----------
function loadContent() {
  // Vista previa del admin: espera el borrador que le manda la ventana del admin
  if (new URLSearchParams(location.search).has('preview') && window.parent !== window) {
    return new Promise((resolve) => {
      window.addEventListener('message', (e) => {
        if (e.origin !== location.origin || !e.data || e.data.type !== 'cms-preview') return;
        PREVIEW_MAP = e.data.files || {};
        resolve(e.data.content);
      });
      window.parent.postMessage({ type: 'cms-ready' }, location.origin);
    });
  }
  return fetch(`${ROOT}content.json`, { cache: 'no-cache' }).then((r) => r.json());
}

function renderSite(c) {
  c = V.apply(c);   // proyectos y textos de esta versión (web o portfolio)
  const $ = (id) => document.getElementById(id);
  const site = c.site;
  EMAIL = site.email;
  PROJECTS = {};
  c.projects.forEach((p) => { PROJECTS[p.id] = p; });

  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };

  // ---- Cabecera: logotipo (imagen subida o el nombre animado), rol y menú ----
  const logo = $('logo');
  if (site.logo) {
    const img = el('img');
    img.src = R(site.logo);
    img.alt = 'Pablo Martín';
    if (site.logoHeight) img.style.setProperty('--logo-h', `${parseFloat(site.logoHeight)}px`);
    logo.replaceChildren(img);
    logo.classList.add('has-image');
  }
  $('siteRole').textContent = site.role;
  const nav = site.nav && site.nav.length ? site.nav : [{ label: 'About', url: '#about' }, { label: 'Contact', url: '#contact' }];
  const navLink = (l, inProject) => {
    const a = el('a', '', l.label);
    a.href = l.url;
    if (/^#./.test(l.url)) { if (inProject) a.dataset.goto = l.url.slice(1); }
    else { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  };
  $('siteNav').replaceChildren(...nav.map((l) => navLink(l, false)));
  $('pvNav').replaceChildren(...nav.map((l) => navLink(l, true)));

  // ---- Contenido ----
  $('introText').textContent = site.intro;
  $('aboutLead').textContent = site.aboutLead;
  // columnas de About: las ocultas o vacías no se muestran
  const cols = (site.aboutCols || []).filter((col) => col.show !== false && (col.items || []).length);
  const colsBox = $('aboutCols');
  colsBox.replaceChildren(...cols.map((col) => {
    const d = el('div');
    if (col.title) d.append(el('h3', '', col.title));
    const ul = el('ul');
    col.items.forEach((t) => ul.append(el('li', '', t)));
    d.append(ul);
    return d;
  }));
  colsBox.style.setProperty('--cols', Math.min(cols.length, 4) || 1);
  colsBox.hidden = !cols.length;
  // bloques extra debajo de About (título a la izquierda y texto a la derecha, como About)
  const blocks = (site.blocks || []).filter((b) => b.show !== false && (b.title || b.text));
  $('extraBlocks').replaceChildren(...blocks.map((b, i) => {
    const sec = el('section', 'about extra-block');
    sec.id = `bloque-${i + 1}`;
    sec.append(el('h2', 'section-label', b.title || ''));
    const body = el('div', 'about-body');
    String(b.text || '').split(/\n\s*\n/).filter(Boolean).forEach((par, k) => body.append(el('p', k === 0 ? 'about-lead' : 'extra-text', par)));
    sec.append(body);
    return sec;
  }));

  const mail = `mailto:${site.email}`;
  $('mailLink').textContent = site.email;
  $('mailLink').href = mail;
  // el botón de contacto abre el formulario si hay enlace; si no, el correo
  const ctaUrl = (site.ctaUrl || '').trim();
  ['footerCta', 'stickyCta'].forEach((id) => {
    const a = $(id);
    a.href = ctaUrl ? R(ctaUrl) : mail;
    if (ctaUrl) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
  });
  $('footerCtaText').textContent = site.cta;
  $('stickyCtaText').textContent = site.cta;
  $('footerLinks').replaceChildren(...site.links.map((l) => {
    const item = document.createElement('li');
    const a = document.createElement('a');
    a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.label;
    item.appendChild(a);
    return item;
  }));
  $('footerCopy').textContent = site.copyright;

  // Google Analytics: solo con un ID en el CMS y si el visitante acepta las cookies
  setupAnalytics((site.gaId || '').trim());

  // los proyectos marcados como ocultos en el CMS no salen en la web
  $('projectsGrid').replaceChildren(...c.projects.filter((p) => !p.hidden && !p.case).map((p) => {
    const a = document.createElement('a');
    a.href = '#';
    a.className = 'project';
    a.dataset.id = p.id;
    const m = document.createElement('div');
    m.className = 'project-media';
    const img = document.createElement('img');
    img.src = R(p.cover);
    img.alt = p.coverAlt || p.title;
    img.loading = 'lazy';
    m.appendChild(img);
    const h = document.createElement('h2');
    h.className = 'project-title';
    h.textContent = p.title;
    const t = document.createElement('p');
    t.className = 'project-tags';
    t.textContent = p.tags;
    a.append(m, h, t);
    return a;
  }));
  V.render(c);
}

// ---------- Foto de la home: cae con gravedad y se puede arrastrar y lanzar ----------
function initPhoto({ drop = true } = {}) {
  const img = document.getElementById('introPhoto');
  const intro = img && img.closest('.intro');
  if (!img || !intro) return;
  // La foto se mueve por toda la página (coordenadas del body): cae por encima de los proyectos
  // y se apoya en la presentación del About; si la arrastras fuera de ella, cae hasta el pie.
  const box = document.body;
  const G = 2600;            // gravedad (px/s²)
  const BOUNCE = 0.38;       // rebote contra el suelo
  const WALL = 0.5;          // rebote contra los lados
  const FRICTION = 0.86;     // rozamiento al tocar el suelo
  const GAP = 10;            // hueco entre la foto y el texto en el que se apoya
  const label = document.querySelector('#about .section-label');
  const lead = document.getElementById('aboutLead');
  const footer = document.getElementById('contact');
  let size = 0, floor = 0, bottom = 0, ledge = 0, tL = 0, tR = 0, tB = 0, minX = 0, maxX = 0, minY = 0;
  let x = 0, y = 0, vx = 0, vy = 0, a = 0, va = 0;
  let dragging = false, raf = 0, last = 0, rest = null;
  let grab = { dx: 0, dy: 0 }, hist = [];
  let gx = 0;                // gravedad lateral al inclinar el móvil
  let landX = 0;             // dónde cae al cargar: sobre la presentación

  const textBox = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const measure = () => {
    size = img.offsetWidth;
    const br = box.getBoundingClientRect();
    const ir = intro.getBoundingClientRect();
    minX = ir.left - br.left; maxX = ir.right - br.left - size;
    // Obstáculo: el texto "About" + la presentación (caja real de las letras)
    // (en móvil "About" va encima de la presentación y cuenta; en escritorio va al lado y no)
    const lr = textBox(lead), st = textBox(label);
    const sr = st.bottom <= lr.top + 2 ? st : lr;
    tL = Math.min(lr.left, sr.left) - br.left; tR = Math.max(lr.right, sr.right) - br.left;
    const top = Math.min(lr.top, sr.top) - br.top;
    const fs = parseFloat(getComputedStyle(lead).fontSize);
    ledge = top + fs * 0.2 - GAP - size;            // encima de las letras, a 10 px
    tB = Math.max(lr.bottom, sr.bottom) - br.top;
    landX = Math.max(minX, Math.min(maxX, lr.left - br.left + Math.min(lr.width - size, lr.width * 0.55)));
    const fr = footer.getBoundingClientRect();
    bottom = fr.bottom - br.top - size - 12;       // el suelo: el final del pie
    minY = -size - 40;
  };
  const over = () => x + size > tL && x < tR;
  // Suelo: la presentación hace de repisa (si la foto viene desde arriba); si no, el pie
  const floorAt = (py) => ((over() && py <= ledge + 1) ? ledge : bottom);
  const draw = () => { img.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${a}deg)`; };

  const step = (t) => {
    const dt = Math.min(0.032, (t - last) / 1000 || 0.016);
    last = t;
    if (!dragging) {
      const py = y, px = x;
      vy += G * dt;
      vx += gx * dt;
      x += vx * dt; y += vy * dt; a += va * dt;
      if (x < minX) { x = minX; vx = -vx * WALL; }
      if (x > maxX) { x = maxX; vx = -vx * WALL; }
      if (y < minY) { y = minY; vy = 0; }
      // a la altura del texto, el texto hace de pared: la foto no se mete delante de él
      if (py > ledge + 1 && py < tB && over()) {
        if (px >= tR - 1) { x = tR; vx = Math.abs(vx) * WALL; }
        else if (px + size <= tL + 1) { x = tL - size; vx = -Math.abs(vx) * WALL; }
      }
      floor = floorAt(py);
      if (y >= floor) {
        y = floor;
        vy = Math.abs(vy) > 120 ? -vy * BOUNCE : 0;
        vx *= gx ? Math.max(0, 1 - 2.2 * dt) : FRICTION;   // con el móvil inclinado, desliza
        va = va * 0.6 - a * 9;                              // al tocar el suelo se va enderezando
      }
      if (y === floor && vy === 0) va += ((gx / G) * 10 - a) * 30 * dt - va * 6 * dt;
      rest = y === floor ? (floor === ledge ? 'ledge' : 'bottom') : null;
      draw();
      const still = !gx && y === floor && vy === 0 && Math.abs(vx) < 4 && Math.abs(va) < 2 && Math.abs(a) < 0.3;
      if (still) { a = 0; vx = 0; va = 0; draw(); raf = 0; return; }
    }
    raf = requestAnimationFrame(step);
  };
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

  // Posición inicial: cae desde arriba de la pantalla hasta la presentación
  measure();
  x = landX;
  if (drop) { y = Math.max(minY, window.scrollY - size - 40); a = -12; va = 30; } else { y = ledge; rest = 'ledge'; }
  draw();
  img.classList.add('is-ready');
  if (drop) run();

  // Si la página cambia de alto (fotos que cargan, fuentes…), la foto sigue apoyada donde estaba
  const relayout = () => {
    const was = rest;
    measure();
    x = Math.max(minX, Math.min(x, maxX));
    if (was === 'ledge' && over()) y = ledge;
    else if (was === 'bottom') y = bottom;
    draw(); run();
  };
  new ResizeObserver(relayout).observe(document.querySelector('main'));

  // Arrastrar y lanzar
  img.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    img.setPointerCapture(e.pointerId);
    measure();
    dragging = true;
    img.classList.add('is-dragging');
    const r = box.getBoundingClientRect();
    grab = { dx: e.clientX - r.left - x, dy: e.clientY - r.top - y };
    hist = [{ t: performance.now(), x, y }];
    vx = vy = 0;
    run();
  });
  img.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const r = box.getBoundingClientRect();
    const nx = Math.max(minX, Math.min(maxX, e.clientX - r.left - grab.dx));
    const ny = Math.max(minY, Math.min(bottom, e.clientY - r.top - grab.dy));
    a += ((nx - x) * 0.25 - a) * 0.2;   // se inclina un poco hacia donde la mueves
    x = nx; y = ny;
    hist.push({ t: performance.now(), x, y });
    if (hist.length > 6) hist.shift();
    draw();
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    img.classList.remove('is-dragging');
    askTilt();
    const h0 = hist[0], h1p = hist[hist.length - 1];
    const dt = Math.max(0.016, (h1p.t - h0.t) / 1000);
    vx = Math.max(-2500, Math.min(2500, (h1p.x - h0.x) / dt));
    vy = Math.max(-2500, Math.min(2500, (h1p.y - h0.y) / dt));
    va = vx * 0.08;
    run();
  };
  img.addEventListener('pointerup', release);
  img.addEventListener('pointercancel', release);
  // Inclinar el móvil: la foto se desliza hacia el lado que baja
  const onTilt = (e) => {
    if (e.gamma == null) return;
    const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
    let t = ang === 90 ? e.beta : ang === 270 || ang === -90 ? -e.beta : ang === 180 ? -e.gamma : e.gamma;
    t = Math.max(-60, Math.min(60, t));
    const ngx = Math.abs(t) < 7 ? 0 : G * Math.sin((t - Math.sign(t) * 7) * Math.PI / 180);   // zona muerta: quieta si está casi recto
    if (ngx !== gx) { gx = ngx; if (gx) run(); }
  };
  // En el móvil se escucha la inclinación; el iPhone además pide permiso, y solo se puede pedir tras un toque en la foto
  let asked = false;
  const askTilt = () => {
    if (asked || typeof DeviceOrientationEvent === 'undefined' || typeof DeviceOrientationEvent.requestPermission !== 'function') return;
    asked = true;
    DeviceOrientationEvent.requestPermission().catch(() => { asked = false; });   // si no se pudo pedir, se vuelve a intentar en el siguiente toque
  };
  if (matchMedia('(pointer: coarse)').matches) {
    window.addEventListener('deviceorientation', onTilt);
    // Safari solo deja pedir el permiso al soltar un toque (no al apoyarlo): se pide con el primer toque en cualquier sitio
    document.addEventListener('touchend', askTilt, { passive: true });
    document.addEventListener('click', askTilt);
  }
  window.addEventListener('resize', relayout);
}

// ---------- Animación de entrada ----------
const ANIM = document.documentElement.classList.contains('anim');
const T0 = performance.now();
const LOADER_MS = 1150;   // lo que tarda la línea en cruzar
let revealIO = null;
let pageReady = false;

// Marca un elemento para que se revele (como una línea que se abre) al entrar en pantalla
function reveal(el, target = el) {
  if (!ANIM) return;
  target.classList.add('rv');
  el._rvTarget = target;
  if (revealIO) revealIO.observe(el);
}
function setupReveal() {
  if (!ANIM || !('IntersectionObserver' in window)) {
    document.querySelectorAll('.rv').forEach((x) => x.classList.add('in'));
    return;
  }
  let batch = 0;
  let batchTimer = null;
  revealIO = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e) => {
      const el = e.target;
      // escalonado entre los que entran a la vez
      el._rvTarget.style.setProperty('--rv-d', `${Math.min(batch++, 6) * 0.09}s`);
      el.style.setProperty('--rv-d', el._rvTarget.style.getPropertyValue('--rv-d'));
      el.classList.add('in');
      el._rvTarget.classList.add('in');
      revealIO.unobserve(el);
    });
    clearTimeout(batchTimer);
    batchTimer = setTimeout(() => { batch = 0; }, 120);
  }, { rootMargin: '0px 0px -6% 0px' });
}

function positionLoaderLine() {
  const h = document.querySelector('.site-header');
  const line = document.querySelector('.loader-line');
  if (h && line) line.style.setProperty('--loader-y', `${Math.round(h.getBoundingClientRect().bottom) - 1}px`);
}

document.addEventListener('DOMContentLoaded', () => {
  positionLoaderLine();
  loadContent().then((c) => {
    renderSite(c);
    initSite();
    const cards = [...document.querySelectorAll('.project')];
    cards.forEach((card) => reveal(card, card.querySelector('.project-media')));   // quedan cerradas (como una línea) hasta que les toque
    const start = () => {
      pageReady = true;
      document.documentElement.classList.add('is-loaded');
      setupReveal();
      setTimeout(() => initPhoto(), 350);   // la foto cae cuando aparece el titular
      // las cards empiezan a abrirse justo cuando la cabecera aparece
      setTimeout(() => cards.forEach((card) => revealIO && revealIO.observe(card)), 250);
      // al terminar, se quitan los retrasos para que los hover respondan al instante
      setTimeout(() => document.querySelectorAll('.project.in').forEach((card) => { card.style.removeProperty('--rv-d'); card.querySelector('.project-media').style.removeProperty('--rv-d'); }), 3000);
    };
    if (!ANIM) { document.documentElement.classList.add('is-loaded'); initPhoto({ drop: false }); return; }
    setTimeout(start, Math.max(0, LOADER_MS - (performance.now() - T0)));
  }).catch((err) => {
    document.documentElement.classList.add('is-loaded');
    console.error('No se pudo cargar content.json', err);
  });
});

function initSite() {
  const view = document.getElementById('projectView');
  const $ = (id) => document.getElementById(id);
  let lastTrigger = null;

  function openProject(id, trigger) {
    const p = PROJECTS[id];
    if (!p) return;
    $('pvTitle').textContent = p.title;
    $('pvSubtitle').textContent = p.subtitle;
    $('pvDesc').textContent = p.desc;
    $('pvClient').textContent = p.client;
    $('pvCategory').textContent = p.category;
    $('pvYear').textContent = p.year;

    const media = $('pvMedia');
    stopFlips();
    stopDraws();
    stopBuilds();
    // en móvil, un proyecto puede tener otro orden de fotos (mediaMobile en content.json)
    const list = (p.mediaMobile && matchMedia('(max-width: 760px)').matches) ? p.mediaMobile : p.media;
    media.replaceChildren(...(p.case ? [V.renderCase(p)] : []), ...list.map((src, i) => {
      const fig = document.createElement('figure');
      if (isFlip(src)) {
        buildFlip(fig, src, p.title);
      } else if (isBuild(src)) {
        buildBuild(fig, src, p.title);
      } else if (isAnim(src)) {
        buildAnim(fig, src);
      } else if (isRow(src)) {
        fig.classList.add('is-row');
        src.slice(4).split('|').forEach((s, k) => {
          if (isAnim(s)) {   // animación dentro de la fila (cuadrada)
            const box = document.createElement('div');
            box.className = 'row-anim';
            box.style.flex = '1 1 0';
            fig.appendChild(box);
            buildAnim(box, s);
            return;
          }
          const img = document.createElement('img');
          img.alt = `${p.title}, imagen ${i + 1}.${k + 1}`;
          img.style.flex = '1 1 0';
          img.addEventListener('load', () => {
            img.style.flex = `${img.naturalWidth / img.naturalHeight} 1 0`;
          });
          img.src = R(s);
          fig.appendChild(img);
        });
      } else if (isVideo(src)) {
        fig.classList.add('is-video');
        const video = document.createElement('video');
        video.src = R(src);
        if (!PREVIEW_MAP[src]) video.poster = R(src.replace(/\.mp4$/, '-poster.jpg'));
        video.muted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('aria-label', `${p.title}, vídeo`);
        // Vídeo vertical: se empareja con otra foto vertical igual que las imágenes
        video.addEventListener('loadedmetadata', () => {
          if (video.videoHeight > video.videoWidth) {
            fig.dataset.orient = 'v';
            fig.classList.add('is-tall');
            pairVerticals(media);
          }
        });
        fig.appendChild(video);
        video.play().catch(() => {});
      } else if (isFull(src)) {
        // Sola a todo el ancho (no se empareja aunque sea vertical)
        const img = document.createElement('img');
        img.alt = `${p.title}, imagen ${i + 1}`;
        img.addEventListener('load', () => {
          fig.dataset.orient = img.naturalHeight > img.naturalWidth ? 'v' : 'h';
          fig.dataset.solo = '1';
          pairVerticals(media);
        });
        img.src = R(src.slice(5));
        fig.appendChild(img);
      } else {
        const img = document.createElement('img');
        img.alt = `${p.title}, imagen ${i + 1}`;
        img.addEventListener('load', () => {
          fig.dataset.orient = img.naturalHeight > img.naturalWidth ? 'v' : 'h';
          pairVerticals(media);
        });
        if (DRAWN[src]) { img.dataset.full = R(src); buildDrawn(fig, img, DRAWN[src]); }
        else { img.src = R(src); fig.appendChild(img); }
      }
      return fig;
    }));
    media.scrollTop = 0;
    view.scrollTop = 0;
    if (pageReady) media.querySelectorAll(':scope > figure').forEach((fig) => reveal(fig));

    if (trigger) lastTrigger = trigger;
    view.classList.add('active');
    view.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('pvClose').focus();
  }

  V.ready(openProject);

  function closeProject({ restoreFocus = true } = {}) {
    stopFlips();
    stopDraws();
    stopBuilds();
    view.querySelectorAll('video').forEach((v) => v.pause());
    view.classList.remove('active');
    view.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (restoreFocus && lastTrigger) lastTrigger.focus({ preventScroll: false });
  }

  // About y Contact dentro de un proyecto: cierra el proyecto y baja a esa sección
  view.addEventListener('click', (e) => {
    const a = e.target.closest('[data-goto]');
    if (!a) return;
    e.preventDefault();
    closeProject({ restoreFocus: false });
    const target = document.getElementById(a.dataset.goto);
    if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  });

  document.querySelectorAll('.project').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openProject(el.dataset.id, el);
    });
  });

  // Hover en las cards: si el proyecto tiene varias fotos, van alternando cada 500 ms
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // (en móvil no alternan: con dos columnas saltarían dos a la vez)

  document.querySelectorAll('.project').forEach((el) => {
    const p = PROJECTS[el.dataset.id];
    const img = el.querySelector('.project-media img');
    if (!p || !img || reduceMotion) return;

    const cover = img.getAttribute('src');
    const skip = p.cardSkip || [];
    const frames = [cover, ...p.media.flatMap((src) => (isRow(src) ? src.slice(4).split('|') : [src]))
      .map((src) => src.replace(/^full:/, ''))
      .filter((src) => src !== p.cover && !isVideo(src) && !isFlip(src) && !isBuild(src) && !isAnim(src) && !skip.includes(src))
      .map((src) => R(CARD_ALT[src] || src)), ...(CARD_EXTRA[el.dataset.id] || []).map(R)];
    if (frames.length < 2) return;

    let timer = null;
    let i = 0;
    let preloaded = false;

    const start = () => {
      if (!preloaded) {
        frames.forEach((src) => { new Image().src = src; });
        preloaded = true;
      }
      clearInterval(timer);
      // Primer salto al instante, después cada 500 ms
      i = 1;
      img.src = frames[i];
      timer = setInterval(() => {
        i = (i + 1) % frames.length;
        img.src = frames[i];
      }, 500);
    };

    const stop = () => {
      clearInterval(timer);
      timer = null;
      img.src = cover;
    };

    // Ratón: al pasar por encima
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') start(); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') stop(); });

  });

  $('pvClose').addEventListener('click', closeProject);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && view.classList.contains('active') && !lb.classList.contains('open')) closeProject();
  });

  // ---------- Visor de fotos: a pantalla completa, con zoom ----------
  // Escritorio: clic o rueda para ampliar, arrastrar para mover, ← → para pasar.
  // Móvil: pellizcar o doble toque para ampliar, deslizar para pasar.
  const lb = $('lightbox'), lbStage = $('lbStage'), lbImg = $('lbImg'), lbCount = $('lbCount');
  let lbList = [], lbIdx = 0, lbFrom = null;
  const Z = { s: 1, x: 0, y: 0 };
  const ZMAX = 5, ZCLICK = 2.5;

  const zoomables = () => [...$('pvMedia').querySelectorAll('img')]
    .filter((im) => !im.closest('.build-stage, .is-flip'));
  $('pvMedia').addEventListener('click', (e) => {
    const im = e.target.closest('img');
    if (im && zoomables().includes(im)) openLb(im);
  });
  $('pvMedia').addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('img.zoomable')) { e.preventDefault(); openLb(e.target); }
  });
  // marca las fotos ampliables (cursor y teclado) cada vez que se abre un proyecto
  new MutationObserver(() => zoomables().forEach((im) => {
    if (im.classList.contains('zoomable')) return;
    im.classList.add('zoomable');
    im.tabIndex = 0;
    im.setAttribute('role', 'button');
  })).observe($('pvMedia'), { childList: true, subtree: true });

  function applyZ(anim) {
    lbImg.style.transition = anim ? 'transform .35s cubic-bezier(.2,.8,.2,1)' : 'none';
    lbImg.style.transform = `translate(${Z.x}px, ${Z.y}px) scale(${Z.s})`;
    lb.classList.toggle('is-zoomed', Z.s > 1.01);
  }
  function clampZ() {
    const w = lbImg.offsetWidth * Z.s, h = lbImg.offsetHeight * Z.s;
    const mx = Math.max(0, (w - lbStage.clientWidth) / 2), my = Math.max(0, (h - lbStage.clientHeight) / 2);
    Z.x = Math.min(mx, Math.max(-mx, Z.x));
    Z.y = Math.min(my, Math.max(-my, Z.y));
  }
  // amplía manteniendo quieto el punto (px, py) de la pantalla
  function zoomAt(ns, px, py, anim) {
    ns = Math.min(ZMAX, Math.max(1, ns));
    const r = lbStage.getBoundingClientRect();
    const cx = px - r.left - r.width / 2, cy = py - r.top - r.height / 2;
    Z.x = cx - (cx - Z.x) * (ns / Z.s);
    Z.y = cy - (cy - Z.y) * (ns / Z.s);
    Z.s = ns;
    if (ns === 1) { Z.x = 0; Z.y = 0; }
    clampZ();
    applyZ(anim);
  }
  function resetZ(anim) { Z.s = 1; Z.x = 0; Z.y = 0; applyZ(anim); }

  function showLb(i) {
    lbIdx = (i + lbList.length) % lbList.length;
    const im = lbList[lbIdx];
    resetZ(false);
    lbImg.src = im.dataset.full || im.currentSrc || im.src;
    lbImg.alt = im.alt;
    lbCount.textContent = lbList.length > 1 ? `${lbIdx + 1} / ${lbList.length}` : '';
    lb.classList.toggle('is-single', lbList.length < 2);
  }
  function openLb(im) {
    lbList = zoomables();
    lbFrom = im;
    showLb(lbList.indexOf(im));
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    $('lbClose').focus();
  }
  function closeLb() {
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    resetZ(false);
    if (lbFrom) lbFrom.focus({ preventScroll: true });
  }
  $('lbClose').addEventListener('click', closeLb);
  $('lbPrev').addEventListener('click', () => showLb(lbIdx - 1));
  $('lbNext').addEventListener('click', () => showLb(lbIdx + 1));
  document.addEventListener('keydown', (e) => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeLb(); }
    else if (e.key === 'ArrowRight') showLb(lbIdx + 1);
    else if (e.key === 'ArrowLeft') showLb(lbIdx - 1);
    else if (e.key === '+' || e.key === '=') { const r = lbStage.getBoundingClientRect(); zoomAt(Z.s * 1.5, r.left + r.width / 2, r.top + r.height / 2, true); }
    else if (e.key === '-') { const r = lbStage.getBoundingClientRect(); zoomAt(Z.s / 1.5, r.left + r.width / 2, r.top + r.height / 2, true); }
  });

  // rueda / trackpad
  lbStage.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(Z.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX, e.clientY, false);
  }, { passive: false });

  // ratón y dedos con Pointer Events
  const ptrs = new Map();
  let g = null, lastTap = 0;
  lbStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    lbStage.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...ptrs.values()];
    if (pts.length === 1) {
      g = { type: 'one', sx: e.clientX, sy: e.clientY, x0: Z.x, y0: Z.y, t: Date.now(), moved: false, onImg: e.target === lbImg };
    } else if (pts.length === 2) {
      const [a, b] = pts;
      g = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), s0: Z.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x0: Z.x, y0: Z.y, moved: true };
    }
  });
  lbStage.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId) || !g) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...ptrs.values()];
    if (g.type === 'pinch' && pts.length === 2) {
      const [a, b] = pts;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      // primero se aplica el desplazamiento de los dedos, después la escala alrededor de su centro
      Z.s = g.s0; Z.x = g.x0 + (mx - g.mx); Z.y = g.y0 + (my - g.my);
      const ns = Math.min(ZMAX, Math.max(1, g.s0 * d / g.d0));
      const r = lbStage.getBoundingClientRect();
      const cx = mx - r.left - r.width / 2, cy = my - r.top - r.height / 2;
      Z.x = cx - (cx - Z.x) * (ns / Z.s); Z.y = cy - (cy - Z.y) * (ns / Z.s); Z.s = ns;
      clampZ(); applyZ(false);
      return;
    }
    if (g.type !== 'one') return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
    if (!g.moved) return;
    if (Z.s > 1.01) {              // ampliada: arrastrar mueve la foto
      Z.x = g.x0 + dx; Z.y = g.y0 + dy; clampZ(); applyZ(false);
      lb.classList.add('is-panning');
    } else if (lbList.length > 1) { // sin ampliar: deslizar para pasar de foto
      lbImg.style.transition = 'none';
      lbImg.style.transform = `translateX(${dx}px)`;
    }
  });
  const endPtr = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    lb.classList.remove('is-panning');
    if (!g) return;
    if (g.type === 'pinch') {
      if (ptrs.size === 1) {          // queda un dedo: sigue moviendo desde aquí
        const [p] = [...ptrs.values()];
        g = { type: 'one', sx: p.x, sy: p.y, x0: Z.x, y0: Z.y, t: 0, moved: true };
      } else { if (Z.s < 1.05) resetZ(true); g = null; }
      return;
    }
    const dx = e.clientX - g.sx;
    if (g.moved) {
      if (Z.s <= 1.01 && lbList.length > 1) {
        if (Math.abs(dx) > 60) showLb(lbIdx + (dx < 0 ? 1 : -1));
        else resetZ(true);
      }
    } else if (e.type === 'pointerup') {
      const now = Date.now();
      if (e.pointerType === 'mouse') {
        if (!g.onImg) closeLb();                       // clic fuera de la foto: cerrar
        else if (Z.s > 1.01) resetZ(true);
        else zoomAt(ZCLICK, e.clientX, e.clientY, true);
      } else if (now - lastTap < 300) {               // doble toque
        lastTap = 0;
        if (Z.s > 1.01) resetZ(true); else zoomAt(ZCLICK, e.clientX, e.clientY, true);
      } else {
        lastTap = now;
      }
    }
    g = null;
  };
  lbStage.addEventListener('pointerup', endPtr);
  lbStage.addEventListener('pointercancel', endPtr);
  window.addEventListener('resize', () => { if (lb.classList.contains('open')) { clampZ(); applyZ(false); } });

  // Logo animado: se contrae a P—M al hacer scroll y se despliega arriba o al pasar el ratón
  const logo = $('logo');
  const rests = logo.querySelectorAll('.logo-rest');
  const measure = () => rests.forEach((r) => r.style.setProperty('--w', r.scrollWidth + 'px'));
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener('resize', measure);

  let hovering = false;
  const update = () => {
    logo.classList.toggle('is-collapsed', window.scrollY > 40 && !hovering);
  };
  window.addEventListener('scroll', update, { passive: true });
  logo.addEventListener('mouseenter', () => { hovering = true; update(); });
  logo.addEventListener('mouseleave', () => { hovering = false; update(); });
  logo.addEventListener('focus', () => { hovering = true; update(); });
  logo.addEventListener('blur', () => { hovering = false; update(); });
  logo.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  update();

  // Copiar email
  // Botón fijo en móvil: visible a partir de 1/4 de la página, oculto cuando el pie ya se ve
  const cta = $('stickyCta');
  // se esconde cuando ya se ve el botón de About o el pie (y desde ahí hacia abajo)
  const inlineCta = $('footerCta');
  let footerVisible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      footerVisible = entry.isIntersecting || entry.boundingClientRect.top < 0;
      updateCta();
    }).observe(inlineCta);
  }
  function updateCta() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const show = window.scrollY > scrollable * 0.25 && !footerVisible
      && !view.classList.contains('active');
    cta.classList.toggle('is-visible', show);
    cta.setAttribute('aria-hidden', show ? 'false' : 'true');
    cta.tabIndex = show ? 0 : -1;
  }
  window.addEventListener('scroll', updateCta, { passive: true });
  window.addEventListener('resize', updateCta);
  updateCta();

  const toast = $('toast');
  $('copyEmailBtn').addEventListener('click', () => {
    const show = (msg) => {
      toast.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2500);
    };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(EMAIL)
        .then(() => show('Email copiado'))
        .catch(() => selectEmail(show));
    } else {
      selectEmail(show);
    }
  });

  function selectEmail(show) {
    const range = document.createRange();
    range.selectNodeContents($('mailLink'));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    show('Selecciona y copia el email');
  }
}


// ---------- Cookies y Google Analytics ----------
function setupAnalytics(id) {
  const bar = document.getElementById('cookieBar');
  const open = document.getElementById('cookieOpen');
  if (!bar || !open) return;
  const valid = /^G-[A-Z0-9]+$/i.test(id);
  document.getElementById('cookieOpenWrap').hidden = !valid;
  if (!valid) { bar.hidden = true; return; }
  const KEY = 'cookies-analytics';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  let loaded = false;
  const load = () => {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });
    const sc = document.createElement('script');
    sc.async = true;
    sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(sc);
  };
  const choice = get();
  if (choice === 'si') load();
  bar.hidden = choice === 'si' || choice === 'no';
  document.getElementById('cookieYes').onclick = () => { set('si'); bar.hidden = true; load(); };
  document.getElementById('cookieNo').onclick = () => {
    set('no'); bar.hidden = true;
    // si ya estaban activas, se borran y se deja de medir al recargar
    if (loaded) {
      document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga/.test(n))
        .forEach((n) => { document.cookie = `${n}=; Max-Age=0; path=/; domain=.${location.hostname}`; document.cookie = `${n}=; Max-Age=0; path=/`; });
    }
  };
  open.onclick = () => { bar.hidden = false; };
}
