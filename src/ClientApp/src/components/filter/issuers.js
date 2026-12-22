import { byCount, increase } from "./counts";
import { isHit } from "./options";

/**
 * How the filter groups the issuers. The models state them as addresses, the same office in many spellings, so the
 * filter offers two levels, both derived from the address so that a new issuer finds its place without a change here:
 *
 * - The domain, the last two parts of the host, such as admin.ch.
 * - The office within its domain: the path of the address without a leading "models", or else the part of the host
 *   before the domain. So https://models.geo.admin.ch/BLW, http://models.geo.admin.ch/blw/ and https://www.blw.admin.ch
 *   are one office. This compares names only: within a domain, one owner assigns both the paths and the hosts.
 *
 * A mail address is an office of its own in the domain of its host, and a text that is no address a domain of its own.
 * The filter selects a domain by its name and an office by "domain/office", both in lower case, for example
 * admin.ch/blw.
 */

/** The value that selects the models without an issuer. */
const NO_ISSUER = "-";

const schemePattern = /^(mailto:|[a-z][a-z0-9+.-]*:\/\/)/i;

const withoutExtraSlashes = (text) => text.replace(/\/{2,}/g, "/").replace(/^\/|\/$/g, "");

/** The address without what does not tell issuers apart: scheme, "www.", query, doubled and closing slashes. */
const plainAddressOf = (issuer) =>
  withoutExtraSlashes(
    issuer
      .trim()
      .replace(schemePattern, "")
      .replace(/^www\./i, "")
      .replace(/[?#].*$/, ""),
  );

/**
 * The parts of an issuer as a model states it: `domain` and `office` are the values that select it. `name` is the
 * office's name as written in the address, or null when only the host tells the office. A model without an issuer has
 * NO_ISSUER as its domain and no office.
 */
export function issuerPartsOf(issuer) {
  const address = plainAddressOf(issuer ?? "");
  if (!address || address === NO_ISSUER) {
    return { domain: NO_ISSUER, office: null, name: null, address: null };
  }
  const [location, ...path] = address.split("/");
  const host = location.split("@").at(-1).replace(/:\d+$/, "").replace(/\.+$/, "").toLowerCase();
  if (!host || /\s/.test(host)) {
    // A slash separates the office from its domain in the values, so the domain itself cannot hold one.
    const domain = address.replaceAll("/", " ").trim().toLowerCase();
    return { domain, office: `${domain}/${domain}`, name: null, address };
  }
  const labels = host.split(".");
  const domain = labels.slice(-2).join(".");
  const subdomain = labels.slice(0, -2).join(".");
  const name = location.includes("@") ? location : path.join("/").replace(/^models(\/|$)/i, "");
  return { domain, office: `${domain}/${(name || subdomain || domain).toLowerCase()}`, name: name || null, address };
}

/** The domain of a value, which is the value itself when it stands for a whole domain. */
export const domainOf = (value) => value.split("/")[0];

/** A value of a link as the filter writes it. An issuer as the models state it selects its office. */
const normalizedValueOf = (value) =>
  schemePattern.test(value) ? issuerPartsOf(value).office : withoutExtraSlashes(value.trim()).toLowerCase();

/**
 * The selection that the values of a link stand for, also when they are written by hand: each value once, and no office
 * of a domain that is selected as a whole.
 */
export function issuerSelectionOf(values) {
  const selected = [...new Set(values.map(normalizedValueOf).filter(Boolean))];
  return selected.filter((value) => domainOf(value) === value || !selected.includes(domainOf(value)));
}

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
 * The domains as options of the filter (options.js) in the order to show: the most frequent in the result first, models
 * without an issuer last. A selected value that the result lacks is part of them. `counts` maps the values to their
 * numbers of models. `offices` are the domain's offices, options too, and `showsOffices` tells whether they show below
 * it, as they do once it is selected; a whole domain with a single office does not show it.
 */
export function issuerOptionsOf(domains, selected, counts, t) {
  const values = [...new Set([...domains.keys(), ...selected.map(domainOf)])];
  const frequencyOf = (domain) => domains.get(domain)?.count ?? 0;
  const isNone = (domain) => (domain === NO_ISSUER ? 1 : 0);
  const optionOf = (value) => ({ value, count: counts.get(value) ?? 0, isSelected: selected.includes(value) });
  return values
    .sort((a, b) => isNone(a) - isNone(b) || frequencyOf(b) - frequencyOf(a) || a.localeCompare(b))
    .map((domain) => {
      const offices = officesOf(domain, domains, selected).map((office) => {
        const { label, addresses } = describeOffice(office, domains);
        return { ...optionOf(office), label, detail: addresses.join("\n") };
      });
      const option = optionOf(domain);
      const isPartial = offices.some((office) => office.isSelected);
      const showsOffices = isPartial || (option.isSelected && offices.length > 1);
      return { ...option, label: domainLabel(domain, t), isPartial, offices, showsOffices };
    });
}

/**
 * The options of issuerOptionsOf that the term finds. A domain found by its own name shows as before the search. Any
 * other domain shows with those of its offices that the term finds, also when it is not selected; its only office does
 * not show below it, so the domain then tells the office's address.
 */
export const searchIssuers = (options, term) =>
  options.flatMap((option) => {
    if (isHit(option, term)) {
      return [option];
    }
    const offices = option.offices.filter((office) => isHit(office, term));
    if (offices.length === 0) {
      return [];
    }
    const isOnlyOffice = option.offices.length === 1 && !option.showsOffices;
    return [
      isOnlyOffice
        ? { ...option, detail: offices[0].detail || offices[0].label }
        : { ...option, offices, showsOffices: true },
    ];
  });

function officesOf(domain, domains, selected) {
  const offices = domains.get(domain)?.offices ?? new Map();
  const selectedOffices = selected.filter((value) => value !== domain && domainOf(value) === domain);
  const countOf = (office) => offices.get(office)?.count ?? 0;
  return [...new Set([...offices.keys(), ...selectedOffices])].sort(
    (a, b) => countOf(b) - countOf(a) || a.localeCompare(b),
  );
}
