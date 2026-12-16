# Changelog

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- The notes of every GitHub release list the changes since the previous release, taken from this changelog.

### Changed

- Every pre-release publishes its Docker image under its version tag (for example `:v1.0.200`) in addition to `:edge`, with an SBOM and a provenance attestation. A release adds `:latest` to exactly that image instead of building a new one, so the released image is the one that ran as pre-release.

### Security

- Update frontend dependencies with known vulnerabilities, among them react-router and i18next.
