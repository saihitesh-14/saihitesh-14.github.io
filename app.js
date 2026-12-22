const select = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

// The desert scene needs room and motion. Without them its moments are a plain list.
const scenic = matchMedia('(min-height: 560px) and (prefers-reduced-motion: no-preference)');
const clamp = value => Math.min(1, Math.max(0, value));
const masthead = select('.masthead');
const cover = select('.cover');
const desk = select('.desk');
const opening = select('.opening video');
const videos = [...document.querySelectorAll('video')];
const chapters = select('#chapters');
const menu = select('.menu-trigger');
const viewer = select('#album-view');

function pauseAll(except) {
  for (const video of videos) {
    if (video !== except && !video.paused) video.pause();
  }
}

function showDialog(dialog) {
  pauseAll();
  dialog.showModal();
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', schedule);
  dialog.addEventListener('click', event => {
    if (event.target.closest('a')) dialog.close();
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
}

if (typeof chapters.showModal === 'function') {
  menu.hidden = false;
  menu.addEventListener('click', () => showDialog(chapters));
  for (const player of document.querySelectorAll('.film-player')) {
    const trigger = select('a[aria-controls="' + player.id + '"]');
    const film = player.querySelector('video');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      showDialog(player);
      if (player.id === 'full-match' && !film.ended) {
        film.play().catch(() => {}); // Resume the longer recording where it was closed.
      } else {
        playFromStart(film);
      }
    });
    player.addEventListener('close', () => film.pause());
  }

  const prints = [...document.querySelectorAll('.album a')];
  let current = 0;
  function showPrint(index) {
    current = (index + prints.length) % prints.length;
    const link = prints[current];
    const photo = link.querySelector('img').cloneNode();
    photo.loading = 'eager';
    const caption = document.createElement('figcaption');
    caption.textContent = (current + 1) + ' / ' + prints.length + '    ' + link.nextElementSibling.textContent;
    viewer.querySelector('figure').replaceChildren(photo, caption);
  }
  prints.forEach((link, index) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      showPrint(index);
      showDialog(viewer);
    });
  });
  viewer.querySelectorAll('.album-controls button').forEach((button, i) => {
    button.addEventListener('click', () => showPrint(current + (i ? 1 : -1)));
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') showPrint(current - 1);
    if (event.key === 'ArrowRight') showPrint(current + 1);
  });
}

// DayRecap: scroll types the sentence, drafts the hours, then confirms them.
// A click takes over from the scroll.
const recap = select('.recap');
const sample = select('.sample');
const confirmHours = sample.querySelector('button');
const spoken = sample.querySelector('.said-day');
const heard = document.createElement('p');
heard.className = 'sr';
heard.textContent = spoken.textContent;
spoken.before(heard);
spoken.setAttribute('aria-hidden', 'true');
const letters = [];
const texts = document.createTreeWalker(spoken, NodeFilter.SHOW_TEXT);
const phrases = [];
while (texts.nextNode()) phrases.push(texts.currentNode);
for (const phrase of phrases) {
  phrase.replaceWith(...[...phrase.data].map(character => {
    const letter = document.createElement('span');
    letter.textContent = character;
    letters.push(letter);
    return letter;
  }));
}
const marks = [...spoken.querySelectorAll('mark')];
const drafted = [...sample.querySelectorAll('.draft div')];
const steps = [...sample.querySelectorAll('.steps li')];
const sampleStatus = sample.querySelector('[role=status]');
let recapHeld = false;
function confirmSample(done) {
  if (sample.classList.contains('confirmed') === done) return;
  sample.classList.toggle('confirmed', done);
  sampleStatus.textContent = done ? '5 hours confirmed in this demo. Nothing was sent.' : 'Sample only. Nothing is sent.';
  confirmHours.textContent = done ? 'Reset demo' : 'Confirm hours';
}
function setRecap(q) {
  const typed = Math.round(clamp((q - .04) / .4) * letters.length);
  letters.forEach((letter, i) => {
    letter.classList.toggle('unsaid', i >= typed);
    letter.classList.toggle('caret', i === typed - 1 && typed < letters.length);
  });
  marks.forEach((mark, i) => mark.classList.toggle('heard', q > .5 + i * .1));
  drafted.forEach((row, i) => row.classList.toggle('waiting', q <= .5 + i * .1));
  const step = q < .47 ? 0 : q < .76 ? 1 : 2;
  steps.forEach((item, i) => item.classList.toggle('now', i === step));
  if (!recapHeld) confirmSample(q > .86);
}
confirmHours.hidden = false;
confirmHours.addEventListener('click', () => {
  recapHeld = true;
  sampleStatus.removeAttribute('aria-live');
  confirmSample(!sample.classList.contains('confirmed'));
});

