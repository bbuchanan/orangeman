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

export const getPull = (repo, n) => gh(`/repos/${repo}/pulls/${n}`);

const NOISE = /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.min\.(js|css)|\.map)$/;
const MAX_DIFF = 60000;

// Fetch the PR diff, dropping lockfiles/minified noise and capping the size.
export async function getPullDiff(repo, n) {
  const res = await fetch(`${API}/repos/${repo}/pulls/${n}`, {
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github.diff',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'roastbot',
    },
  });
  if (!res.ok) throw new Error(`GitHub diff ${res.status}`);
  const parts = (await res.text()).split(/^(?=diff --git )/m);
  const kept = parts.filter((p) => !NOISE.test((p.match(/^diff --git a\/(\S+)/) || [])[1] || ''));
  let diff = kept.join('');
  const truncated = diff.length > MAX_DIFF;
  if (truncated) diff = diff.slice(0, MAX_DIFF);
  return { diff, truncated, skipped: parts.length - kept.length };
}

export const commentOnPr = (repo, n, body) =>
  gh(`/repos/${repo}/issues/${n}/comments`, { method: 'POST', body: { body } });

export async function getDefaultBranch(repo) {
  return (await gh(`/repos/${repo}`)).default_branch;
}
// Newest first.
export const listCommits = (repo, branch, limit = 15) =>
  gh(`/repos/${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=${limit}`);
export const listReleases = (repo, limit = 5) => gh(`/repos/${repo}/releases?per_page=${limit}`);

// Open, merged and closed PRs, most recently updated first.
export const listAllPulls = (repo, limit = 20) =>
  gh(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=${limit}`);

export const getCommit = (repo, sha) => gh(`/repos/${repo}/commits/${sha}`);
