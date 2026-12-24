// Reads the public data of config.username from the GitHub GraphQL API into profile/data/github.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const file = path => new URL(path, import.meta.url);
const { username } = JSON.parse(readFileSync(file('config.json')));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN: nothing fetched. The cards keep the last fetched data, or use sample data.');
  process.exit();
}

async function user(fields, variables) {
  const signature = '$login: String!' + (variables ? ', $after: String' : '');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      query: `query(${signature}) { user(login: $login) { ${fields} } }`,
      variables: { login: username, ...variables },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json().catch(() => ({}));
  // Failing here stops the workflow, so an API error never replaces real cards with sample ones.
  if (!body.data?.user) throw new Error(`GitHub API ${res.status}: ${body.errors?.[0]?.message ?? body.message ?? 'no data'}`);
  return body.data.user;
}

const profile = await user(`
  followers { totalCount }
  pullRequests { totalCount }
  issues { totalCount }
  contributionsCollection {
    contributionYears
    contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
  }`);

// The API gives commits one year at a time.
const { contributionYears, contributionCalendar } = profile.contributionsCollection;
const years = contributionYears.length ? await user(contributionYears.map(y =>
  `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions }`).join('\n')) : {};

const repos = [];
let page = { hasNextPage: true, endCursor: null };
while (page.hasNextPage) {
  const { repositories } = await user(`
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { isFork stargazerCount languages(first: 100) { edges { size node { name } } } }
    }`, { after: page.endCursor });
  repos.push(...repositories.nodes);
  page = repositories.pageInfo;
}

const languages = {};
for (const repo of repos.filter(r => !r.isFork))
  for (const { size, node } of repo.languages.edges) languages[node.name] = (languages[node.name] ?? 0) + size;

const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const data = {
  username,
  commits: Object.values(years).reduce((sum, y) => sum + y.totalCommitContributions, 0),
  pullRequests: profile.pullRequests.totalCount,
  issues: profile.issues.totalCount,
  stars: repos.reduce((sum, r) => sum + r.stargazerCount, 0),
  repos: repos.length,
  followers: profile.followers.totalCount,
  languages,
  contributions: contributionCalendar.totalContributions,
  days: contributionCalendar.weeks.flatMap(w => w.contributionDays)
    .map(d => ({ date: d.date, count: d.contributionCount, level: levels.indexOf(d.contributionLevel) })),
};

mkdirSync(file('data/'), { recursive: true });
writeFileSync(file('data/github.json'), JSON.stringify(data, null, 1));
console.log(`Fetched ${username}: ${data.contributions} contributions in the last year, ${data.repos} public repos.`);