// Play each silent scene once. Scrolling back never restarts a paused film.
const watched = new WeakSet();
function playFromStart(video) {
  watched.add(video);
  video.currentTime = 0;
  video.play().catch(() => {}); // Native controls stay available if autoplay is blocked.
}

select('.cover .trailer').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  playFromStart(opening);
});

const films = new IntersectionObserver(entries => {
  for (const { target, intersectionRatio } of entries) {
    if (intersectionRatio < .1) {
      target.pause();
    } else if (intersectionRatio >= .65 && motion.matches && !watched.has(target) &&
               !document.querySelector('dialog[open]') && !navigator.connection?.saveData) {
      playFromStart(target);
    }
  }
}, {threshold: [.1, .65]});

for (const video of videos) {
  video.addEventListener('play', () => watched.add(video));
  if (!video.closest('dialog, .desk')) films.observe(video);
}

// Clips the visitor paused stay paused.
const held = new WeakSet();

// Native controls stay on the films with sound. The silent portrait clips
// get one large control instead.
for (const clip of document.querySelectorAll('.desk video')) {
  const label = clip.dataset.label;
  const toggle = document.createElement('button');
  toggle.className = 'clip-toggle';
  function updateToggle() {
    const action = clip.ended ? 'Replay' : clip.paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', action + ' ' + label);
    toggle.classList.toggle('playing', !clip.paused);
  }
  toggle.addEventListener('click', () => {
    held[clip.paused ? 'delete' : 'add'](clip);
    if (clip.paused) clip.play().catch(() => {
      toggle.remove();
      clip.controls = true;
    });
    else clip.pause();
  });
  clip.controls = false;
  clip.after(toggle);
  for (const event of ['pause','play','ended']) clip.addEventListener(event, updateToggle);
  updateToggle();
}
// Only a visitor's own press is announced, not the ones scrolling makes.
function hushDemos() {
  if (motion.matches) for (const status of document.querySelectorAll('#work [role=status]')) status.setAttribute('aria-live', 'off');
}
hushDemos();
motion.addEventListener('change', () => {
  if (!motion.matches) { pauseAll(); setRecap(1); }
  hushDemos();
  layout();
  schedule();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseAll();
  else schedule();
});

// The full stop lands when the closing title arrives.
const closing = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  closing.disconnect();
  entry.target.classList.add('drop');
}, {threshold: 1});
closing.observe(select('.closing .ball'));

// Run the day. Scroll carries the ball through nine scenes, from sunrise to night.
const moments = [...document.querySelectorAll('.moments li')];
const stops = [...document.querySelectorAll('.stops button')];
const stage = select('.desk-stage');
const deskClips = document.querySelectorAll('.desk video');
const last = moments.length - 1;
// [scene, seconds left]. Each clock runs down to the next photo's time before the photo
// changes, so the digits always agree with the picture and caption.
const readings = [[1.5,836],[2,836],[2.5,592],[3,592],[3.5,0],[4.5,5592],[5,5592],[5.5,99],[6,99],[6.5,0]];
let day = -1;
let travel = 0;

