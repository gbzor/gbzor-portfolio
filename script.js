/* ===== Navigation: the pill follows the section in view ===== */
const nav = document.querySelector('.nav');
const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map((link) => document.querySelector(link.hash));

function placePill(link) {
  nav.style.setProperty('--pill-x', `${link.offsetLeft}px`);
  nav.style.setProperty('--pill-width', `${link.offsetWidth}px`);
}

function updateNav() {
  const line = window.innerHeight * 0.4;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  let current = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= line) current = i;
  });
  if (atBottom) current = sections.length - 1;

  navLinks.forEach((link, i) => {
    if (i === current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  placePill(navLinks[current]);
}

let ticking = false;
function requestNavUpdate() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    updateNav();
  });
}

window.addEventListener('scroll', requestNavUpdate, { passive: true });
window.addEventListener('resize', requestNavUpdate);
updateNav();
/* Place the pill once the font has loaded, and only then let it slide. */
document.fonts.ready.then(() => {
  updateNav();
  requestAnimationFrame(() => nav.classList.add('ready'));
});

/* ===== GitHub section ===== */
const PITCH = 25.4;
const CELL = 23;
const SIZES = [4, 10, 15, 19, 23];
const PHONE_WEEKS = 20;

const byId = (id) => document.getElementById(id);
const phone = window.matchMedia('(max-width: 700px)');
const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Dates arrive as YYYY-MM-DD. Reading them as UTC keeps them on the right day. */
const formatDate = (date, options) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`));
const longDate = (date) => formatDate(date, { month: 'long', day: 'numeric' });
const contributions = (n) => `${n || 'No'} ${n === 1 ? 'contribution' : 'contributions'}`;

function svgElement(name, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

function textElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function busiestDay(days) {
  return days.reduce((best, day) => (day[1] > best[1] ? day : best));
}

let tooltipResize;

function drawCalendar(allDays, animate) {
  const weeksInYear = Math.ceil(allDays.length / 7);
  const weeks = phone.matches ? Math.min(PHONE_WEEKS, weeksInYear) : weeksInYear;
  const days = allDays.slice((weeksInYear - weeks) * 7);
  const width = weeks * PITCH - (PITCH - CELL);
  const height = 7 * PITCH - (PITCH - CELL);
  const calendar = byId('calendar');
  const total = days.reduce((sum, day) => sum + day[1], 0);
  const peak = busiestDay(days);

  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': `${contributions(total)} in the last ${weeks} weeks. Busiest day: ${longDate(peak[0])}, with ${peak[1]}.`
  });
  const months = textElement('div', 'months', '');
  months.setAttribute('aria-hidden', 'true');

  days.forEach(([date, , level], i) => {
    const week = Math.floor(i / 7);
    const size = SIZES[level];
    const square = svgElement('rect', {
      x: week * PITCH + (CELL - size) / 2,
      y: (i % 7) * PITCH + (CELL - size) / 2,
      width: size,
      height: size
    });
    if (!level) square.classList.add('empty');
    square.style.setProperty('--week', week);
    svg.append(square);

    if (date.endsWith('-01') && week < weeks - 1) {
      const label = textElement('span', '', formatDate(date, { month: 'short' }));
      label.style.left = `${((week * PITCH) / width) * 100}%`;
      months.append(label);
    }
  });

  const tooltip = textElement('div', 'tooltip', '');
  tooltip.setAttribute('aria-hidden', 'true');
  calendar.replaceChildren(svg, months, tooltip);

  function showTooltip(index) {
    const [date, count] = days[index];
    tooltip.textContent = `${contributions(count)} on ${longDate(date)}`;
    const scale = svg.getBoundingClientRect().width / width;
    const right = (Math.floor(index / 7) * PITCH + CELL) * scale;
    const left = Math.min(Math.max(right - tooltip.offsetWidth, 0), calendar.clientWidth - tooltip.offsetWidth);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${(index % 7) * PITCH * scale - tooltip.offsetHeight - 8}px`;
  }

  /* At rest the tooltip names the busiest day. */
  const rest = () => showTooltip(days.indexOf(peak));
  svg.addEventListener('pointermove', (event) => {
    const box = svg.getBoundingClientRect();
    const week = Math.floor(((event.clientX - box.left) / box.width) * weeks);
    const weekday = Math.floor(((event.clientY - box.top) / box.height) * 7);
    const index = week * 7 + weekday;
    if (weekday >= 0 && weekday < 7 && index >= 0 && index < days.length) showTooltip(index);
  });
  svg.addEventListener('pointerleave', rest);
  tooltipResize?.disconnect();
  tooltipResize = new ResizeObserver(rest);
  tooltipResize.observe(calendar);
  document.fonts.ready.then(rest);

  /* Once, on first view: squares grow from dots to their size. */
  if (animate && !lessMotion.matches && 'IntersectionObserver' in window) {
    svg.classList.add('waiting');
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      svg.classList.add('grown');
      requestAnimationFrame(() => svg.classList.remove('waiting'));
    }, { threshold: 0.4 }).observe(svg);
  }

  byId('range').textContent = weeks < weeksInYear ? `Last ${weeks} weeks. ` : '';
}

