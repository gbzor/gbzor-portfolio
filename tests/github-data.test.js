const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchActivity, recentSince } = require('../lib/github-data');
const handler = require('../api/github');
const snapshot = require('../data/github.json');

const now = new Date('2026-12-22T00:00:00Z');

const repo = (nameWithOwner, commits, occurredAt, extra = {}) => ({
  repository: {
    name: nameWithOwner.split('/')[1],
    nameWithOwner,
    url: `https://github.com/${nameWithOwner}`,
    isPrivate: false,
    description: null,
    owner: { login: nameWithOwner.split('/')[0] },
    primaryLanguage: { name: 'JavaScript' },
    ...extra
  },
  contributions: { totalCount: commits, nodes: [{ occurredAt }] }
});

const user = {
  repositories: { totalCount: 26 },
  year: {
    contributionCalendar: {
      totalContributions: 9,
      weeks: [{ contributionDays: [{ date: '2026-12-21', contributionCount: 9, contributionLevel: 'FOURTH_QUARTILE' }] }]
    }
  },
  recent: {
    commitContributionsByRepository: [
      repo('someone/older', 40, '2026-10-05T00:00:00Z'),
      repo('gbzor/secret', 99, '2026-12-20T00:00:00Z', { isPrivate: true }),
      repo('gbzor/App-Testing', 50, '2026-12-20T00:00:00Z'),
      repo('gbzor/newer', 2, '2026-12-01T00:00:00Z', { primaryLanguage: null })
    ]
  }
};

const reply = (body, ok = true, status = 200) => async () => ({ ok, status, json: async () => body });

function fakeResponse() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('the recent window starts two months back, across a new year too', () => {
  assert.equal(recentSince(now).toISOString().slice(0, 10), '2026-10-01');
  assert.equal(recentSince(new Date('2027-01-15T00:00:00Z')).toISOString().slice(0, 10), '2026-11-01');
});

test('private and test repositories are left out, newest first', async () => {
  const data = await fetchActivity('token', { now, request: reply({ data: { user } }) });
  assert.deepEqual(data.repos.map((r) => r.name), ['newer', 'older']);
  assert.equal(data.repos[0].language, '');
  assert.deepEqual(data.days, [['2026-12-21', 9, 4]]);
  assert.deepEqual(Object.keys(data).sort(), Object.keys(snapshot).sort());
});

test('GitHub errors are thrown and never include the token', async () => {
  for (const request of [reply({}, false, 401), reply({ errors: [{ message: 'x' }] }), reply({ data: { user: null } })]) {
    await assert.rejects(fetchActivity('my-token', { now, request }), (e) => !e.message.includes('my-token'));
  }
});

test('the endpoint serves the snapshot when no token is set', async () => {
  delete process.env.GITHUB_TOKEN;
  const res = fakeResponse();
  await handler({ method: 'GET' }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body, snapshot);
});

test('the endpoint serves the snapshot when GitHub fails', async (t) => {
  process.env.GITHUB_TOKEN = 'placeholder';
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  t.mock.method(console, 'error', () => {});
  const res = fakeResponse();
  await handler({ method: 'GET' }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body, snapshot);
  delete process.env.GITHUB_TOKEN;
});

test('the endpoint refuses other methods', async () => {
  const res = fakeResponse();
  await handler({ method: 'POST' }, res);
  assert.equal(res.code, 405);
});

test('the snapshot adds up', () => {
  assert.equal(snapshot.days.reduce((sum, day) => sum + day[1], 0), snapshot.total);
});
