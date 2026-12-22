import { findTerm } from "./textSearch";

/** The text with the first occurrence of the term marked, regardless of accents and case. */
export function MarkedMatch({ text, term }) {
  const match = findTerm(text, term);
  if (!match) {
    return text;
  }
  return (
    <>
      {text.slice(0, match.start)}
      <mark>{text.slice(match.start, match.end)}</mark>
      {text.slice(match.end)}
    </>
  );
}