function repoRow(repo, login) {
  const link = document.createElement('a');
  link.className = 'repo';
  link.target = '_blank';
  link.rel = 'noopener';
  /* Only ever link to GitHub, whatever the data says. */
  link.href = String(repo.url).startsWith('https://github.com/') ? repo.url : `https://github.com/${login}`;

  const meta = textElement('span', 'repo-meta', '');
  const month = repo.lastActive ? formatDate(`${repo.lastActive}-01`, { month: 'long' }) : '';
  [repo.language, month].filter(Boolean).forEach((text) => meta.append(textElement('span', '', text), ' '));

  const commits = textElement('span', 'repo-commits', repo.commits);
  const unit = textElement('span', 'visually-hidden', repo.commits === 1 ? ' commit' : ' commits');
  commits.append(unit);

  link.append(
    textElement('span', 'repo-name', repo.name),
    commits,
    textElement('span', 'repo-owner', repo.owner === login ? login : `${repo.owner}, team project`),
    textElement('span', 'repo-description', repo.description),
    meta
  );
  const item = document.createElement('li');
  item.append(link);
  return item;
}

function renderGitHub(data) {
  const recent = data.days.reduce((sum, day) => (day[0] >= data.since ? sum + day[1] : sum), 0);
  const peak = busiestDay(data.days);
  const since = formatDate(data.since, { month: 'long' });

  byId('total').textContent = data.total.toLocaleString('en-US');
  byId('summary').textContent = peak[1]
    ? `${recent.toLocaleString('en-US')} of them since the start of ${since}. The busiest day was ${longDate(peak[0])}, with ${peak[1]}.`
    : 'No public contributions yet.';
  byId('since').textContent = `Commits since ${since}`;
  byId('updated').textContent = `Updated ${formatDate(data.updated, { month: 'long', day: 'numeric', year: 'numeric' })}.`;
  byId('all-repos').textContent = `See all ${data.repoCount} repositories`;
  byId('repos').replaceChildren(...data.repos.map((repo) => repoRow(repo, data.login)));
  byId('activity').hidden = false;

  drawCalendar(data.days, true);
  phone.addEventListener('change', () => drawCalendar(data.days, false));
  requestNavUpdate();
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered with status ${response.status}`);
  return response.json();
}

/* Live data first, then the saved snapshot (also used when running locally). */
getJson('/api/github')
  .catch(() => getJson('/data/github.json'))
  .then(renderGitHub)
  .catch(() => {
    byId('github-title').textContent = 'My work on GitHub';
    byId('summary').textContent = 'Activity could not be loaded here. You can see all of it on my profile.';
  });
