import { md5Of, repositories, searchModels } from "./searchResult.js";

/** The file content of the model "Wasser", shown in its model preview. */
export const wasserFileContent =
  'INTERLIS 2.4;\n\nMODEL Wasser (de)\n  AT "https://models.interlis.ch"\n  VERSION "2019-05-01" =\nEND Wasser.\n';

const details = (name, repository, extra = {}) => ({
  ...searchModels.find((model) => model.name === name),
  modelRepository: {
    hostNameId: repository.uri,
    uri: repository.uri,
    name: repository.name,
    title: repository.title,
    shortDescription: null,
    owner: null,
    technicalContact: null,
    subsidiarySites: [],
    models: [],
    catalogs: [],
  },
  catalogueFiles: [],
  ...extra,
});

/**
 * Responses of `GET /model/{md5}/{name}`. Wasser states everything a model can; Abwasser_V2 has neither file content nor
 * catalogue files, and no title, issuer, referenced models, technical contact or further information.
 */
const modelDetails = [
  details("Wasser", repositories.interlis, {
    title: "Wasserversorgung",
    tags: ["Wasser", "", "Leitungen"],
    technicalContact: "mailto:info@interlis.ch",
    furtherInformation: "https://www.interlis.ch/wasser",
    fileContent: { mD5: md5Of(1), content: wasserFileContent, models: null },
    catalogueFiles: [
      "https://models.interlis.ch/kataloge/wasser/typen.xml",
      "https://models.interlis.ch/kataloge/codes.xml",
      "https://models.interlis.ch/zustaende.xml",
      "https://models.interlis.ch/kataloge/arten.xml",
    ],
  }),
  details("Wasser_Leitungen_V1", repositories.interlis, {
    fileContent: { mD5: md5Of(2), content: "INTERLIS 2.3;\n", models: null },
  }),
  details("Abwasser_V2", repositories.interlis),
];

export const findModelDetails = (md5, name) => modelDetails.find((model) => model.mD5 === md5 && model.name === name);
