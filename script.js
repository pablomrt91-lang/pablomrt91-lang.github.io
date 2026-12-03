/**
 * PABLO MARTÍN — PORTFOLIO
 * Para añadir un proyecto: añade una entrada aquí y un <a class="project" data-id="..."> en index.html.
 */

const PROJECTS = {
  p1: {
    title: 'Lavara',
    subtitle: 'Aceite de oliva virgen extra de alta montaña, D.O.P. Priego de Córdoba',
    category: 'Branding, Packaging',
    client: 'Lavara Olivos',
    year: '2025',
    // 'flip:' = animación de logos que giran sobre su eje (cada giro descubre el siguiente).
    // Un logo con '~' delante no gira: aparece y desaparece con un fundido.
    images: ['flip:~images/lavara/lavara.svg|images/lavara/hoja.svg|images/lavara/lv.svg|images/lavara/olivar.svg', 'images/lavara-botella-giro.mp4', 'images/lavara-lujo.jpg', 'row:images/lavara-campo.webp|images/lavara-olivo.webp', 'images/lavara-etiqueta.jpg'],
    desc: 'Identidad de marca, envase y etiquetado para un aceite de oliva virgen extra de alta montaña acogido a la Denominación de Origen Protegida Priego de Córdoba. Un estilo contemporáneo con raíz artesanal.'
  },
  p2: {
    title: 'Botón Rojo',
    subtitle: 'Cartel oficial del cortometraje',
    category: 'Cartel de cine',
    client: 'Virginia de Luna',
    year: '2025',
    images: ['images/boton-rojo-cine-1.webp', 'images/boton-rojo-cine-2.webp', 'images/boton-rojo.png'],
    desc: 'Cartel oficial del cortometraje "Botón Rojo", escrito y dirigido por Virginia de Luna. Composición tipográfica expresiva y dirección de arte con un contraste cinematográfico de aire vintage.'
  },
  p3: {
    title: 'La Despensa de Victoria',
    subtitle: 'Colmado y tardeo en el centro de Málaga',
    category: 'Branding, Identidad',
    client: 'La Despensa de Victoria',
    year: '2025',
    // Los .mp4 se muestran como vídeo dentro del proyecto (no entran en el cambio de fotos de la home)
    images: ['images/la-despensa-video.mp4', 'images/la-despensa.jpg', 'images/la-despensa-fachada.jpg', 'images/la-despensa-cartel.jpg', 'images/la-despensa-entrada.jpg', 'images/la-despensa-cafe.jpg', 'images/la-despensa-packaging.jpg'],
    desc: 'Identidad de marca para un colmado pensado para disfrutar del producto local y el tardeo en pleno centro de Málaga. Un concepto visual cálido y auténtico.'
  }
};

const EMAIL = 'hola@pablomartin.design';

const isVideo = (src) => /\.mp4$/i.test(src);
const isFlip = (src) => src.startsWith('flip:');
// 'row:a|b' = varias fotos en una misma fila, a la misma altura (cada una con su proporción)
const isRow = (src) => src.startsWith('row:');
// Punto de anclaje del recorte cuando la foto va en pareja (por defecto, el centro)
const IMG_POS = { 'images/la-despensa-cartel.jpg': '50% 15%' };
// Proporción de la pareja en escritorio (por defecto 4/5): el cartel con su lámpara necesita más alto
const IMG_RATIO = { 'images/la-despensa-cartel.jpg': '2 / 3', 'images/la-despensa-entrada.jpg': '2 / 3' };
// 'plain:' = diseño plano: sobre blanco y sin recortar, como la animación del logo
const isPlain = (src) => src.startsWith('plain:');

// Logos que giran sobre su eje vertical: al quedar de canto (90°) se cambia al siguiente.
const FLIP_HOLD = 1200;   // tiempo que se ve cada logo (ms)
const FLIP_TURN = 300;    // duración de cada medio giro (ms)
const FADE = 350;         // duración de cada fundido del logotipo LAVARA (ms)
let flipTimers = [];

function stopFlips() {
  flipTimers.forEach(clearTimeout);
  flipTimers = [];
}

function buildFlip(fig, src, title) {
  const logos = src.slice(5).split('|').map((l) => ({ src: l.replace(/^~/, ''), fade: l.startsWith('~') }));
  logos.forEach((l) => { new Image().src = l.src; });
  fig.classList.add('is-flip');
  const img = document.createElement('img');
  img.className = 'flip-logo';
  img.alt = `${title}, logotipos`;
  fig.appendChild(img);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0;
  const later = (fn, ms) => flipTimers.push(setTimeout(fn, ms));
  const show = (l) => {
    img.src = l.src;
    img.classList.toggle('is-wordmark', l.fade);
  };
  show(logos[0]);

  const next = () => {
    const from = logos[i];
    i = (i + 1) % logos.length;
    const to = logos[i];
    if (still) { show(to); later(next, FLIP_HOLD + FLIP_TURN * 2); return; }

    if (from.fade || to.fade) {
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
  later(next, FLIP_HOLD);
}

// Card de inicio: fotos que no salen al pasar por encima, y fotos con un encuadre propio para la card
const CARD_SKIP = ['images/lavara-etiqueta.jpg'];
const CARD_ALT = { 'images/lavara-campo.webp': 'images/lavara-campo-card.jpg' };
// Fotos que solo salen en la card (no dentro del proyecto)
const CARD_EXTRA = {};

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
  img.src = cfg.base;
  wrap.appendChild(img);
  wrap.insertAdjacentHTML('beforeend',
    `<svg class="drawn-ink" viewBox="0 0 ${w} ${h}" aria-hidden="true">` +
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}">` +
    `<path d="${cfg.d}" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</mask></defs>` +
    `<image href="${cfg.ink}" x="${cfg.box[0]}" y="${cfg.box[1]}" width="${cfg.box[2]}" height="${cfg.box[3]}" mask="url(#${id})"/></svg>`);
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
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.85) {
      fit();
      path.style.transition = `stroke-dashoffset ${DRAW_TIME}ms cubic-bezier(.55,.05,.35,1) 250ms`;
      path.style.strokeDashoffset = 0;
    } else if (!e.isIntersecting) {
      reset(); // al salir de pantalla se borra, para volver a dibujarse
    }
  }, { threshold: [0, 0.85] });
  io.observe(wrap);
  drawObservers.push(io);
}

