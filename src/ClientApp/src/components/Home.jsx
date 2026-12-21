import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Box } from "@mui/material";
import { Results } from "./Results";
import { SearchBand } from "./SearchBand";
import { SearchField } from "./SearchField";
import { SurveyGrid } from "./SurveyGrid";
import { HomeIntro } from "./HomeIntro";
import { ExampleSearches } from "./ExampleSearches";
import { useOnHomeLink } from "./HomeLink";
import { readFilters } from "./FilterValues";
import { SearchParams, startSearch } from "./SearchParams";
import { useLayoutSwitchMotion } from "./useLayoutSwitchMotion";
import { visuallyHidden } from "./visuallyHidden";
import { useLoadSearchResults, useSearchResults, useSuggestions } from "../queries";

// Without a search the page is the home page: the field sits in the middle under the intro, 800 px wide. With a search
// it moves to the top and takes the full width above the results, in a band that sticks while they scroll. The home
// content sits 36 px above the middle of the page, as designed, and keeps at least 32 px from the app bar on short
// windows.
const homeLayout = { justifyContent: "center", alignItems: "center", pt: 8, pb: 26 };
// Between the two the field widens or narrows around its center, through its max-width, above the content that fades
// out and in around it.
const fieldLayout = { width: "100%", alignSelf: "center", position: "relative", zIndex: 1 };
const homeFieldLayout = { ...fieldLayout, maxWidth: 800, mt: 10, mb: 5 };
const resultsFieldLayout = { ...fieldLayout, maxWidth: "100%" };
// Results that scroll into view, for example on keyboard focus, stop below the stuck search band. This is a margin of the
// results, not a scroll padding of the page: with one, the page would count the band as covered and scroll on every
// keystroke and every focus inside it, to uncover a field that stays where it is.
const resultsLayout = ({ breakpoints, stickySearch: { media, scrollMargin } }) => ({
  display: "flex",
  flexDirection: "column",
  [media]: {
    "& *": {
      scrollMarginTop: `${scrollMargin.xs}px`,
      [breakpoints.up("sm")]: { scrollMarginTop: `${scrollMargin.sm}px` },
    },
  },
});

/** Whether the search parameters show the home page: they have no search term, also not an empty one. */
const showsHome = (searchParams) => searchParams.get(SearchParams.Query) === null;

export function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get(SearchParams.Query);
  const isHome = showsHome(searchParams);
  // Text typed but not yet searched for, together with the search term it was typed over. Once the URL brings
  // another search, for example with the back button, the field shows that search's term instead.
  const [typed, setTyped] = useState({ text: null, over: query });
  const typedText = typed.over === query ? typed.text : null;
  const filters = readFilters(searchParams);
  const inputText = typedText ?? query ?? "";
  const searchResults = useSearchResults(query, filters);
  const loadSearchResults = useLoadSearchResults();
  // Only typed text asks for suggestions, not the term of a search already made.
  const searchOptions = useSuggestions(typedText ?? "", filters);
  const searchField = useRef(null);
  const fieldFrame = useRef(null);
  const grid = useRef(null);
  const intro = useRef(null);
  const examples = useRef(null);
  const results = useRef(null);
  // A status region that stays on the page from the start, so screen readers announce what the results put into it.
  // A region that appears together with its text often stays silent.
  const [announcer, setAnnouncer] = useState(null);
  const prepareLayoutSwitch = useLayoutSwitchMotion(isHome ? "home" : "results", {
    field: fieldFrame,
    parts: isHome ? { grid, intro, examples } : { results },
  });

  // The models are null while the search loads. When only refreshing cached results failed, the query keeps them, and
  // they stay on screen instead of the failure.
  const models = searchResults.data?.models ?? null;
  const searchFailed = searchResults.isError && models === null;

  // The app name leads back to the home page: from the results with the switch animated, on the home page it clears the
  // typed text.
  useOnHomeLink(() => {
    if (!isHome) {
      prepareLayoutSwitch();
    }
    setTyped({ text: null, over: null });
  });

  // Repeating the current search adds no history entry, so the back button never seems to do nothing.
  function search(term) {
    const next = startSearch(searchParams, term);
    // A search from the home page switches the layout, animated from where everything is now. A search from the results
    // starts at the top, so the new results show from their first model on.
    if (isHome) {
      prepareLayoutSwitch();
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    setTyped({ text: null, over: term });
    setSearchParams(next, { replace: next.toString() === searchParams.toString() });
    // Searching the same term again leaves the query key as it is, so TanStack Query has no reason of its own to load
    // it again. loadSearchResults loads a failed or outdated search anew, judged at this moment rather than at the
    // last render, and joins a request still running. The result list shows its outcome, a failure included.
    if (term === query) {
      loadSearchResults(term, filters).catch(() => {});
    }
  }

  // The examples disappear with the home page, so the focus moves on to the field rather than getting lost.
  function searchExample(example) {
    search(example);
    searchField.current?.focus();
  }

  // The children keep their places whether the home page shows or not, so React keeps the same search field.
  return (
    <Box name="home" sx={{ flexGrow: 1, display: "flex", flexDirection: "column", ...(isHome && homeLayout) }}>
      {isHome && <SurveyGrid ref={grid} />}
      {isHome && <HomeIntro ref={intro} />}
      <SearchBand sticky={!isHome}>
        <Box ref={fieldFrame} sx={isHome ? homeFieldLayout : resultsFieldLayout}>
          <SearchField
            ref={searchField}
            text={inputText}
            suggestions={searchOptions}
            // Clearing empties the field and leaves the page as it is, results included, until the next search.
            showClear={inputText !== ""}
            onTextChange={(text) => setTyped({ text, over: query })}
            onSearch={search}
            onClear={() => setTyped({ text: "", over: query })}
          />
        </Box>
      </SearchBand>
      {isHome && <ExampleSearches ref={examples} onSearch={searchExample} />}
      {!isHome && (
        <Box ref={results} sx={resultsLayout}>
          <Results
            models={models}
            repositoryTree={searchResults.data?.repositoryTree}
            failed={searchFailed}
            announcer={announcer}
          />
        </Box>
      )}
      <Box ref={setAnnouncer} role="status" sx={visuallyHidden} />
    </Box>
  );
}
