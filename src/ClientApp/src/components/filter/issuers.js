/**
 * How the filter groups the issuers. The models state them as addresses, the same office in many spellings, so the
 * filter offers two levels, both derived from the address so that a new issuer finds its place without a change here:
 *
 * - The domain, the last two parts of the host, such as admin.ch.
 * - The office within its domain: the path of the address without a leading "models", or else the part of the host
 *   before the domain. So https://models.geo.admin.ch/BLW, http://models.geo.admin.ch/blw/ and https://www.blw.admin.ch
 *   are one office. This compares names only: within a domain, one owner assigns both the paths and the hosts.
 *
 * A mail address is an office of its own in the domain of its host. The filter selects a domain by its name and an
 * office by "domain/office" in lower case, for example admin.ch/blw.
 */

/** The value that selects the models without an issuer. */
const NO_ISSUER = "-";

const schemePattern = /^(mailto:|[a-z][a-z0-9+.-]*:\/\/)/i;

/** The address without what does not tell issuers apart: scheme, "www.", query, doubled and closing slashes. */
const plainAddressOf = (issuer) =>
  issuer
    .trim()
    .replace(schemePattern, "")
    .replace(/^www\./i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/|\/$/g, "");

/**
 * The parts of an issuer as a model states it: `domain` and `office` are the values that select it. `name` is the
 * office's name as written in the address, or null when only the host tells the office. A model without an issuer has
 * NO_ISSUER as its domain and no office.
 */
export function issuerPartsOf(issuer) {
  const address = plainAddressOf(issuer ?? "");
  if (!address) {
    return { domain: NO_ISSUER, office: null, name: null, address: null };
  }
  const [location, ...path] = address.split("/");
  const hostLabels = location.split("@").at(-1).replace(/:\d+$/, "").toLowerCase().split(".");
  const domain = hostLabels.slice(-2).join(".");
  const subdomain = hostLabels.slice(0, -2).join(".");
  const name = location.includes("@") ? location : path.join("/").replace(/^models(\/|$)/i, "");
  return { domain, office: `${domain}/${(name || subdomain || domain).toLowerCase()}`, name: name || null, address };
}

/** The domain of a selected value, which is the value itself when it selects a whole domain. */
const domainOf = (value) => value.split("/")[0];

/** Drops the offices of domains that are selected as a whole, which a link written by hand can hold side by side. */
export const withoutCoveredOffices = (selected) =>
  selected.filter((value) => domainOf(value) === value || !selected.includes(domainOf(value)));

/** Selects the whole domain, in place of single offices of it, or removes it. */
export const toggleDomain = (selected, domain, isChecked) => {
  const others = selected.filter((value) => domainOf(value) !== domain);
  return isChecked ? [...others, domain] : others;
};

/**
 * Selects an office, which narrows a domain selected as a whole to it, or removes it. The domain stays selected as a
 * whole when its last office goes, as nothing selected below a domain stands for all of it.
 */
export const toggleOffice = (selected, office, isChecked) => {
  const domain = domainOf(office);
  const others = selected.filter((value) => value !== office && value !== domain);
  if (isChecked) {
    return [...others, office];
  }
  return others.some((value) => domainOf(value) === domain) ? others : [...others, domain];
};

const increase = (counts, key) => counts.set(key, (counts.get(key) ?? 0) + 1);

/** The keys of a Map of counts, the highest count first and equal ones alphabetically. */
const byCount = (counts) =>
  [...counts].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b)).map(([key]) => key);

/** The spellings that differ in more than upper and lower case, each as it occurs most, the most frequent first. */
function distinctSpellings(counts) {
  const spellings = new Map();
  byCount(counts).forEach((spelling) => {
    const key = spelling.toLowerCase();
    spellings.set(key, spellings.get(key) ?? spelling);
  });
  return [...spellings.values()];
}

/**
 * The issuers of the models by their domains: a Map of { count, offices }, with `offices` a Map of
 * { count, names, addresses } by the values that select them. `names` and `addresses` count the spellings in use.
 */
export function issuersByDomain(models) {
  const domains = new Map();
  models.forEach(({ issuerParts: { domain, office, name, address } }) => {
    const entry = domains.get(domain) ?? { count: 0, offices: new Map() };
    entry.count += 1;
    domains.set(domain, entry);
    if (office) {
      const spellings = entry.offices.get(office) ?? { count: 0, names: new Map(), addresses: new Map() };
      spellings.count += 1;
      entry.offices.set(office, spellings);
      increase(spellings.addresses, address);
      if (name) {
        increase(spellings.names, name);
      }
    }
  });
  return domains;
}

/**
 * How the filter shows an office: its name as the models spell it most, or else its address, and all its addresses
 * unless the label tells the only one. `domains` comes from issuersByDomain; a selected office that it lacks shows the
 * value that selects it.
 */
export function describeOffice(office, domains) {
  const domain = domainOf(office);
  const spellings = domains.get(domain)?.offices.get(office);
  if (!spellings) {
    return { label: office.slice(domain.length + 1), addresses: [] };
  }
  const addresses = distinctSpellings(spellings.addresses);
  const label = byCount(spellings.names)[0] ?? addresses[0];
  return { label, addresses: addresses.length === 1 && addresses[0] === label ? [] : addresses };
}

/** The name of a domain in the language of `t`. */
export const domainLabel = (domain, t) => (domain === NO_ISSUER ? t("no-issuer") : domain);

/** The name of a selected domain or office on its own, away from the list: an office follows its domain. */
export function issuerLabel(value, domains, t) {
  const domain = domainOf(value);
  return domain === value ? domainLabel(domain, t) : `${domain} › ${describeOffice(value, domains).label}`;
}

/**
 * The domains with their offices in the order to show: the most frequent in the result first, models without an issuer
 * last. A selected value that the result lacks is part of it.
 */
export function issuerTreeOf(domains, selected) {
  const values = [...new Set([...domains.keys(), ...selected.map(domainOf)])];
  const countOf = (domain) => domains.get(domain)?.count ?? 0;
  const isNone = (domain) => (domain === NO_ISSUER ? 1 : 0);
  return values
    .sort((a, b) => isNone(a) - isNone(b) || countOf(b) - countOf(a) || a.localeCompare(b))
    .map((domain) => ({ domain, offices: officesOf(domain, domains, selected) }));
}

function officesOf(domain, domains, selected) {
  const offices = domains.get(domain)?.offices ?? new Map();
  const selectedOffices = selected.filter((value) => value !== domain && domainOf(value) === domain);
  const countOf = (office) => offices.get(office)?.count ?? 0;
  return [...new Set([...offices.keys(), ...selectedOffices])].sort(
    (a, b) => countOf(b) - countOf(a) || a.localeCompare(b),
  );
}
