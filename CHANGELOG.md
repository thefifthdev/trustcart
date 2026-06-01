# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- ⛓ `marketplace-escrow` Soroban contract: list / order / deliver / confirm /
  cancel / refund-expired lifecycle with price escrow, a constructor-configurable
  protocol fee (1%), custom errors, events, and storage TTL management. 22 unit tests.
- 📦 `@trustcart/marketplace-client` — typed TypeScript bindings.
- 🌐 Next.js web app wired to Stellar testnet for the list → order → deliver →
  confirm flow, with Stellar Wallets Kit support.
- ⚙️ Express + Prisma metadata indexer storing off-chain item details by listing id.
- 📖 Architecture, deployment, contract-API, local-runbook, and security docs.
- 🔧 CI (fmt/clippy/test + lint/build + size budgets), secret scanning, dependency
  audit, and full contribution infrastructure.

### Deployed

- Testnet: `marketplace-escrow` at
  `CDRJORPUFXD54OEE4ZIMYN7WPXZCRVYPO7F5UCRT4SNSKMT5PPIBGK36` (1% fee).
