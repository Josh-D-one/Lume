const MENU = [
  { cat: 'Signature', name: 'Chitarra, three tomatoes', price: 18000, img: 'chitarra.webp', text: 'Slow-roasted, fresh and reduced, on square-cut egg pasta.' },
  { cat: 'Signature', name: 'Pomodoro', price: 14000, img: 'pomodoro.webp', text: 'Tomato, olive oil, basil. Nothing else.' },
  { cat: 'Classic', name: 'Cacio e Pepe', price: 15000, img: 'cacio.webp', text: 'Pecorino and black pepper, loosened with pasta water.' },
  { cat: 'Classic', name: 'Slow-cooked ragù', price: 19000, img: 'ragu.webp', text: 'Beef, tomato and wine, left on low heat.' },
  { cat: 'Classic', name: 'Arrabbiata', price: 15000, img: 'arrabbiata.webp', text: 'Tomato, garlic and dried chilli.' },
  { cat: 'Seasonal', name: 'Squash and sage', price: 17000, img: 'squash.webp', text: 'Brown butter, roasted squash, crisp sage, pine nuts.' },
  { cat: 'Sides', name: 'Charred bread', price: 6000, img: 'bread.webp', text: 'Country loaf and olive oil.' },
  { cat: 'Sides', name: 'Bitter leaves', price: 7000, img: 'leaves.webp', text: 'Radicchio and chicory, oil and lemon.' },
];
// Opening hours by day, 0 = Sunday. null = closed.
const HOURS = [[13, 21], null, [12, 22], [12, 22], [12, 22], [12, 23], [12, 23]];

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const clamp = (v) => Math.min(1, Math.max(0, v));
const money = (n) => '₦' + n.toLocaleString('en-US');
const lagosNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));

/* ---------- Scroll story ---------- */
function initStory() {
  const tall = matchMedia('(max-aspect-ratio: 1/1)').matches;
  const marks = tall ? [0, .12, .29, .39, .56, .73] : [0, .1, .32, .45, .6, .8];
  const mix = $('.core video');
  const [pasta, fork] = $$('.reveal video');
  const nodes = $$('.node');
  mix.src = tall ? 'ingredients-tall.mp4' : 'ingredients-wide.mp4';

  const seek = (video, at) => {
    if (video.duration) video.currentTime = at * (video.duration - 0.05);
  };

  function draw(p) {
    const vp = clamp(p / 0.44);
    const now = marks.filter((m) => vp >= m).length - 1;
    const join = clamp((p - 0.47) / 0.08);
    const plate = p > 0.8;

    nodes.forEach((node, i) => {
      const a = (i * 72 - 90) * Math.PI / 180;
      const r = 42 * (1 - join);
      node.className = 'node' + (i === now ? ' now' : i < now ? ' lit' : '');
      node.style.left = 50 + r * Math.cos(a) + '%';
      node.style.top = 50 + r * Math.sin(a) + '%';
      node.style.opacity = 1 - join;
    });
    $('.ring circle').setAttribute('stroke-dasharray', `${clamp(p / 0.46)} 1`);
    $('.core').style.transform = `scale(${1 + join * 0.3})`;
    $('.stage').style.setProperty('--open', clamp((p - 0.53) / 0.1) * 120 + '%');

    pasta.toggleAttribute('hidden', plate);
    fork.toggleAttribute('hidden', !plate);
    $('.reveal h2').textContent = plate ? 'Nothing hidden.' : 'Rolled, then pressed through wire.';

    seek(mix, vp);
    seek(pasta, clamp((p - 0.55) / 0.25));
    seek(fork, clamp((p - 0.8) / 0.18));
  }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(0.45);

  gsap.registerPlugin(ScrollTrigger);
  const trigger = ScrollTrigger.create({
    trigger: '#story', start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => draw(self.progress),
  });
  [mix, pasta, fork].forEach((v) => v.addEventListener('loadedmetadata', () => draw(trigger.progress)));
  draw(0);
}

/* ---------- Menu wheel and full list ---------- */
function initMenu() {
  const wheel = $('#menu');
  let turn = 0;
  let startX = 0;

  $('.plates').innerHTML = MENU.map((d) =>
    `<button class="plate" aria-label="${d.name}"><img src="${d.img}" alt="" draggable="false"></button>`).join('');
  const plates = $$('.plate');

  const cats = [...new Set(MENU.map((d) => d.cat))];
  $('.full .cols').innerHTML = cats.map((c) => `<div><h3>${c}</h3><dl>${
    MENU.filter((d) => d.cat === c).map((d) =>
      `<div><dt>${d.name}<i></i>${money(d.price)}</dt><dd>${d.text}</dd></div>`).join('')
  }</dl></div>`).join('');

  function show() {
    const n = MENU.length;
    const dish = MENU[((turn % n) + n) % n];
    $('.title .label').textContent = `${dish.cat} · ${money(dish.price)}`;
    $('.title h2').textContent = dish.name;
    $('.title p:last-child').textContent = dish.text;
    $('.disc svg').style.transform = `rotate(${-turn * 45}deg)`;
    plates.forEach((el, i) => {
      el.style.transform = `rotate(${(i - turn) * 45}deg) translateY(calc(var(--r) * -1))`;
    });
  }
  const go = (step) => { turn += step; show(); };

  const [prev, next] = $$('.arrows button');
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  plates.forEach((el, i) => el.addEventListener('click', () => {
    const n = MENU.length;
    const at = ((turn % n) + n) % n;
    go(((i - at + n + 4) % n) - 4);
  }));
  wheel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  wheel.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  wheel.addEventListener('pointerup', (e) => {
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  });
  show();
}

/* ---------- Reservations (Firebase Firestore) ---------- */
const FB = 'https://www.gstatic.com/firebasejs/13.5.1/';
let firestore;

// Load Firebase only when someone first submits the form.
function loadFirestore() {
  firestore ??= Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-firestore.js')])
    .then(([app, fs]) => ({ fs, db: fs.getFirestore(app.initializeApp(FIREBASE_CONFIG)) }));
  return firestore;
}

function initBooking() {
  const form = $('#reserve form');
  const status = $('#reserve [role="status"]');
  const button = form.querySelector('button');
  form.elements.date.min = lagosNow().toLocaleDateString('en-CA');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!FIREBASE_CONFIG.projectId) {
      status.textContent = 'Not sent. Add your Firebase details in config.js.';
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    data.guests = Number(data.guests);
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const { fs, db } = await loadFirestore();
      await fs.addDoc(fs.collection(db, 'reservations'), { ...data, createdAt: fs.serverTimestamp() });
      form.reset();
      status.textContent = 'Request received. It is not confirmed until we contact you.';
    } catch (err) {
      console.error(err);
      status.textContent = 'Not sent. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
}

/* ---------- Opening hours ---------- */
function initHours() {
  $('#visit button').addEventListener('click', () => {
    const now = lagosNow();
    const hour = now.getHours() + now.getMinutes() / 60;
    const today = HOURS[now.getDay()];
    $('#visit [role="status"]').textContent =
      today && hour >= today[0] && hour < today[1] ? `Open now, until ${today[1]}:00.` : 'Closed right now.';
  });
}

initStory();
initMenu();
initBooking();
initHours();
