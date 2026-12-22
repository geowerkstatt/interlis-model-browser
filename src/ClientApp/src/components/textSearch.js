/** A text as searches in the browser compare it: without accents and in lower case, so "zurich" finds "Zürich". */
export const foldText = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Where the text holds the term for the first time, regardless of accents and case, as { start, end } in the text as it
 * is written; null when it does not hold the term or the term is empty.
 */
export function findTerm(text, term) {
  const foldedTerm = foldText(term.trim());
  if (!foldedTerm) {
    return null;
  }
  // Folding can change the length of a text, so each folded character keeps the position it comes from.
  const positions = [];
  let foldedText = "";
  let position = 0;
  for (const character of text) {
    const folded = foldText(character);
    foldedText += folded;
    positions.push(...Array(folded.length).fill(position));
    position += character.length;
  }
  const start = foldedText.indexOf(foldedTerm);
  return start === -1 ? null : { start: positions[start], end: positions[start + foldedTerm.length] ?? text.length };
}