// Empareja las fotos verticales seguidas de dos en dos (escritorio: dos a lo ancho).
// Una vertical sin pareja, las horizontales y los vídeos van a todo el ancho.
function pairVerticals(container) {
  const figs = [...container.children];
  figs.forEach((f) => f.classList.remove('is-half'));
  for (let i = 0; i < figs.length - 1; i++) {
    if (figs[i].dataset.orient === 'v' && figs[i + 1].dataset.orient === 'v') {
      figs[i].classList.add('is-half');
      figs[i + 1].classList.add('is-half');
      i++;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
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
    media.replaceChildren(...p.images.map((src, i) => {
      const fig = document.createElement('figure');
      if (isFlip(src)) {
        buildFlip(fig, src, p.title);
      } else if (isRow(src)) {
        fig.classList.add('is-row');
        src.slice(4).split('|').forEach((s, k) => {
          const img = document.createElement('img');
          img.alt = `${p.title}, imagen ${i + 1}.${k + 1}`;
          img.style.flex = '1 1 0';
          img.addEventListener('load', () => {
            img.style.flex = `${img.naturalWidth / img.naturalHeight} 1 0`;
          });
          img.src = s;
          fig.appendChild(img);
        });
      } else if (isPlain(src)) {
        fig.classList.add('is-plain');
        const img = document.createElement('img');
        img.alt = `${p.title}, diseño`;
        // vertical: se empareja con la foto siguiente (su mockup), a su izquierda
        img.addEventListener('load', () => {
          fig.dataset.orient = img.naturalHeight > img.naturalWidth ? 'v' : 'h';
          pairVerticals(media);
        });
        img.src = src.slice(6);
        fig.appendChild(img);
      } else if (isVideo(src)) {
        fig.classList.add('is-video');
        const video = document.createElement('video');
        video.src = src;
        video.poster = src.replace(/\.mp4$/, '-poster.jpg');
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
      } else {
        const img = document.createElement('img');
        img.alt = `${p.title}, imagen ${i + 1}`;
        img.addEventListener('load', () => {
          fig.dataset.orient = img.naturalHeight > img.naturalWidth ? 'v' : 'h';
          pairVerticals(media);
        });
        if (DRAWN[src]) buildDrawn(fig, img, DRAWN[src]);
        else { img.src = src; fig.appendChild(img); }
        if (IMG_POS[src]) img.style.objectPosition = IMG_POS[src];
        if (IMG_RATIO[src]) img.style.setProperty('--ar', IMG_RATIO[src]);
      }
      return fig;
    }));
    media.scrollTop = 0;
    view.scrollTop = 0;

    lastTrigger = trigger;
    view.classList.add('active');
    view.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('pvClose').focus();
  }

  function closeProject() {
    stopFlips();
    stopDraws();
    view.querySelectorAll('video').forEach((v) => v.pause());
    view.classList.remove('active');
    view.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll('.project').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openProject(el.dataset.id, el);
    });
  });

  // Hover en las cards: si el proyecto tiene varias fotos, van alternando cada 500 ms
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noHover = window.matchMedia('(hover: none)').matches;

  // Móvil: cards que alternan solo cuando su centro está a ±50 px del centro de la pantalla
  const CENTER_MARGIN = 50;
  const mobileCards = [];

  document.querySelectorAll('.project').forEach((el) => {
    const p = PROJECTS[el.dataset.id];
    const img = el.querySelector('.project-media img');
    if (!p || !img || reduceMotion) return;

    const cover = img.getAttribute('src');
    const frames = [cover, ...p.images.flatMap((src) => (isRow(src) ? src.slice(4).split('|') : [src]))
      .filter((src) => src !== cover && !isVideo(src) && !isFlip(src) && !isPlain(src) && !CARD_SKIP.includes(src))
      .map((src) => CARD_ALT[src] || src), ...(CARD_EXTRA[el.dataset.id] || [])];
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

    // Móvil (pantallas sin ratón): alterna mientras la card está en el centro de la pantalla
    if (noHover) mobileCards.push({ el, start, stop, running: false });
  });

  if (mobileCards.length) {
    let ticking = false;
    const checkCenter = () => {
      ticking = false;
      const mid = window.innerHeight / 2;
      mobileCards.forEach((c) => {
        const media = c.el.querySelector('.project-media');
        const r = media.getBoundingClientRect();
        const inside = Math.abs(r.top + r.height / 2 - mid) <= CENTER_MARGIN;
        if (inside && !c.running) { c.running = true; c.start(); }
        else if (!inside && c.running) { c.running = false; c.stop(); }
      });
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(checkCenter); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    checkCenter();
  }

  $('pvClose').addEventListener('click', closeProject);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && view.classList.contains('active')) closeProject();
  });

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
  const footer = document.querySelector('.site-footer');
  let footerVisible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      footerVisible = entry.isIntersecting;
      updateCta();
    }).observe(footer);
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
});
