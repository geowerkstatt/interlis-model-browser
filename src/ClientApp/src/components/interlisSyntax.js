/**
 * The syntax of INTERLIS files as the model preview colors it. It follows the TextMate grammar of the INTERLIS extension
 * for Visual Studio Code as of its release 1.0.4 (syntaxes/ili.tmLanguage.json in
 * https://github.com/GeoWerkstatt/vsc_interlis2_extension, MIT license), so a model looks the same in the preview as in
 * the editor: the same keywords and data types, comments, strings and numbers, and where two rules could match at the
 * same place, the one the grammar lists first wins. Unlike the grammar, a string does not end at an escaped quote (\").
 */

/** The kinds of token the preview colors. */
export const TokenKind = Object.freeze({
  keyword: "keyword",
  type: "type",
  string: "string",
  number: "number",
  comment: "comment",
});

// In the grammar's order, longest first, so the lists compare word by word with the grammar's keyword.other.ili and
// support.type.ili patterns.
const keywords = new Set(
  `NOINCREMENTALTRANSFER COUNTERCLOCKWISE ANYSTRUCTURE AGGREGATION ASSOCIATION CARDINALITY CONSTRAINTS DERIVATIVES
  ENUMTREEVAL INHERITANCE RESTRICTION SUBDIVISION TRANSLATION UNQUALIFIED AGGREGATES ATTRIBUTES CONSTRAINT CONTINUOUS
  CONTRACTED HALIGNMENT INSPECTION METAOBJECT PROJECTION VALIGNMENT VERTEXINFO ACCORDING ATTRIBUTE CLOCKWISE EXISTENCE
  MANDATORY PARAMETER PERIPHERY REFERENCE REFSYSTEM STRUCTURE SYMBOLOGY TRANSIENT UNDEFINED ABSTRACT ANYCLASS CIRCULAR
  CONTINUE DEFERRED EXTENDED EXTERNAL FUNCTION GENERICS INTERLIS LINEATTR LINESIZE OPTIONAL OVERLAPS REQUIRED ROTATION
  THATAREA THISAREA TRANSFER CONTEXT CONTOUR DEFAULT DEFINED DEGREES DEPENDS DERIVED ENUMVAL EXTENDS GENERIC GRAPHIC
  IMPORTS OBJECTS ORDERED RADIANS TIDSIZE VERSION WITHOUT BASKET DOMAIN FORMAT HIDING LNBASE OBJECT OTHERS PARENT
  REFSYS UNIQUE VERTEX BASED BLANK CLASS EQUAL FINAL FIRST GRADS IDENT LOCAL MODEL MTEXT TABLE TOPIC UNION WHERE XMLNS
  BASE CODE DIM1 DIM2 FONT FORM FREE FROM JOIN LAST LINE LIST NAME NULL SIGN THIS TYPE UNIT VIEW WHEN WITH ALL AND ANY
  BAG END FIX I16 I32 NOT OID SET TID URI AS AT BY IN NO OF ON OR PI TO`
    .trim()
    .split(/\s+/),
);

const types = new Set(
  `ARCS AREA BINARY BLACKBOX BOOLEAN COORD COORD2 COORD3 DATE DATETIME DIRECTED MULTIAREA MULTICOORD MULTIPOLYLINE
  MULTISURFACE NUMERIC POLYLINE STRAIGHTS SURFACE TEXT TIMEOFDAY XML`
    .trim()
    .split(/\s+/),
);

// One alternative per colored rule of the grammar, in its order. Keywords and data types are whole words, so one
// alternative takes every word and the word lists decide. The grammar's operators (--, ;, =, :) stay uncolored, and no
// other rule can start where one does, so they need no alternative. An unterminated comment or string runs to the end of
// the file, as in the editor.
const tokenPattern = new RegExp(
  [
    String.raw`(?<word>\b[A-Za-z]\w*)`,
    String.raw`(?<comment>!![^\n]*|/\*[\s\S]*?(?:\*/|$))`,
    String.raw`(?<string>"(?:[^"\\]|\\[\s\S])*"?)`,
    String.raw`(?<number>\b[+-]?\d+(?:\.\d*)?(?:[Ee][+-]?\d+)?\b|(?<=[{.\s])\*(?=[}\s;,]))`,
  ].join("|"),
  "g",
);

/**
 * The tokens of `source` in order. Together their texts are exactly `source`; `kind` is a TokenKind, or null for text
 * the preview leaves uncolored, such as names, operators and punctuation.
 */
export function tokenizeInterlis(source) {
  const tokens = [];
  let uncoloredStart = 0;
  for (const match of source.matchAll(tokenPattern)) {
    const kind = kindOf(match.groups);
    if (kind) {
      if (match.index > uncoloredStart) {
        tokens.push({ kind: null, text: source.slice(uncoloredStart, match.index) });
      }
      tokens.push({ kind, text: match[0] });
      uncoloredStart = match.index + match[0].length;
    }
  }
  if (uncoloredStart < source.length) {
    tokens.push({ kind: null, text: source.slice(uncoloredStart) });
  }
  return tokens;
}

function kindOf({ word, comment, string, number }) {
  if (word !== undefined) {
    return wordKindOf(word);
  }
  if (comment !== undefined) {
    return TokenKind.comment;
  }
  if (string !== undefined) {
    return TokenKind.string;
  }
  if (number !== undefined) {
    return TokenKind.number;
  }
  return null;
}

function wordKindOf(word) {
  if (keywords.has(word)) {
    return TokenKind.keyword;
  }
  if (types.has(word)) {
    return TokenKind.type;
  }
  return null;
}