function clockAt(position) {
  const i = readings.findIndex(([at]) => at >= position);
  const [x1, y1] = readings[i], [x0, y0] = readings[i - 1] ?? readings[i];
  const s = Math.round(x1 === x0 ? y1 : y0 + (y1 - y0) * (position - x0) / (x1 - x0));
  return [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}
function setDay(position) {
  if (position === day) return;
  day = position;
  const active = Math.round(position);
  moments.forEach((moment, i) => {
    moment.classList.toggle('active', i === active);
    moment.inert = i !== active;
  });
  stops.forEach((stop, i) => i + 1 === active ? stop.setAttribute('aria-current', 'step') : stop.removeAttribute('aria-current'));
  stage.style.setProperty('--day', position);
  stage.style.setProperty('--hop', Math.abs(Math.sin(position * Math.PI * 2)));
  const time = moments[active].querySelector('[data-clock]');
  // One cell per character stops the clock from shaking as the digits change.
  time?.replaceChildren(...[...clockAt(position)].map(character => {
    const cell = document.createElement('span');
    cell.textContent = character;
    return cell;
  }));
}
// The clip in view loops until its scene leaves.
function playMoment(visible) {
  if (!travel) return;
  moments.forEach((moment, i) => {
    const clip = moment.querySelector('video');
    if (!clip) return;
    if (!visible || i !== Math.round(day)) clip.pause();
    else if (clip.paused && !held.has(clip) && !document.hidden && !navigator.connection?.saveData &&
             !document.querySelector('dialog[open]')) clip.play().catch(() => {});
  });
}
// Each drawing plays from 0 to 1 as its scene arrives and rests, and rewinds on the way back.
const settled = i => i === last ? last - .03 : i + .2;
function setProps(progress) {
  moments.forEach((moment, i) => {
    const start = i ? i - .36 : 0;
    moment.style.setProperty('--p', clamp((progress * last - start) / (settled(i) - start)).toFixed(3));
  });
  stage.style.setProperty('--lob', Math.sin(clamp(progress * last / .2) * Math.PI));
}
// Rest on each scene, then move quickly to the next one.
function dayAt(progress) {
  const position = progress * last, scene = Math.min(last - 1, Math.floor(position));
  const t = clamp((position - scene - .3) / .4);
  return scene + t * t * (3 - 2 * t);
}
stops.forEach((stop, i) => stop.addEventListener('click', () => {
  scrollTo({top: desk.getBoundingClientRect().top + scrollY + travel * settled(i + 1) / last, behavior: 'smooth'});
}));

// Holds a track's block on screen: centred under the header, or by its lower edge when it is
// taller than the screen. Returns where it sticks and for how many pixels of scroll.
function pin(track) {
  const block = track.firstElementChild;
  track.classList.toggle('pinned', motion.matches);
  const room = innerHeight - masthead.offsetHeight - block.offsetHeight;
  const top = room > 0 ? masthead.offsetHeight + room / 2 : innerHeight - block.offsetHeight;
  block.style.top = top + 'px';
  return [top, motion.matches ? track.offsetHeight - block.offsetHeight : 0];
}
function layout() {
  [stick, flown] = pin(flight);
  [recapStick, told] = pin(recap);
  desk.classList.toggle('live', scenic.matches);
  stops[0].parentElement.hidden = !scenic.matches;
  deskClips.forEach(clip => { clip.loop = scenic.matches; });
  travel = scenic.matches ? desk.offsetHeight - stage.offsetHeight : 0;
  if (!travel) {
    day = -1;
    moments.forEach(moment => { moment.inert = false; });
  }
  schedule();
}

// Sponsor rally: plays once when the table arrives. Five answers come back over the net, the sixth stays.
const rally = select('.rally');
const answers = [...rally.querySelectorAll('.answers span')];
const ball = rally.querySelector('.rally-ball');
const swing = [{rotate: '0deg'}, {rotate: '-34deg'}, {rotate: '22deg'}, {rotate: '0deg'}];
async function playRally() {
  const from = ball.getBoundingClientRect();
  const to = rally.querySelector('.far').getBoundingClientRect();
  for (const answer of answers) {
    const yes = answer === answers.at(-1);
    const x = to.left + to.width * .5 - from.left, y = to.top + to.height * (yes ? .8 : .5) - from.top;
    const fly = (start, end) => ball.animate([
      {transform: `translate(${start[0]}px,${start[1]}px)`},
      {transform: `translate(${x / 2}px,${y / 2 - 40}px) scale(1.9)`},
      {transform: `translate(${end[0]}px,${end[1]}px)`}
    ], {duration: 430, easing: 'linear', fill: 'forwards'}).finished;
    rally.querySelector('.mine').animate(swing, 400);
    await fly([0, 0], [x, y]);
    answer.classList.add('said');
    if (yes) break;
    rally.querySelector('.theirs').animate(swing, 400);
    await fly([x, y], [0, 0]);
  }
  rally.classList.add('won');
}
if (motion.matches) {
  rally.classList.remove('won');
  rally.classList.add('playing');
  const arrival = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    arrival.disconnect();
    playRally();
  }, {threshold: .5});
  arrival.observe(rally.querySelector('.table'));
}

// Each project sample changes once every button in it is pressed. Scrolling presses them
// in turn as the panel nears the middle of the screen, until the visitor presses one.
const demos = [...document.querySelectorAll('[data-demo]')].map(panel => ({panel, buttons: [...panel.querySelectorAll('button')], held: false}));
function press({panel, buttons}, button, on) {
  if ((button.getAttribute('aria-pressed') === 'true') === on) return;
  button.setAttribute('aria-pressed', String(on));
  panel.classList.toggle('done', buttons.every(item => item.getAttribute('aria-pressed') === 'true'));
}
for (const demo of demos) {
  for (const button of demo.buttons) {
    button.hidden = false;
    button.addEventListener('click', () => {
      demo.held = true;
      demo.panel.querySelector('[role=status]').removeAttribute('aria-live');
      press(demo, button, button.getAttribute('aria-pressed') !== 'true');
    });
  }
}
function playDemos(height) {
  for (const demo of demos) {
    const bounds = demo.panel.getBoundingClientRect();
    const middle = (bounds.top + bounds.bottom) / 2 / height;
    demo.panel.style.setProperty('--q', clamp((1 - middle) / .36).toFixed(3));
    if (!demo.held) demo.buttons.forEach((button, i) => press(demo, button, middle < .5 + (demo.buttons.length - 1 - i) * .13));
  }
}

