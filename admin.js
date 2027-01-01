const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
const $ = (id) => document.getElementById(id);
const say = (text) => { $('message').textContent = text; };
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });

if (!FIREBASE_CONFIG.projectId) {
  say('Add your Firebase details in config.js.');
  throw new Error('Missing Firebase config');
}

const [{ initializeApp }, A, F] = await Promise.all(
  ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map((f) => import(V + f)));
const app = initializeApp(FIREBASE_CONFIG);
const auth = A.getAuth(app);
const db = F.getFirestore(app);

let bookings = [];
let stop = () => {};

/* ---------- Sign in ---------- */
$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { email, password } = e.target.elements;
  say('Signing in…');
  try {
    await A.signInWithEmailAndPassword(auth, email.value, password.value);
    e.target.reset();
  } catch {
    say('Sign-in failed. Check the email and password.');
  }
});
$('logout').addEventListener('click', () => A.signOut(auth));

A.onAuthStateChanged(auth, (user) => {
  stop();
  bookings = [];
  $('list').replaceChildren();
  $('login').hidden = !!user;
  $('dash').hidden = true;
  if (!user) return say('');
  say('Loading bookings…');
  stop = F.onSnapshot(
    F.query(F.collection(db, 'reservations'), F.orderBy('date')),
    (snap) => {
      bookings = snap.docs.map((d) => ({ id: d.id, status: 'new', ...d.data() }))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      $('dash').hidden = false;
      say('');
      render();
    },
    (err) => {
      console.error(err);
      $('login').hidden = false;
      A.signOut(auth).then(() => say('This account has no admin access, or the rules are not published.'));
    });
});

/* ---------- Display ---------- */
function visible() {
  const when = $('when').value;
  const status = $('status').value;
  const text = $('search').value.trim().toLowerCase();
  const t = today();
  return bookings.filter((b) =>
    (when === 'all' || (when === 'today' ? b.date === t : when === 'past' ? b.date < t : b.date >= t)) &&
    (!status || b.status === status) &&
    `${b.name} ${b.email} ${b.phone}`.toLowerCase().includes(text));
}

// Visitor input is only ever added as text, never as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function card(b) {
  const mail = `mailto:${encodeURIComponent(b.email)}?subject=${encodeURIComponent('Your LUME booking')}` +
    `&body=${encodeURIComponent(`Hello ${b.name},\n\nYour table for ${b.guests} on ${b.date} at ${b.time} is ${b.status}.\n\nLUME`)}`;
  const action = (label, fn) => el('button', { type: 'button', textContent: label, onclick: () => run(fn) });
  const ref = F.doc(db, 'reservations', b.id);
  const setStatus = (status) => () => F.updateDoc(ref, { status });

  return el('li', { className: b.status },
    el('div', { className: 'row' },
      el('strong', { textContent: `${b.date} · ${b.time}` }),
      el('span', { textContent: `${b.name}, ${b.guests} ${b.guests === 1 ? 'guest' : 'guests'}` }),
      el('span', { className: 'badge', textContent: b.status })),
    el('div', { className: 'row' },
      el('a', { href: `tel:${b.phone}`, textContent: b.phone }),
      el('a', { href: mail, textContent: b.email })),
    el('p', { className: 'notes', textContent: b.notes || '' }),
    el('div', { className: 'row' },
      action('Confirm', setStatus('confirmed')),
      action('Decline', setStatus('declined')),
      action('Delete', () => confirm(`Delete ${b.name}’s booking?`) && F.deleteDoc(ref))));
}

async function run(fn) {
  try {
    await fn();
  } catch (err) {
    console.error(err);
    say('That change was not saved.');
  }
}

function render() {
  const todays = bookings.filter((b) => b.date === today() && b.status !== 'declined');
  $('s-today').textContent = todays.length;
  $('s-guests').textContent = todays.reduce((n, b) => n + b.guests, 0);
  $('s-new').textContent = bookings.filter((b) => b.status === 'new' && b.date >= today()).length;
  const rows = visible();
  $('list').replaceChildren(...(rows.length ? rows.map(card) : [el('li', { textContent: 'No bookings match.' })]));
}

['when', 'status', 'search'].forEach((id) => $(id).addEventListener('input', render));

/* ---------- CSV export of the rows on screen ---------- */
$('export').addEventListener('click', () => {
  const keys = ['date', 'time', 'name', 'guests', 'phone', 'email', 'status', 'notes'];
  // A leading quote stops spreadsheets running visitor text as a formula.
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const csv = [keys.join(','), ...visible().map((b) => keys.map((k) => cell(b[k])).join(','))].join('\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'lume-bookings.csv' });
  a.click();
  URL.revokeObjectURL(a.href);
});
