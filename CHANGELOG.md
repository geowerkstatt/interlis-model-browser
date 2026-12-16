# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- The notes of every GitHub release list the changes since the previous release, taken from this changelog.

### Changed

- Every pre-release publishes its Docker image under its version tag (for example `:v1.0.200`) in addition to `:edge`, with an SBOM and a provenance attestation. A release adds `:latest` to exactly that image instead of building a new one, so the released image is the one that ran as pre-release.
- The web interface supports Chrome from version 117, Edge and Firefox from 121 and Safari from 17 (macOS and iOS). Before, it supported Chrome 109, Edge 121, Firefox 115 and Safari 15.4. Older browsers may no longer display it correctly.
- Results of a search made before, for example when going back from a model's details, appear at once instead of loading again. After an hour they are refreshed in the background, so a page left open picks up the models of the nightly update.
- Search suggestions appear once typing pauses, instead of being requested after every keystroke.
- A search or a model that fails to load because of a network or server error is tried once more after a second, so a short glitch no longer shows zero models.

### Fixed

- The page declares the language of the user interface (German, French or Italian) instead of English, so screen readers and browser translation use the right language. It follows a switch in the language menu.
- The results of the latest search are no longer replaced by those of an earlier search whose response arrives late.
- A search without matches no longer offers the filter, which listed the repositories of an earlier search or failed to open.
