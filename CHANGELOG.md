# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- The web interface has a new look: the navy of the INTERLIS logo as its main color, a light blue-grey background and the IBM Plex Sans and IBM Plex Mono typefaces. Buttons, checkboxes, input fields, chips, pagination and the result table follow the new design, and text and control outlines meet the WCAG 2.2 AA contrast ratios. Every control shows a navy focus ring when reached with the keyboard.
- The search finds models that contain all entered words, in any order and in any searched field, so `vsa dss` finds the VSADSS models. Text in double quotes is searched as one phrase. Words with ä, ö or ü also find the spelling with ae, oe or ue, and the other way round. Tags and referenced models match regardless of upper and lower case, and the search now also covers short descriptions and catalog titles. A result is marked as found through a referenced model only when nothing else about the model matches the search.
- The search ignores accents, in the search input as well as in the models: `amenagement` finds titles with "aménagement", `Gewasser` finds "Gewässer", and `Bâtiments` finds a model named `Batiments_V1`. This covers every searched field, catalogs, tags and referenced models included, and a straight apostrophe also finds a typographic one (`d'amenagement` finds "d’aménagement"). Words typed with ä, ö and ü or with ae, oe and ue still find both spellings. Typed without the dots, `Gewasser` finds "Gewässer" but not model names spelled with "Gewaesser".
- The app now needs the PostgreSQL extension `unaccent`, which comes with PostgreSQL. It installs the extension when it updates the database schema at startup, which requires the `CREATE` privilege on the database. Without that privilege, run `CREATE EXTENSION unaccent;` once as a user that has it before starting the new version.
- The app bar spans the window: the INTERLIS logo and the app name at its left edge, Impressum, embed code and language at its right edge. On phones the name shortens to "INTERLIS" so everything fits. The version moved from the bottom right corner of the window into a footer at the end of the page, and shows the version number only, without the commit it was built from.
- The start page introduces the search with a heading and a short explanation over a light survey grid, and offers three example searches (Bodenbedeckung, NappesSouterraines, Piani_trasporti_v1_0) that start a search with one click, and a button that lists all models, as a search with an empty field does. Once a search runs, the search field moves to the top of the page above the results; the app name in the app bar leads back to the start page, keeping the fixed filters of an embedded link. Both changes are animated: the search field slides up and widens while the start page fades out and the results fade in, and the way back plays this in reverse. A shared link, a reload, the app name on a model's details and the browser's back and forward buttons show the page at once. With reduced motion turned on in the operating system, the page switches without animation, menus, dialogs and tooltips open without their transitions, and the loading indicator stands still.
- The search field is larger, with the search button and a button that clears the typed text inside it, and its hint text shows in the field itself. Clearing the text leaves the results on screen until the next search. Search suggestions highlight the part of each model name that matches the typed text.
- On the results page the search field stays at the top of the window while the results scroll under it, in windows at least 500 px tall; in an embedded page that is the height of its iframe. Lower windows, such as phones held sideways, scroll it away with the page. Keyboard focus never hides under it. A new search made further down starts at the top of the page, and another page of the list or the table shows from its heading, which takes the keyboard focus. The results page keeps room for its scrollbar, so the page no longer shifts sideways when results arrive.
- Each result in the list is a card: the model name, its tags and schema language, the model repository with its host, the latest version, the issuer and the date of the last update with their labels, and below a line the file and the link to further information. A click anywhere on the card opens the model's details, also in a new tab with Ctrl or the middle mouse button; the file and further information links open on their own. Long values, such as an issuer's address or a file path, continue on further lines. The mark for models found through a referenced model explains itself in a tooltip on mouse hover and on keyboard focus. Dates show as in Switzerland in the interface language (01.05.2019), no longer in the browser's format. On narrow screens the facts stack, and the results header fits phones down to 320 px.
- List and table are switched with a segmented control.
- On windows at least 900 px wide the filter sits in a sidebar beside the results instead of a panel above them. Where the search field stays at the top of the window, the sidebar stays below it while the results scroll and scrolls on its own when it is taller than the window. Each group of filters opens and closes with its heading; all start open except the referenced models, and a group that a shared link filters always opens. "Alle zurücksetzen" in the sidebar removes every filter. The sidebar folds away with the button beside its title, for example to give the table more room, and the Filter button brings it back. The browser remembers a folded sidebar and closed groups for the next visit; they are not part of the link. On narrower windows the Filter button opens the filter in a drawer from the left, which closes with Escape, its close button or the button that shows how many models the filter lets through.
- The table shows its values as the cards do: the model repository with its host, dates as in Switzerland, a dash for a missing value, and the schema language, tags and referenced models as badges. Column headers no longer cut off their labels, and on narrow screens the table scrolls sideways instead of squeezing its columns. It shows 10 rows per page unless more are chosen, instead of 100, so its sideways scrollbar is closer at hand.
- A model's details show the model name as the page heading, with its tags and schema language beside it and buttons for the technical contact and further information when the model states them. The facts follow in rows: title, model repository with its host, latest version, issuer, date of the last update (as in Switzerland), file, referenced models and catalogue files, with a dash for what the model does not state. Long values and catalogue file addresses continue on further lines, so the page fits phones without scrolling sideways. The way back to the search is a link, so it also opens in a new tab.
- The model preview shows the model file with line numbers in a scroll area of its own that fits the window, so the file scrolls without the page; keyboard users reach it with Tab and scroll it with the arrow keys. Selected code copies without the line numbers, and a button copies the whole file and confirms it, also to screen readers, or says that copying failed.
- A search without matches shows a hint to try another term, filters that hide every model found say so, and a failed search says that it failed instead of showing zero models. Screen readers announce that a search is running, the number of models found (also when a filter changes it) and these messages, without moving the focus.

