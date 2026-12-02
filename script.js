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
    images: ['flip:~images/lavara/lavara.svg|images/lavara/hoja.svg|images/lavara/lv.svg|images/lavara/olivar.svg', 'images/lavara.png', 'images/lavara-lujo.jpg', 'images/lavara-etiqueta.jpg'],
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
    images: ['images/la-despensa-video.mp4', 'images/la-despensa.jpg', 'images/la-despensa-fachada.jpg', 'images/la-despensa-cafe.jpg', 'images/la-despensa-packaging.jpg'],
    desc: 'Identidad de marca para un colmado pensado para disfrutar del producto local y el tardeo en pleno centro de Málaga. Un concepto visual cálido y auténtico.'
  }
};

const EMAIL = 'hola@pablomartin.design';

const isVideo = (src) => /\.mp4$/i.test(src);
const isFlip = (src) => src.startsWith('flip:');

// Logos que giran sobre su eje vertical: al quedar de canto (90°) se cambia al siguiente.
const FLIP_HOLD = 1600;   // tiempo que se ve cada logo (ms)
const FLIP_TURN = 380;    // duración de cada medio giro (ms)
const FADE = 450;         // duración de cada fundido del logotipo LAVARA (ms)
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
    media.replaceChildren(...p.images.map((src, i) => {
      const fig = document.createElement('figure');
      if (isFlip(src)) {
        buildFlip(fig, src, p.title);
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
        fig.appendChild(video);
        video.play().catch(() => {});
      } else {
        const img = document.createElement('img');
        img.alt = `${p.title}, imagen ${i + 1}`;
        img.addEventListener('load', () => {
          fig.dataset.orient = img.naturalHeight > img.naturalWidth ? 'v' : 'h';
          pairVerticals(media);
        });
        img.src = src;
        fig.appendChild(img);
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
    const frames = [cover, ...p.images.filter((src) => src !== cover && !isVideo(src) && !isFlip(src))];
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
