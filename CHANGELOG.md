# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- The notes of every GitHub release list the changes since the previous release, taken from this changelog.

### Changed

- Every pre-release publishes its Docker image under its version tag (for example `:v1.0.200`) in addition to `:edge`, with an SBOM and a provenance attestation. A release adds `:latest` to exactly that image instead of building a new one, so the released image is the one that ran as pre-release.
- The web interface supports Chrome and Edge from version 111, Firefox from 114 and Safari from 16.4, all released in 2023. Before, it supported Chrome 87, Edge 88, Firefox 78 and Safari 14. Older browsers may no longer load it.

### Fixed

- The page declares the language of the user interface (German, French or Italian) instead of English, so screen readers and browser translation use the right language. It follows a switch in the language menu.
