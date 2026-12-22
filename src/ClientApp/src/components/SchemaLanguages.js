export const SchemaLanguages = {
  ili1: "INTERLIS 1",
  ili2_1: "INTERLIS 2.1",
  ili2_2: "INTERLIS 2.2",
  ili2_3: "INTERLIS 2.3",
  ili2_4: "INTERLIS 2.4",
};

/** The version of each schema language, for sorting by it. */
export const SchemaLanguageVersions = { ili1: 1, ili2_1: 2.1, ili2_2: 2.2, ili2_3: 2.3, ili2_4: 2.4 };

/** The name of a schema language; one the app does not know shows as the backend gives it. */
export const schemaLanguageLabel = (schemaLanguage) => SchemaLanguages[schemaLanguage] ?? schemaLanguage;

/** Sorts schema languages by version, the newest first and unknown ones last. */
export const byNewestSchemaLanguage = (a, b) => (SchemaLanguageVersions[b] ?? 0) - (SchemaLanguageVersions[a] ?? 0);
