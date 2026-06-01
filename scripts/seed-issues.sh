#!/usr/bin/env bash
# Seed TrustCart's contributor backlog as labeled GitHub issues.
#
# Requires the GitHub CLI authenticated against the repo (`gh auth status`).
# Run once on a fresh repo.
set -euo pipefail

REPO="${REPO:-thefifthdev/trustcart}"

ensure_label() {
  gh label create "$1" --repo "$REPO" --color "$2" --description "$3" 2>/dev/null || true
}

ensure_label "Stellar Wave"     "7c5cff" "Eligible for Stellar Wave / Drips contributor rewards"
ensure_label "good first issue" "2dd4bf" "Good for newcomers"
ensure_label "area: contract"   "5319e7" "Soroban contract"
ensure_label "area: web"        "1d76db" "Next.js web app"
ensure_label "area: server"     "0e8a16" "Express/Prisma indexer"
ensure_label "area: docs"       "d4c5f9" "Documentation"

issue() {
  local title="$1" labels="$2" body="$3"
  echo "Creating: $title"
  gh issue create --repo "$REPO" --title "$title" --label "$labels" --body "$body"
}

issue "feat(contract): dispute & arbitration flow" \
  "Stellar Wave,area: contract" \
  $'## Problem\nIf a buyer claims non-delivery and the seller disagrees, there is no neutral path.\n\n## Proposed solution\nAdd a Disputed state and an arbiter who can split or award escrow.\n\n## Acceptance criteria\n- [ ] open_dispute / resolve_dispute\n- [ ] Tests for each resolution outcome'

issue "feat(contract): on-chain seller reputation" \
  "Stellar Wave,area: contract" \
  $'## Problem\nBuyers cannot judge seller reliability.\n\n## Acceptance criteria\n- [ ] Track completed/refunded counts per seller\n- [ ] reputation(seller) view\n- [ ] Tests'

issue "feat(contract): partial refunds / split settlement" \
  "area: contract" \
  $'## Problem\nConfirm is all-or-nothing.\n\n## Acceptance criteria\n- [ ] Allow a buyer+seller agreed split on confirm\n- [ ] Tests'

issue "feat(contract): configurable fee update by admin" \
  "area: contract" \
  $'## Problem\nThe fee is fixed at construction.\n\n## Acceptance criteria\n- [ ] Admin can update fee_bps within the 10% cap\n- [ ] Tests'

issue "feat(web): seller dashboard (my listings & orders)" \
  "Stellar Wave,area: web" \
  $'## Acceptance criteria\n- [ ] /dashboard lists items where I am seller or buyer\n- [ ] Filter by status'

issue "feat(web): category browse & search" \
  "good first issue,area: web" \
  $'## Acceptance criteria\n- [ ] Filter listings by category/tag\n- [ ] Search over title/description'

issue "feat(web): image upload & preview on listings" \
  "good first issue,area: web" \
  $'## Acceptance criteria\n- [ ] Upload an image when listing\n- [ ] Show it on the card + detail page'

issue "feat(web): wallet network-mismatch warning banner" \
  "good first issue,area: web" \
  $'## Acceptance criteria\n- [ ] Detect connected network\n- [ ] Banner prompting to switch to Testnet'

issue "feat(server): order status webhooks" \
  "area: server" \
  $'## Acceptance criteria\n- [ ] Subscribe endpoint\n- [ ] Notify seller on order, buyer on delivery'

issue "feat(server): pagination for the listings API" \
  "good first issue,area: server" \
  $'## Acceptance criteria\n- [ ] Cursor/offset pagination on GET /api/listings'

issue "test(web): Playwright e2e for list → order → confirm" \
  "Stellar Wave,area: web" \
  $'## Acceptance criteria\n- [ ] Playwright spec driving the full flow against a mocked wallet\n- [ ] Wired into CI'

issue "docs: add a buyer/seller walkthrough (GIF) to the README" \
  "good first issue,area: docs" \
  $'## Acceptance criteria\n- [ ] Short GIF of listing + ordering\n- [ ] Embedded in README'

echo "Done. Seeded contributor issues on $REPO."
