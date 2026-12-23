import { foldText } from "./textSearch";

/** The text with the first occurrence of the term marked, regardless of accents and case. */
export function MarkedMatch({ text, term }) {
  const foldedTerm = foldText(term.trim());
  // Accents that are characters of their own join their letter, so each character folds to one and keeps its position.
  const composed = text.normalize("NFC");
  const start = foldedTerm === "" ? -1 : foldText(composed).indexOf(foldedTerm);
  if (start === -1) {
    return text;
  }
  const end = start + foldedTerm.length;
  return (
    <>
      {composed.slice(0, start)}
      <mark>{composed.slice(start, end)}</mark>
      {composed.slice(end)}
    </>
  );
}
