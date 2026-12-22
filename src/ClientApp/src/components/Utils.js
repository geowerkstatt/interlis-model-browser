import { issuerPartsOf } from "./filter/issuers";

/**
 * The models of the repository tree, each with what the filter selects by, the name of its repository as
 * `repositoryName` and the parts of its issuer as `issuerParts` (issuers.js), and with the repository as
 * `repositoryLabel` ("title · host"; only the host when the repository has no title).
 */
export const getAllModels = (repositoryNode) => {
  const repositoryLabel = [repositoryNode.title, hostnameOf(repositoryNode.uri)].filter(Boolean).join(" · ");

  return [
    ...(repositoryNode.models?.map((model) => ({
      ...model,
      repositoryName: repositoryNode.name,
      repositoryLabel,
      issuerParts: issuerPartsOf(model.issuer),
    })) ?? []),
    ...repositoryNode.subsidiarySites.flatMap((r) => getAllModels(r)),
  ];
};

/** The host of an address, such as models.interlis.ch for https://models.interlis.ch/. */
export const hostnameOf = (uri) => new URL(uri).hostname;

/** Shown for a fact the model does not state. */
export const noValue = "-";

/** A date as the UI language writes it in Switzerland, with two-digit day and month as in 01.05.2019. */
export const formatDate = (date, language) =>
  new Date(date).toLocaleDateString(`${language}-CH`, { day: "2-digit", month: "2-digit", year: "numeric" });

export const sortRepositoryTree = (sites) => {
  sites.sort((a, b) => a.name.localeCompare(b.name));
  sites.forEach((node) => {
    if (node.subsidiarySites.length > 0) {
      sortRepositoryTree(node.subsidiarySites);
    }
  });
};
