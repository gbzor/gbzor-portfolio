/**
 * GET /api/github
 * Returns live GitHub activity when GITHUB_TOKEN is set, and the saved
 * snapshot otherwise or when GitHub is unavailable. Takes no input.
 */
const { fetchActivity } = require('../lib/github-data');
const snapshot = require('../data/github.json');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let data = snapshot;
  let maxAge = 300;
  const token = process.env.GITHUB_TOKEN;

  if (token) {
    try {
      data = await fetchActivity(token);
      maxAge = 3600;
    } catch (error) {
      // Logged for the owner only. The visitor gets the snapshot.
      console.error('GitHub activity unavailable:', error.message);
    }
  }

  // Cached at the edge, so visits don't each cost a GitHub request.
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${maxAge}, stale-while-revalidate=86400`);
  return res.status(200).json(data);
};
