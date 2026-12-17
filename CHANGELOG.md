# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- The notes of every GitHub release list the changes since the previous release, taken from this changelog.

### Changed

- The app updates the database schema at startup through migrations. A database created by an earlier version is taken over with its data, so a change to the data model no longer requires deleting the database.
- Every pre-release publishes its Docker image under its version tag (for example `:v1.0.200`) in addition to `:edge`, with an SBOM and a provenance attestation. A release adds `:latest` to exactly that image instead of building a new one, so the released image is the one that ran as pre-release.
- The web interface supports Chrome from version 117, Edge and Firefox from 121 and Safari from 17 (macOS and iOS). Before, it supported Chrome 109, Edge 121, Firefox 115 and Safari 15.4. Older browsers may no longer display it correctly.

### Fixed

- The page declares the language of the user interface (German, French or Italian) instead of English, so screen readers and browser translation use the right language. It follows a switch in the language menu.
