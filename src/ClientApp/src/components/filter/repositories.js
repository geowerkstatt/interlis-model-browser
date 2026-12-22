/**
 * How the filter names the repositories: by a short name derived from where a repository lives, so that a new
 * cantonal repository gets its name and its place without a change here. A host in a canton's domain
 * (models.geo.be.ch, evd.vd.ch) belongs to that canton; the list below names the Confederation, the KGK-CGC and the
 * repositories that live outside the domain of the body that runs them. The names are translations, keyed
 * `repository-name-…`; a repository that no rule names shows its title, or else its address.
 */

// The second-level domains of the cantons, such as be.ch.
const cantons = "ag ai ar be bl bs fr ge gl gr ju lu ne nw ow sg sh so sz tg ti ur vd vs zg zh".split(" ");

/** The groups of the list, in their order: the Confederation, the KGK-CGC, the cantons, then every other repository. */
const Rank = { Federal: 0, Kgk: 1, Canton: 2, Other: 3 };

// A rule matches a host in its domain and, when it has a path, an address below that path.
const namedRepositories = [
  { domain: "admin.ch", name: "federal", rank: Rank.Federal },
  { domain: "kgk-cgc.ch", name: "kgk-cgc", rank: Rank.Kgk },
  { domain: "gis-daten.ch", path: "/nw-ow", name: "nw-ow", rank: Rank.Canton },
  { domain: "lisag.ch", path: "/ur", name: "ur", rank: Rank.Canton },
  { domain: "llv.li", name: "liechtenstein", rank: Rank.Other },
  { domain: "interlis.ch", name: "interlis", rank: Rank.Other },
  { domain: "ilitools.ch", name: "ilitools", rank: Rank.Other },
  { domain: "405.sia.ch", name: "sia405", rank: Rank.Other },
  { domain: "vsa.ch", name: "vsa", rank: Rank.Other },
];

/** The host and path of an address such as https://geo.so.ch/models/ or a repository name such as geo.admin.ch. */
function locationOf(address) {
  try {
    const url = new URL(address.includes("://") ? address : `https://${address}`);
    const path = url.pathname.replace(/\/+$/, "");
    return { host: url.hostname.replace(/^www\./, ""), path: path.toLowerCase(), shown: `${url.hostname}${path}` };
  } catch {
    return null;
  }
}

const isInDomain = (host, domain) => host === domain || host.endsWith(`.${domain}`);
const isBelowPath = (path, rulePath) => path === rulePath || path.startsWith(`${rulePath}/`);

function shortNameOf({ host, path }) {
  const named = namedRepositories.find(
    (rule) => isInDomain(host, rule.domain) && (!rule.path || isBelowPath(path, rule.path)),
  );
  if (named) {
    return named;
  }
  const [secondLevel, topLevel] = host.split(".").slice(-2);
  return topLevel === "ch" && cantons.includes(secondLevel) ? { name: secondLevel, rank: Rank.Canton } : null;
}

/** The repositories of the tree by their names. */
export function repositoriesByName(repositoryTree) {
  const repositories = new Map();
  const visit = (repository) => {
    repositories.set(repository.name, repository);
    repository.subsidiarySites.forEach(visit);
  };
  if (repositoryTree) {
    visit(repositoryTree);
  }
  return repositories;
}

/**
 * How the filter shows the repository named `name`: its short name in the language of `t`, its address (host and
 * path) and its rank in the list. `repository` is its node in the repository tree, or undefined for a selected
 * repository that the result lacks; its name, which is its host, then stands in for its address.
 */
export function describeRepository(name, repository, t) {
  const location = locationOf(repository?.uri ?? name);
  const shortName = location && shortNameOf(location);
  return {
    label: shortName ? t(`repository-name-${shortName.name}`) : repository?.title || location?.shown || name,
    address: location?.shown ?? name,
    rank: shortName?.rank ?? Rank.Other,
  };
}

/** Sorts described repositories by rank and, within a rank, alphabetically in the UI language. */
export const byRepositoryOrder = (language) => (a, b) => a.rank - b.rank || a.label.localeCompare(b.label, language);