// Photos lean toward the cursor.
const stacks = [...document.querySelectorAll('.stack')];
for (const photo of [...stacks, ...document.querySelectorAll('.print, .campus img, .people img, .night')]) {
  photo.classList.add('leans');
  photo.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !motion.matches) return;
    const bounds = photo.getBoundingClientRect();
    photo.style.setProperty('--mx', (clamp((event.clientX - bounds.left) / bounds.width) * 2 - 1).toFixed(2));
    photo.style.setProperty('--my', (clamp((event.clientY - bounds.top) / bounds.height) * 2 - 1).toFixed(2));
  });
  photo.addEventListener('pointerleave', () => {
    photo.style.removeProperty('--mx');
    photo.style.removeProperty('--my');
  });
}

// The ball on the progress line hops each time a chapter begins.
const progressLine = select('.progress');
const chapterStarts = ['#story', '#across', '#chapter-community', '#work', '#about'].map(select);
let chapter = 0;

let frame = 0;
function schedule() {
  if (!frame) frame = requestAnimationFrame(render);
}
function render() {
  frame = 0;
  const top = scrollY;
  const height = innerHeight;
  const duration = document.documentElement.scrollHeight - height;
  const deskBounds = desk.getBoundingClientRect();
  const flightTop = flight.getBoundingClientRect().top;
  masthead.classList.toggle('compact', top > 40);
  masthead.style.setProperty('--read', duration > 0 ? clamp(top / duration) : 0);
  const progress = motion.matches && innerWidth > 760 ? clamp(top / height) : 0;
  cover.style.setProperty('--zoom', 1 + progress * .085);
  cover.style.setProperty('--lift', -progress * 90 + 'px');
  if (travel) {
    const progress = clamp(-deskBounds.top / travel);
    setDay(dayAt(progress));
    setProps(progress);
    if (deskBounds.top < height * 2 && !navigator.connection?.saveData) deskClips.forEach(clip => { clip.preload = 'auto'; });
  }
  playMoment(deskBounds.top < height / 2 && deskBounds.bottom > height / 2);
  const reached = chapterStarts.filter(section => section.getBoundingClientRect().top < height / 2).length;
  if (reached !== chapter && motion.matches) {
    progressLine.animate([{translate: '0 0'}, {translate: '0 14px', easing: 'ease-in'}, {translate: '0 0'}, {translate: '0 5px'}, {translate: '0 0'}],
      {duration: 620, easing: 'ease-out', pseudoElement: '::after'});
  }
  chapter = reached;
  if (motion.matches) {
    setRecap(told ? clamp((recapStick - recap.getBoundingClientRect().top) / told) : 1);
    playDemos(height);
    for (const stack of stacks) {
      const bounds = stack.getBoundingClientRect();
      stack.style.setProperty('--drift', (clamp((bounds.top + bounds.height / 2) / height) * 2 - 1).toFixed(3));
    }
  }
  // Hold on India, fly, then hold on Tucson before the page moves on.
  if (drawMap && !manual) {
    const t = flown ? clamp(((stick - flightTop) / flown - takeoff) / (landing - takeoff)) : 0;
    drawMap(t * t * (3 - 2 * t));
  }
}

