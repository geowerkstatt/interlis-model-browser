/**
 * The response of `GET /search` in the shape the backend returns: the repository tree from the root,
 * serialized by System.Text.Json with camelCase names (`MD5` becomes `mD5`).
 *
 * The values are chosen for the assertions in the specs; the spec's section "Test data" explains them.
 */

export const repositories = {
  interlis: { uri: "https://models.interlis.ch/", name: "interlis.ch", title: "INTERLIS Modellablage" },
  geoAdmin: { uri: "https://models.geo.admin.ch/", name: "geo.admin.ch", title: "Bundesmodelle" },
  solothurn: { uri: "https://geo.so.ch/models/", name: "so.ch", title: "Kanton Solothurn" },
};

/** The md5 of the test model with the given id: the id padded with zeros to 32 characters. */
export const md5Of = (id) => String(id).padStart(32, "0");

/** A model of the repository in the shape of the response; specs build results of their own with it. */
export const model = (
  repository,
  { id, name, schemaLanguage, issuer, published, isDependOnModelResult = false, dependsOnModel = [] },
) => ({
  id,
  mD5: md5Of(id),
  name,
  schemaLanguage,
  file: `${name}.ili`,
  version: published,
  publishingDate: `${published}T00:00:00Z`,
  title: null,
  dependsOnModel,
  tags: [],
  shortDescription: null,
  issuer,
  technicalContact: null,
  furtherInformation: null,
  fileContent: null,
  isDependOnModelResult,
  catalogueFiles: null,
  modelRepository: null,
  uri: `${repository.uri}${name}.ili`,
});

/** A node of the repository tree with its models and the repositories below it. */
export const repositoryNode = (repository, models, subsidiarySites = []) => ({
  hostNameId: repository.uri,
  uri: repository.uri,
  name: repository.name,
  title: repository.title,
  shortDescription: null,
  owner: null,
  technicalContact: null,
  subsidiarySites,
  models,
  catalogs: [],
});

const interlisModels = [
  model(repositories.interlis, {
    id: 1,
    name: "Wasser",
    schemaLanguage: "ili2_4",
    issuer: "https://www.interlis.ch/models",
    published: "2019-05-01",
    dependsOnModel: ["Units"],
  }),
  model(repositories.interlis, {
    id: 2,
    name: "Wasser_Leitungen_V1",
    schemaLanguage: "ili2_3",
    issuer: "https://www.interlis.ch/models",
    published: "2023-03-10",
    dependsOnModel: ["Units", "Wasser"],
  }),
  model(repositories.interlis, {
    id: 3,
    name: "Abwasser_V2",
    schemaLanguage: "ili2_4",
    issuer: null,
    published: "2024-06-01",
  }),
];

const geoAdminModels = [
  model(repositories.geoAdmin, {
    id: 4,
    name: "Gewaesserschutz_V1",
    schemaLanguage: "ili2_3",
    issuer: "https://www.geo.admin.ch",
    published: "2022-01-15",
  }),
  model(repositories.geoAdmin, {
    id: 5,
    name: "Grundwasser_V1_1",
    schemaLanguage: "ili1",
    issuer: "https://www.geo.admin.ch",
    published: "2018-11-20",
  }),
  model(repositories.geoAdmin, {
    id: 6,
    name: "Wasserbau_V2",
    schemaLanguage: "ili2_4",
    issuer: "https://www.geo.admin.ch",
    published: "2025-02-01",
  }),
  model(repositories.geoAdmin, {
    id: 7,
    name: "Hydrologie_V1",
    schemaLanguage: "ili2_4",
    issuer: "https://www.geo.admin.ch",
    published: "2025-09-01",
    isDependOnModelResult: true,
    dependsOnModel: ["Wasser"],
  }),
  model(repositories.geoAdmin, {
    id: 8,
    name: "Fischerei_V1",
    schemaLanguage: "ili2_3",
    issuer: "https://www.geo.admin.ch",
    published: "2021-07-07",
  }),
];

const solothurnModels = [
  model(repositories.solothurn, {
    id: 9,
    name: "SO_Wasserrechte_V1",
    schemaLanguage: "ili2_4",
    issuer: "https://geo.so.ch",
    published: "2024-12-01",
    dependsOnModel: ["CHAdminCodes_V1"],
  }),
  model(repositories.solothurn, {
    id: 10,
    name: "SO_Gewaesser_V1",
    schemaLanguage: "ili2_3",
    issuer: "https://geo.so.ch",
    published: "2020-04-04",
  }),
  model(repositories.solothurn, {
    id: 11,
    name: "SO_Naturgefahren_V1",
    schemaLanguage: "ili2_4",
    issuer: "https://geo.so.ch",
    published: "2026-01-10",
    isDependOnModelResult: true,
    dependsOnModel: ["Wasser", "Units"],
  }),
  model(repositories.solothurn, {
    id: 12,
    name: "SO_Wald_V1",
    schemaLanguage: "ili2_4",
    issuer: "https://geo.so.ch",
    published: "2016-08-08",
  }),
];

export const searchResult = repositoryNode(repositories.interlis, interlisModels, [
  repositoryNode(repositories.geoAdmin, geoAdminModels, [repositoryNode(repositories.solothurn, solothurnModels)]),
]);

export const searchModels = [...interlisModels, ...geoAdminModels, ...solothurnModels];
