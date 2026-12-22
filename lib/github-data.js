/**
 * Asks GitHub for profile activity and reshapes it for the page.
 * Runs on the server only: the token never reaches the browser.
 */
const LOGIN = 'gbzor';
const MAX_REPOS = 6;
const TIMEOUT_MS = 6000;

/* Practice and test copies that would only repeat another entry. */
const HIDDEN_REPOS = /(testing|test|demo|practice)/i;

/* Plain descriptions for visitors. Repositories not listed here use the
   description set on GitHub. */
const DESCRIPTIONS = {
  'gbzor/Astik-Gate-Pass-Backend': 'API for Ateneo de Naga’s campus parking stickers',
  'gbzor/Astik-Gate-Pass-Frontend': 'First version of the parking sticker screens',
  'gbzor/Astik-Gate-Pass': 'Main repository for the parking sticker project',
  'Inzuu0713/Astik-Gatepass-Frontend': 'The screens students and gate staff use for parking stickers',
  'HeroVoltsy/BitBitProject': 'Sali Ka, a site for finding and joining community events',
  'gbzor/mock-sali-ka': 'Live preview of Sali Ka on sample data',
  'jphildev/Management-System': 'Log-in and records system for a class project',
  'gbzor/SRA-Skill-Track-Web-App': 'Tracks students’ progress through SRA reading levels',
  'gbzor/Tama-Ba-': 'Media literacy lessons and quizzes for young Filipinos',
  'gbzor/gbzor-portfolio': 'The site you are looking at'
};

const LEVELS = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
};

const QUERY = `
  query ($login: String!, $since: DateTime!) {
    user(login: $login) {
      repositories(privacy: PUBLIC, ownerAffiliations: OWNER) { totalCount }
      year: contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      recent: contributionsCollection(from: $since) {
        commitContributionsByRepository(maxRepositories: 25) {
          repository {
            name
            nameWithOwner
            url
            isPrivate
            description
            owner { login }
            primaryLanguage { name }
          }
          contributions(first: 1) { totalCount nodes { occurredAt } }
        }
      }
    }
  }`;

/** First day of the month two months back, so the list covers about a quarter. */
function recentSince(now) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1));
}

function toPageData(user, since, now) {
  const calendar = user.year.contributionCalendar;
  const days = calendar.weeks
    .flatMap((week) => week.contributionDays)
    .map((day) => [day.date, day.contributionCount, LEVELS[day.contributionLevel] ?? 0]);

  const repos = user.recent.commitContributionsByRepository
    .filter(({ repository }) => !repository.isPrivate && !HIDDEN_REPOS.test(repository.name))
    .map(({ repository, contributions }) => ({
      name: repository.name,
      owner: repository.owner.login,
      url: repository.url,
      description: DESCRIPTIONS[repository.nameWithOwner] || repository.description || '',
      language: repository.primaryLanguage?.name || '',
      lastActive: (contributions.nodes[0]?.occurredAt || '').slice(0, 7),
      commits: contributions.totalCount
    }))
    .sort((a, b) => b.lastActive.localeCompare(a.lastActive) || b.commits - a.commits)
    .slice(0, MAX_REPOS);

  return {
    login: LOGIN,
    updated: now.toISOString().slice(0, 10),
    since: since.toISOString().slice(0, 10),
    total: calendar.totalContributions,
    repoCount: user.repositories.totalCount,
    days,
    repos
  };
}

async function fetchActivity(token, { now = new Date(), request = fetch } = {}) {
  const since = recentSince(now);
  const response = await request('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'gbzor-portfolio'
    },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN, since: since.toISOString() } }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`GitHub answered with status ${response.status}`);

  const body = await response.json();
  if (body.errors || !body.data?.user) throw new Error('GitHub could not run the query');
  return toPageData(body.data.user, since, now);
}

module.exports = { fetchActivity, toPageData, recentSince };