// A dotted, orthographic globe. Each row in land.json stores alternating west/east
// coastline crossings from Natural Earth, from latitude -88° to +88° in 2° steps.
const globe = select('.globe');
const canvas = globe.querySelector('canvas');
const flight = select('.flight');
const takeoff = .2, landing = .8;
let stick = 0;
let flown = 0;
let recapStick = 0;
let told = 0;
const places = [...globe.querySelectorAll('button')];
// Live local time under each place.
for (const place of places) {
  const time = document.createElement('small');
  const format = new Intl.DateTimeFormat('en-US', {weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: place.dataset.zone});
  const tell = () => { time.textContent = format.format(); };
  tell();
  setInterval(tell, 10000);
  place.append(time);
}
const miles = select('.distance b');
const distance = Number(miles.textContent.replace(',', ''));
let drawMap;
let manual = false;
function setupGlobe(rows) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rad = Math.PI / 180;
  function unit(lat, lon) {
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  }
  const land = [];
  rows.forEach((row, i) => {
    const lat = (i * 2 - 88) * rad;
    const step = 2 / Math.cos(lat);
    for (let n = 0; n < row.length; n += 2) {
      for (let x = Math.ceil(row[n] / step) * step; x < row[n+1]; x += step) {
        land.push(unit(lat, x * rad));
      }
    }
  });
  const from = unit(22 * rad, 79 * rad);
  const to = unit(32.22 * rad, -110.97 * rad);
  const angle = Math.acos(from.reduce((sum,x,i) => sum + x * to[i], 0));
  function route(t) {
    return from.map((x,i) => (x * Math.sin((1 - t) * angle) + to[i] * Math.sin(t * angle)) / Math.sin(angle));
  }
  const path = Array.from({length: 121}, (_,i) => route(i / 120));
  let last;
  drawMap = t => {
    if (last === t) return;
    last = t;
    globe.style.setProperty('--trip', (t * 100) + '%');
    if (motion.matches) miles.textContent = (Math.round(distance * t / 10) * 10).toLocaleString('en-US');
    places.forEach((button,i) => button.setAttribute('aria-pressed', String(t === i)));
    const lon = (79 + t * 170.03) * rad;
    const lat = (26 + 42 * Math.sin(t * Math.PI)) * rad;
    const c = Math.cos(lon), s = Math.sin(lon), a = Math.sin(lat), b = Math.cos(lat);
    function project([x,y,z]) {
      const horizontal = x * c + y * s;
      return [390 + 385 * (y*c - x*s), 390 - 385 * (z*b - horizontal*a), horizontal*b + z*a];
    }
    function dot(x,y,r) {
      ctx.moveTo(x + r, y);
      ctx.arc(x,y,r,0,Math.PI*2);
    }
    ctx.clearRect(0,0,780,780);
    ctx.fillStyle = '#d4ebffb8';
    ctx.beginPath();
    for (const point of land) {
      const [x,y,z] = project(point);
      if (z > 0) dot(x,y,1.4 + 2 * z);
    }
    ctx.fill();
    function trace(points) {
      ctx.beginPath();
      let pen = false;
      for (const point of points) {
        const [x,y,z] = project(point);
        if (z > 0) pen ? ctx.lineTo(x,y) : ctx.moveTo(x,y);
        pen = z > 0;
      }
      ctx.stroke();
    }
    // Dashes for the way ahead, a solid trail behind the plane.
    ctx.strokeStyle = '#ffd35a';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 11]);
    trace(path);
    ctx.setLineDash([]);
    ctx.lineWidth = 4;
    trace([...path.slice(0, Math.floor(t * 120) + 1), route(t)]);
    for (const end of [from, to]) {
      const [x,y,z] = project(end);
      if (z <= 0) continue;
      ctx.beginPath();
      dot(x,y,9);
      ctx.fillStyle = '#faf8f0';
      ctx.fill();
      ctx.stroke();
    }
    const [x,y] = project(route(t));
    const [x0,y0] = project(route(t - .01)), [x1,y1] = project(route(t + .01));
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
    ctx.shadowColor = '#0006';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#faf8f0';
    ctx.fill(new Path2D('M40 0-28-27-14 0-28 27Z'));
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#ffd35a';
    ctx.fill(new Path2D('M40 0-14 0-28 27Z'));
    ctx.restore();
  };
  let tween;
  for (const [i,button] of places.entries()) {
    button.disabled = false;
    button.addEventListener('click', () => {
      if (flown) {
        scrollTo({top: scrollY + flight.getBoundingClientRect().top - stick + flown * (i ? landing : takeoff), behavior: 'smooth'});
        return;
      }
      manual = true;
      cancelAnimationFrame(tween);
      const start = performance.now(), origin = last ?? 0;
      function rotate(now) {
        const t = motion.matches ? clamp((now - start) / 930) : 1;
        drawMap(origin + (i - origin) * (.5 - .5 * Math.cos(t * Math.PI)));
        if (t < 1) tween = requestAnimationFrame(rotate);
      }
      tween = requestAnimationFrame(rotate);
    });
  }
  schedule();
}

const atlas = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  atlas.disconnect();
  fetch('assets/story/land.json').then(response => response.json()).then(setupGlobe)
    .catch(() => { canvas.hidden = true; });
}, {rootMargin: '800px'});
atlas.observe(globe);
window.addEventListener('resize', layout);
scenic.addEventListener('change', layout);
window.addEventListener('scroll', schedule, {passive: true});
document.fonts.ready.then(layout);
layout();
