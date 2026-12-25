# DOMIXI — Claude Code Project Rules

This project uses `AGENTS.md` and `.agents/rules/*.md` as the single source of truth for all AI coding rules.
Before planning, writing code, modifying schemas/security rules, or deploying, read and strictly enforce:

1. `AGENTS.md` (overview & 5 non-negotiable rules)
2. `.agents/rules/01-spec-and-versioning.md` (Spec adherence, `release/vX.Y.Z`, snapshots & SemVer tags before deploy)
3. `.agents/rules/02-update-documentation.md` (Mandatory Vietnamese per-update `.md` review doc in `docs/updates/`)
4. `.agents/rules/03-oop-and-architecture.md` (Feature-First Clean Architecture, OOP/SOLID, `MinigameEngine`/`EdgeFeatureExtractor` interfaces, Figma Design Tokens)
5. `.agents/rules/04-privacy-and-security.md` (Strict Edge-First Privacy — never upload raw audio by default; mandatory pre-deploy security tests)
6. `.agents/rules/05-data-flow-contracts.md` (Schema-First contracts in `docs/contracts/`, offline-first queue, E2E critical path tests)
7. `.agents/rules/06-figma-and-mcp-workflow.md` (Figma MCP & ecosystem MCP usage; see `docs/MCP_SETUP.md`)

Always run `scripts/pre_deploy_check.sh vX.Y.Z` and confirm 100% pass before any real deployment.
