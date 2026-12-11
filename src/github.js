// Minimal GitHub REST client (no extra dependencies).
const API = 'https://api.github.com';

export const repos = (process.env.GITHUB_REPOS || '')
  .split(',').map((s) => s.trim()).filter(Boolean);

async function gh(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'roastbot',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub ${method} ${path} -> ${res.status} ${text.slice(0, 200)}`);
  }
  return res.status === 204 ? null : res.json();
}

// Only allow repos listed in GITHUB_REPOS.
export function resolveRepo(requested) {
  const repo = requested || repos[0];
  if (!repo || !repos.includes(repo)) throw new Error('Unknown repo');
  return repo;
}

export async function listIssues(repo, limit = 10) {
  const items = await gh(`/repos/${repo}/issues?state=open&per_page=30&sort=updated`);
  return items.filter((i) => !i.pull_request).slice(0, limit); // endpoint also returns PRs
}

export const listPulls = (repo, limit = 10) =>
  gh(`/repos/${repo}/pulls?state=open&per_page=${limit}&sort=updated`);

export async function createIssue(repo, { title, body, labels = [] }) {
  const existing = new Set((await gh(`/repos/${repo}/labels?per_page=100`)).map((l) => l.name.toLowerCase()));
  const valid = labels.filter((l) => existing.has(l.toLowerCase()));
  return gh(`/repos/${repo}/issues`, { method: 'POST', body: { title, body, labels: valid } });
}

export const repoLabels = async (repo) => (await gh(`/repos/${repo}/labels?per_page=100`)).map((l) => l.name);