### Fixed

- The button that generates the embed code can be reached and opened with the keyboard and has a name for screen readers. The language menu on the app bar has a name for screen readers too, and its arrow is clearly visible on the navy bar.
- Screen readers announce the search button in the language of the interface ("Suchen", "Rechercher", "Cerca") instead of the English "search".

## v1.0.205 - 2026-12-18

### Added

- The notes of every GitHub release list the changes since the previous release, taken from this changelog.

### Changed

- The app updates the database schema at startup through migrations. A database created by an earlier version is taken over with its data, so a change to the data model no longer requires deleting the database.
- Every pre-release publishes its Docker image under its version tag (for example `:v1.0.200`) in addition to `:edge`, with an SBOM and a provenance attestation. A release adds `:latest` to exactly that image instead of building a new one, so the released image is the one that ran as pre-release.
- The web interface supports Chrome from version 117, Edge and Firefox from 121 and Safari from 17 (macOS and iOS). Before, it supported Chrome 109, Edge 121, Firefox 115 and Safari 15.4. Older browsers may no longer display it correctly.
- Results of a search made before, for example when going back from a model's details, appear at once instead of loading again. After an hour they are refreshed in the background, so a page left open picks up the models of the nightly update.
- Search suggestions appear once typing pauses, instead of being requested after every keystroke.
- A search or a model that fails to load because of a network or server error is tried once more after a second, so a short glitch no longer shows zero models.
- The address holds the search term, the filters, the list or table view and the page. Reloading the page, sharing its link or going back from a model's details shows the same results, with the filter panel open when it has filters set. The address of a model's details holds the search it was opened from, so the way back to it survives a reload.
- Filters apply as soon as they change; the "Filter anwenden" button is gone. A new search starts without the filters of the panel and on its first page.
- API: `GET /search` and `GET /search/suggest` with `repositoryNames` return only the models of the named repositories. Before, `/search` also returned the models of their parent and subsidiary repositories, and `/search/suggest` suggested those of their parent repositories.

### Fixed

- The page declares the language of the user interface (German, French or Italian) instead of English, so screen readers and browser translation use the right language. It follows a switch in the language menu.
- The results of the latest search are no longer replaced by those of an earlier search whose response arrives late.
- A search without matches no longer offers the filter, which listed the repositories of an earlier search or failed to open.
- A shared link with a search term shows the term in the search field.
- The links of the table view lead back to the current search instead of the first one made on the page.
- Hiding the results found through referenced models works on its own, without changing another filter.
- The "last updated" filter includes the models updated on its last day.
- The copy buttons of the embed dialog copy the tag as shown; the embed tag had a double slash in its address. Both tags have a space before `width`, and their fields are read-only and named for screen readers.
- The filter lists the repositories alphabetically by the host name it shows, on every level of the tree.
- Corrected wording, grammar and capitalization of the French, Italian and German interface texts. The French interface now calls the Impressum "Mentions légales" and the schema language "Langage du schéma".
