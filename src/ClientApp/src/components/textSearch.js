/** A text as searches in the browser compare it: without accents and in lower case, so "zurich" finds "Zürich". */
export const foldText = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
