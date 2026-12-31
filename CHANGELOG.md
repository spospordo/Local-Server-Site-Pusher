# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Fixed
- **Flight API Key Preservation**: Fixed issue where AviationStack API key was not preserved when saving Smart Mirror configuration. The system now properly retains the flight API key along with other API keys, preventing false "Invalid API key or unauthorized access" errors during flight validation.
- **Improved Flight Validation Logging**: Added detailed logging to track API key usage and presence during flight validation operations for easier debugging.
- **Enhanced Error Messages**: Flight validation errors now provide more specific and actionable guidance, directing users to Smart Mirror settings when API key issues occur.

## [2.34.25] - 2026-12-31

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #761 from spospordo/copilot/fix-calendar-widget-recurring-events
  - Refresh calendar display window on cache hits
  - Expand calendar recurrences in display window
  - Initial plan


## [2.34.24] - 2026-12-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #759 from spospordo/copilot/fix-calendar-events-display
  - Harden URL-keyed calendar cache maps
  - Align calendar cache status with current configuration
  - Preserve calendar feed status and clarify validation
  - Align calendar validation with displayed events
  - Initial plan


## [2.34.23] - 2026-12-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #757 from spospordo/copilot/webhook-trigger-fix
  - Support self-signed LAN webhooks, specific trigger errors and seeded Redeploy LSSP entry
  - Initial plan


## [2.34.22] - 2026-12-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #755 from spospordo/copilot/add-favicon-to-lssp-pages
  - Update static restoration test fixtures
  - Add favicon to LSSP interface pages
  - Initial plan


## [2.34.21] - 2026-12-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #753 from spospordo/copilot/fix-temp-change-fires
  - Apply remaining changes
  - Bin OpenWeather forecast by local day to fix noisy Temp Change alerts
  - Initial plan


## [2.34.20] - 2026-12-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #751 from spospordo/copilot/fix-ai-display-card-scrollbar
  - Auto-size sandboxed AI Display HTML cards
  - Initial plan


## [2.34.19] - 2026-12-25

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #749 from spospordo/copilot/extend-renew-car-insurance-policy
  - Reject invalid insurance update intervals
  - Fix linked insurance period corrections
  - Add check for linked insurance periods before deletion
  - Refactor update policy validation logic
  - Validate linked insurance period boundaries
  - Add linked insurance periods and shared coverage
  - Initial plan


## [2.34.18] - 2026-12-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #747 from spospordo/copilot/track-smog-testing-renewals
  - Add vehicle smog and registration tracking
  - Initial plan


## [2.34.17] - 2026-12-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #745 from spospordo/copilot/make-ai-display-tiles-identical
  - Align AI cards and prevent SmartWidget clipping
  - Initial plan


## [2.34.16] - 2026-12-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #743 from spospordo/copilot/fix-ai-display-tiles-theme
  - Fix accent-green color in light theme
  - Make AI Display cards follow the mirror theme
  - Initial plan


## [2.34.15] - 2026-12-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #741 from spospordo/copilot/ai-display-style-classes
  - Preserve AI Display metadata in oversized results
  - Add safe styled classes to AI Display tiles
  - Initial plan


## [2.34.14] - 2026-12-21

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #739 from spospordo/copilot/add-agent-gated-ai-display
  - Fix MCP display redaction and write completion
  - Add opt-in MCP AI Display publishing
  - Initial plan


## [2.34.13] - 2026-11-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #737 from spospordo/copilot/let-ai-assistant-publish-html-images
  - Harden filesystem mocks in AI Display tests
  - Add safe AI Display publishing to Smart Mirror
  - Initial plan


## [2.34.12] - 2026-11-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #736 from spospordo/copilot/tune-dashboard-assistant-read-only-mcp-access
  - Prevent AI agent settings save race
  - Harden agent access authentication
  - Add read-only MCP agent access
  - Initial plan


## [2.34.11] - 2026-10-31

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #734 from spospordo/copilot/finance-import-warn-on-duplicates
  - Warn on finance import duplicates and large changes
  - Initial plan


## [2.34.10] - 2026-10-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #732 from spospordo/copilot/add-read-only-dashboard-ai-assistant
  - Add read-only dashboard AI assistant with tool calling, redaction, log/calendar tools
  - Initial plan


## [2.34.9] - 2026-10-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #730 from spospordo/copilot/allow-admin-adjust-pill-count
  - Protect medication adjustment endpoint with CSRF token
  - Add admin medication count adjustments
  - Initial plan


## [2.34.8] - 2026-10-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #725 from spospordo/copilot/fix-weekly-medication-scheduling-edge-cases
  - Fix remaining medication review findings
  - Fix medication schedule review feedback
  - Fix weekly medication scheduling edge cases
  - Initial plan


## [2.34.7] - 2026-10-06

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #723 from spospordo/copilot/fix-weekly-medications-display
  - Fix weekly medication portal visibility
  - Initial plan


## [2.34.6] - 2026-10-05

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #721 from spospordo/copilot/fix-weekly-injectables-default-value
  - Fix weekly cadence follow-up issues
  - Fix weekly injectable medication forecasting
  - Initial plan


## [2.34.5] - 2026-09-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #719 from spospordo/copilot/correct-medication-recording-defaults
  - Fix weekly injectable medication defaults
  - Initial plan


## [2.34.4] - 2026-09-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #717 from spospordo/copilot/persist-github-pages-upload-setting
  - Fix GitHub Pages settings tab persistence
  - Initial plan


## [2.34.3] - 2026-09-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #715 from spospordo/copilot/restore-admin-create-medication-users
  - Harden admin medication user creation
  - Restore admin medication user creation
  - Initial plan


## [2.34.2] - 2026-09-16

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #713 from spospordo/copilot/fix-drive-time-widget
  - Resolve drive time test CodeQL alert
  - Fix drive time widget location filtering
  - Initial plan


## [2.34.1] - 2026-09-06

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #711 from spospordo/copilot/fix-medication-edit-workflow
  - Update medication edit save workflow
  - Initial plan


## [2.34.0] - 2026-09-06

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #709 from spospordo/copilot/improve-medication-refill-workflow
  - chore: drop incidental lockfile update
  - feat: improve medication refill management
  - Initial plan


## [2.33.0] - 2026-09-06

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #707 from spospordo/copilot/add-medication-refill-workflow
  - feat: add medication refill workflow
  - Initial plan


## [2.32.1] - 2026-09-02

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #705 from spospordo/copilot/show-minimal-medication-widget
  - Add smart mirror medication reminder
  - Initial plan


## [2.32.0] - 2026-09-02

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #703 from spospordo/copilot/add-admin-created-medication-portal-links
  - feat: add medication local network links
  - Initial plan


## [2.31.2] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #701 from spospordo/copilot/add-dedicated-admin-regimen-save-workflow
  - Add dedicated admin regimen save workflow
  - Initial plan


## [2.31.1] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #699 from spospordo/copilot/fix-admin-medication-regimen-saving
  - Fix admin medication regimen save visibility
  - Initial plan


## [2.31.0] - 2026-09-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #697 from spospordo/copilot/add-dated-medication-changes
  - fix: polish medication regimen forecasting
  - feat: add dated medication regimen tracking
  - Initial plan


## [2.30.2] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #695 from spospordo/copilot/add-estimated-remaining-pill-count-alerts
  - Harden medication alert rendering
  - Polish medication pill alert logic
  - Refine medication pill threshold handling
  - Add medication remaining pill alerts
  - Initial plan


## [2.30.1] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #693 from spospordo/copilot/add-medications-smart-widget
  - Polish medications widget review fix
  - Add smart widget medications alerts
  - Initial plan


## [2.30.0] - 2026-09-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #691 from spospordo/copilot/enhance-calendar-event-filtering
  - chore: refine grouped calendar filter logging
  - fix: sort grouped calendar appointment summaries
  - feat: group filtered smart mirror calendar events
  - Initial plan


## [2.29.0] - 2026-09-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #690 from spospordo/copilot/add-admin-medication-summary-view
  - refactor: name medication summary max window
  - refactor: simplify medication summary lookup
  - feat: add admin medication adherence summary
  - Initial plan


## [2.28.2] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #689 from spospordo/copilot/ensure-medication-access-links-survive-redeploys
  - Keep medication access links valid across redeploys
  - Persist medication access token secret
  - Initial plan


## [2.28.1] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #687 from spospordo/copilot/allow-admins-choose-longer-expiration
  - Verify medication access-link expiration flow
  - Add medication access-link expiration options
  - Initial plan


## [2.28.0] - 2026-09-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #685 from spospordo/copilot/add-medication-feedback-states
  - feat: refine medication dashboard feedback
  - Initial plan


## [2.27.0] - 2026-09-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #684 from spospordo/copilot/expose-medication-secure-link-workflows
  - fix: improve medication link copy fallback
  - feat: expose medication secure links in UI
  - Initial plan


## [2.26.0] - 2026-09-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #682 from spospordo/copilot/enhance-medication-page-authentication
  - test: cache medication server log text
  - test: tighten medication log wait deadline
  - test: bound medication log wait loop
  - test: harden medication log capture checks
  - refactor: use structured log for access link issuance
  - test: scope medication log assertions per request
  - chore: drop unrelated lockfile version sync
  - feat: log medication auth security events
  - Initial plan


## [2.25.8] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #681 from spospordo/copilot/add-tests-documentation-secure-link-auth
  - Document secure medication access links and auth flow
  - Document secure medication access links and auth flow
  - Initial plan


## [2.25.7] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #680 from spospordo/copilot/add-security-controls-magic-link-authentication
  - Add medication auth security controls
  - Initial plan


## [2.25.6] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #679 from spospordo/copilot/update-medication-login-ux
  - Validate pasted medication access links
  - Standardize medication access-link recovery
  - Improve medication secure-link login UX
  - Initial plan


## [2.25.5] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #678 from spospordo/copilot/enforce-authentication-medication-routes
  - Improve integration test server shutdown handling per review feedback
  - Add integration tests for medication route authentication
  - Initial plan


## [2.25.4] - 2026-09-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #677 from spospordo/copilot/build-secure-medication-access-link
  - Implement secure medication access token service and tests
  - Initial plan


## [2.25.3] - 2026-08-21

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #665 from spospordo/copilot/improve-medication-scheduling-inputs
  - Add structured scheduleFrequency/pillsPerDose fields, improve medication guidance and UI
  - Initial plan


## [2.25.2] - 2026-08-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #662 from spospordo/copilot/improve-medication-portal-ux
  - Improve medication portal UX: collapsed More options, as-needed meds, daily guidance, name click, all-meds view, iOS autofill
  - Initial plan


## [2.25.1] - 2026-08-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #660 from spospordo/copilot/refine-medications-user-ui
  - Address code review: fix button labels for non-today dates, cap day nav at -90, fix modal Escape handler
  - Refine medications UI: day nav, simplified cards, softer buttons, More options section, record prev day calendar, med details modal, history calendar
  - Initial plan


## [2.25.0] - 2026-08-20

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #658 from spospordo/copilot/add-medication-user-portal
  - fix: harden medication portal sessions
  - fix: secure medication portal actions
  - fix: polish medication portal details modal
  - feat: add medications user portal
  - Initial plan


## [2.24.0] - 2026-08-20

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #656 from spospordo/copilot/add-medication-tracker-functionality
  - fix: address code review feedback on medication tracker
  - feat: add medication tracker sub-tab under House
  - Initial plan


## [2.23.8] - 2026-07-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #648 from spospordo/copilot/add-transparent-calculation-breakdowns
  - Polish retirement transparency validation
  - Add retirement calculation transparency
  - Initial plan


## [2.23.7] - 2026-07-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #647 from spospordo/copilot/add-multiple-bill-upload
  - Add batch house bill upload flow
  - Initial plan


## [2.23.6] - 2026-07-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #646 from spospordo/copilot/fix-bills-trends-display-issues
  - test: use no-op console mock in vm sandbox for chart helper tests
  - fix: correct UTC date parsing and chart date field priority for bills trends/comparison
  - wip: start bills display/aggregation fixes
  - Initial plan


## [2.23.5] - 2026-06-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #644 from spospordo/copilot/add-pdf-parse-for-text-extraction
  - Apply remaining changes
  - Initial plan


## [2.23.4] - 2026-06-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #643 from spospordo/copilot/fix-pdf-extraction-ocr-fallback
  - Address review feedback: improve OCR progress throttling and clarify test comment
  - Fix PDF extraction: remove binary stream garbage, add quality check and OCR fallback"
  - Initial plan


## [2.23.3] - 2026-06-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #641 from spospordo/copilot/fix-odometer-insurance-mileage-summary
  - Add edge-case coverage for mileage compliance messaging
  - Clarify Cars mileage compliance messaging
  - Initial plan


## [2.23.2] - 2026-06-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #640 from spospordo/copilot/fix-date-handling-bug
  - Fix minor review feedback: remove redundant setHours, fix test comment
  - Improve parseDateStringLocal: add overflow check; test now extracts function from server.js
  - Refactor: use parseDateStringLocal() helper for all party date parsing
  - Fix same-day party date classification as passed due to UTC timezone shift
  - Initial plan


## [2.23.1] - 2026-06-28

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #639 from spospordo/copilot/fix-party-scheduling-issue
  - test: refine scheduling selection regression script
  - test: clarify scheduling fixture constant naming
  - test: clarify non-existent party id in scheduling regression test
  - fix: preserve selected party during scheduling edits
  - Initial plan


## [2.23.0] - 2026-06-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #638 from spospordo/copilot/add-bills-sub-tab-to-house-tab
  - refactor: use UUIDs for stored house bills
  - fix: guard house bill writes to same origin
  - feat: add house utility bills tab
  - Initial plan


## [2.22.1] - 2026-05-31

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #636 from spospordo/copilot/add-qr-code-sub-widget
  - fix qr code smart widget discovery
  - fix smart widget qr sub-widget migration
  - Changes before error encountered
  - Initial plan


## [2.22.0] - 2026-05-29

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #635 from spospordo/copilot/finance-imports-display-manage-rules
  - fix: place type edit helper before exports
  - chore: address validation feedback for import rules
  - fix: tighten import rule payload and override validation
  - feat: add finance import rules management panel
  - Initial plan


## [2.21.6] - 2026-05-29

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #633 from spospordo/copilot/highlight-finance-import-results
  - Address code review: use BALANCE_COMPARISON_TOLERANCE constant and fix accountsUpdated counter to exclude unchanged accounts
  - Highlight newly created and unchanged accounts after finance import
  - Initial plan


## [2.21.5] - 2026-05-29

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #631 from spospordo/copilot/finance-imports-avoid-recreating-deleted-accounts
  - chore: clean up test script per code review feedback
  - Finance imports: block recreation of previously deleted accounts unless approved
  - Initial plan


## [2.21.4] - 2026-05-29

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #628 from spospordo/copilot/require-confirmation-for-account-matches
  - Tighten screenshot confirmation validation logic
  - Add confirmation flow for ambiguous finance screenshot matches
  - Initial plan


## [2.21.3] - 2026-05-29

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #626 from spospordo/copilot/add-account-performance-section
  - fix(finance): correct previous-balance lookup within selected range
  - feat(finance): add account performance metrics table and API
  - Initial plan


## [2.21.2] - 2026-05-26

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #624 from spospordo/copilot/extend-cars-insurance-tracking
  - Refine insurance validation and term-month handling
  - Add car insurance tracking and mileage compliance
  - Initial plan


## [2.21.1] - 2026-05-26

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #623 from spospordo/copilot/extend-cars-feature-odometer-readings
  - Harden odometer reading update fields
  - Add car odometer readings and mileage analysis
  - Initial plan


## [2.21.0] - 2026-05-26

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #622 from spospordo/copilot/add-cars-sub-tab
  - fix: validate cars payloads and statuses
  - fix: use uuid ids for cars data
  - fix: harden cars id generation
  - feat: add house cars admin management
  - Initial plan


## [2.20.1] - 2026-05-13

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #621 from spospordo/copilot/add-merged-accounts-ui
  - Optimize merged accounts endpoint: build history map in O(n) instead of O(n*m)
  - Add Merged Accounts UI panel and GET /admin/api/finance/accounts/merged endpoint
  - Initial plan


## [2.20.0] - 2026-05-13

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #619 from spospordo/copilot/fix-chart-rendering-issues
  - feat: add unmerge modal with merge info, balance preview, and Clear Link Only button
  - Initial plan


## [2.19.0] - 2026-05-12

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #618 from spospordo/copilot/add-balance-history-editor
  - feat: add balance history editor inside Edit Account modal
  - Initial plan


## [2.18.7] - 2026-05-12

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #617 from spospordo/copilot/replace-edit-account-scroll-to-modal
  - Replace finance account edit scroll flow with modal
  - Initial plan


## [2.18.6] - 2026-05-12

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #616 from spospordo/copilot/fix-finance-history-display-names
  - Fix Finance History tab to use account display names via resolveDisplayName helper
  - Initial plan


## [2.18.5] - 2026-05-12

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #614 from spospordo/copilot/add-category-pie-charts-function
  - Add renderCategoryPieCharts function and reorder Finance History tab sections
  - Initial plan


## [2.18.4] - 2026-05-12

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #613 from spospordo/copilot/add-analysis-section-finance-history
  - feat(finance-history): add account and category analysis section
  - Initial plan


## [2.18.3] - 2026-05-11

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #612 from spospordo/copilot/fix-finance-history-charts
  - Fix finance history charts without time adapter
  - Initial plan


## [2.18.2] - 2026-05-11

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #611 from spospordo/copilot/add-logging-to-finance-charts
  - Refine finance history diagnostic logging helpers
  - Add detailed finance history chart and aggregation diagnostics
  - Initial plan


## [2.18.1] - 2026-05-11

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #610 from spospordo/copilot/set-dark-mode-default
  - Always default to dark mode; light only via auto-theme daytime calculation
  - Initial plan


## [2.18.0] - 2026-05-11

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #609 from spospordo/copilot/fix-weather-bug-forecast-lookup
  - feat: drive-time weather range, fallback labelling, and event end-time support
  - Initial plan


## [2.17.10] - 2026-05-08

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #608 from spospordo/copilot/fix-todays-high-temperature
  - style: simplify tempChange daily-high fallback assignment
  - fix: cache today's daily high for tempChange smart sub-widget
  - Initial plan


## [2.17.9] - 2026-04-23

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #607 from spospordo/copilot/fix-widget-preview-display-mismatch
  - Fix vacation widget: both house-sitting and dog-watching now show during event mode
  - Initial plan


## [2.17.8] - 2026-04-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #605 from spospordo/copilot/enhance-vacation-tab-add-preview
  - Add real-time vacation widget preview pane to vacation date modal
  - Initial plan


## [2.17.7] - 2026-04-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #603 from spospordo/copilot/enhance-vacation-widget-content
  - Fix: apply pre-wrap consistently to both Location Details and Pet Care info blocks
  - Implement adaptive vacation widget event-mode with house-sitting and dog-watching logic
  - Initial plan


## [2.17.6] - 2026-04-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #601 from spospordo/copilot/add-admin-configure-news-order
  - Add admin-configurable news feed display order for News widget
  - Initial plan


## [2.17.5] - 2026-04-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #600 from spospordo/copilot/improve-multi-destination-layout
  - fix: improve multi-destination layout and weather forecast clarity in vacation sub-widget
  - Initial plan


## [2.17.4] - 2026-04-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #599 from spospordo/copilot/enhance-calendar-widget-events
  - Enhance calendar: teal accent for event days, handle today+has-event combined state
  - Initial plan


## [2.17.3] - 2026-04-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #598 from spospordo/copilot/add-pause-timeout-setting
  - Add pause timeout setting to media play smart sub widget
  - Initial plan


## [2.17.2] - 2026-04-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #596 from spospordo/copilot/fix-vertical-scrolling-issue
  - Fix mobile vertical scrolling: only call preventDefault during active drag/resize
  - Initial plan


## [2.17.1] - 2026-04-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #594 from spospordo/copilot/add-spacex-launch-widget
  - Add SpaceX Launch sub-widget (LL2 API, SunCalc, admin UI, frontend rendering)
  - Initial plan


## [2.17.0] - 2026-04-19

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #593 from spospordo/copilot/improve-vacation-widget-forecast
  - feat: display all available vacation forecast days, support multi-destination
  - Initial plan


## [2.16.0] - 2026-04-14

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #591 from spospordo/copilot/enhance-vacation-widget-flight-statuses
  - fix: address code review feedback on flight status normalization
  - feat: add flight status badges to vacation sub-widget
  - Initial plan


## [2.15.2] - 2026-04-06

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #589 from spospordo/copilot/fix-media-player-widget-visibility
  - fix: HA media smart widget visibility + admin recognition status validation
  - Initial plan


## [2.15.1] - 2026-04-06

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #587 from spospordo/copilot/optimize-regional-news-search-logic
  - Fix British spelling: optimised → optimized in JSDoc comment
  - Address final review: remove duplicate keyword, add i flag to regex patterns, clarify backward compat in JSDoc
  - Address code review: pre-compile landmark regexes, fix US spelling in comment
  - Optimize regional news search: smart address classification, query expansion, admin guidance panel
  - Initial plan


## [2.15.0] - 2026-04-06

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #585 from spospordo/copilot/enhance-drive-times-weather-forecast
  - feat: show time-specific forecast in drive-time weather widget
  - Initial plan


## [2.14.2] - 2026-04-05

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #583 from spospordo/copilot/highlight-region-specific-stories
  - Highlight region-specific stories and region source in news widget
  - Initial plan


## [2.14.1] - 2026-04-05

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #581 from spospordo/copilot/enhance-drive-times-widget-weather
  - Extract magic numbers into named constants in fetchDestinationWeatherByCoords
  - Enhance drive-times sub-widget with destination weather (icon, temp, UV, rain)
  - Initial plan


## [2.14.0] - 2026-04-05

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #579 from spospordo/copilot/enhance-news-widget-region-headlines
  - refactor: extract getVacationDestinationNames helper, improve error handling in news widget
  - feat: enhance news widget with region-based headlines for vacations and calendar events
  - Initial plan


## [2.13.3] - 2026-04-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #578 from spospordo/copilot/fix-sub-widget-scaling-issues
  - Fix sub widget scaling in portrait mode and add Raspberry Pi resize support
  - Initial plan


## [2.13.2] - 2026-04-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #575 from spospordo/copilot/fix-unreliable-updates-entity-handling
  - Address code review: simplify connectionError messages, rename checkedAt to statusCheckedAt
  - Fix HA battery dashboard: add lastUpdated, connectionError, unavailable/unknown state handling, admin status endpoint and panel
  - Initial plan


## [2.13.1] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #573 from spospordo/copilot/enhance-vacation-management-features
  - Fix XSS security issue in destination test result and improve variable naming
  - Implement vacation enhancements: multiple destinations, house-sitting, dog-watching
  - Initial plan


## [2.13.0] - 2026-04-03

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #571 from spospordo/copilot/enhance-dashboard-entity-auto-update
  - fix: use DEFAULT_HA_REFRESH_INTERVAL_MS constant and fix variable name consistency in server.js
  - feat: HA battery auto-update names, device groups, and 60s refresh
  - Initial plan


## [2.12.0] - 2026-04-03

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #569 from spospordo/copilot/enhance-vacations-display-lists
  - feat: attach House lists to vacations and display in smart widget before vacation
  - Initial plan


## [2.11.2] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #567 from spospordo/copilot/refactor-homeassistant-connection-usage
  - Add clarifying comments for config variable scoping in media handler
  - Remove per-widget HomeAssistant connection fields; standardize on global Settings page config
  - Initial plan


## [2.11.1] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #565 from spospordo/copilot/develop-house-admin-list-management
  - Add House Admin Lists feature: categories, lists, and item management
  - Initial plan


## [2.11.0] - 2026-04-03

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #563 from spospordo/copilot/develop-smart-homeassistant-widget
  - feat: add HomeAssistant Battery & Charging smart widget sub-widget
  - Initial plan


## [2.10.2] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #561 from spospordo/copilot/move-tomtom-traffic-api-key
  - Fix migration cleanup: remove old tomtomApiKey from smartWidget on migration
  - Move TomTom API key to APIs and Connections section
  - Initial plan


## [2.10.1] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #559 from spospordo/copilot/fix-traffic-widget-date-display
  - fix: traffic widget date display and forecasted drive times
  - Initial plan


## [2.10.0] - 2026-04-03

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #557 from spospordo/copilot/accurately-track-flight-tracker-api-hits
  - feat: persist flight API usage counter and add live admin UI polling
  - Initial plan


## [2.9.6] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #555 from spospordo/copilot/enhance-vacation-timezone-selection
  - Fix XSS: escape dynamic timezone strings before inserting into innerHTML
  - Add auto-timezone selection from destination and flight info for vacation admin UI
  - Initial plan


## [2.9.5] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #553 from spospordo/copilot/fix-dashboard-clock-timezone
  - Fix dashboard clock not displaying vacation timezone after add/update
  - Initial plan


## [2.9.4] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #551 from spospordo/copilot/fix-air-quality-widget-display
  - fix: add airQuality to WIDGET_ICONS and WIDGET_NAMES for grid editor discovery
  - Initial plan


## [2.9.3] - 2026-04-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #550 from spospordo/copilot/create-drive-time-sub-widget
  - Address code review feedback: fix date display, extract magic constant, document event limits
  - Add drive-time sub-widget with TomTom API integration for Smart Widget
  - Initial plan


## [2.9.2] - 2026-03-31

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #549 from spospordo/copilot/add-motion-sensor-controls
  - Add display_auto command and motion sensor PIR controls to admin GUI
  - Initial plan


## [2.9.1] - 2026-03-31

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #548 from spospordo/copilot/fix-ssh-bridge-commands
  - Fix SSH bridge to use mirror_cmd.py daemon command names
  - Initial plan


## [2.9.0] - 2026-03-30

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #547 from spospordo/copilot/implement-ssh-bridge-for-remote-display
  - feat: implement SSH bridge for remote display management
  - chore: initial plan for SSH bridge implementation
  - Initial plan


## [2.8.2] - 2026-03-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #545 from spospordo/copilot/add-remote-display-management-panel
  - Add Remote Display Management collapsible panel to Smart Mirror admin tab
  - Initial plan


## [2.8.1] - 2026-03-30

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #543 from spospordo/copilot/integrate-secure-remote-management-daemon
  - Address code review: fix rate limiting, sudoers wildcard, chmod, code cleanup
  - Add secure remote management daemon integration
  - Initial plan


## [2.8.0] - 2026-03-30

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #541 from spospordo/copilot/add-timezone-to-dashboard-clock
  - fix: use correct removed-count formula; extract alertType variable for clarity
  - feat: add vacation destination clock widget timezone integration
  - Initial plan


## [2.7.11] - 2026-02-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #537 from spospordo/copilot/update-vacation-sub-widget-design
  - Update vacation sub-widget: horizontal layout and full parity with main widget
  - Initial plan


## [2.7.10] - 2026-02-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #535 from spospordo/copilot/fix-aviationstack-api-endpoint
  - Fix: Remove flight_date param (Free Plan restriction); add client-side date matching and string error code handling
  - Co-authored-by: spospordo <15280983+spospordo@users.noreply.github.com>
  - Fix: Use HTTP endpoint for AviationStack Free Plan API calls
  - Initial plan


## [2.7.9] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #533 from spospordo/copilot/fix-vacation-page-flight-tracking
  - fix: improve Free Plan handling for vacation flight tracking
  - Initial plan


## [2.7.8] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #531 from spospordo/copilot/fix-aviationstack-free-plan-support
  - Fix: Support AviationStack Free Plan for flight tracking
  - Initial plan


## [2.7.7] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #529 from spospordo/copilot/fix-vacation-page-api-validation
  - Fix vacation page flight validation: handle AviationStack error responses and add API status indicator
  - Initial plan


## [2.7.6] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #527 from spospordo/copilot/update-smart-mirror-api-section
  - Add collapsible API sections and fix Test button fallback to saved API keys
  - Initial plan


## [2.7.5] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #525 from spospordo/copilot/fix-smart-mirror-grid-display
  - Fix grid editor: widget names, sub-widget display, status badges, updatePaletteStatus bug
  - Initial plan


## [2.7.4] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #523 from spospordo/copilot/restructure-admin-dashboard-navigation
  - Restructure Smart Mirror admin navigation: nested collapsible sections for sub-widgets
  - Initial plan


## [2.7.3] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #521 from spospordo/copilot/enhance-weather-admin-panel
  - implement Extreme Weather admin panel: Rain Expected, High Heat, Temp Change sub-widgets
  - Initial plan


## [2.7.2] - 2026-02-19

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #519 from spospordo/copilot/fix-sub-widget-tabs-layout
  - fix: responsive sub-widget layout, no horizontal scroll, wrapping rain cards
  - Initial plan


## [2.7.1] - 2026-02-18

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #517 from spospordo/copilot/enhance-rain-sub-widget
  - Add implementation summary for enhanced rain widget
  - Final validation and quality checks complete
  - Add comprehensive documentation for enhanced rain widget
  - Add enhanced rain data and horizontal layout with animations
  - Initial plan


## [2.7.0] - 2026-02-18

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #515 from spospordo/copilot/implement-sftp-integration
  - docs: Add security analysis summary for SFTP integration
  - test: Verify SFTP module functionality with unit tests
  - docs: Add comprehensive SFTP integration guide and update README
  - feat: Add SFTP UI to admin dashboard with connection test and backup management
  - feat: Add SFTP module and API endpoints for backup management
  - Initial plan
  - Merge pull request #511 from spospordo/copilot/fix-weather-display-vacation-widget
  - Add comprehensive implementation summary
  - Add visual guide for vacation weather display implementation
  - ... and 76 more changes


## [2.6.30] - 2026-02-05

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #461 from spospordo/copilot/add-estimated-annual-increase
  - Address code review feedback - floating-point comparison and clarify year calculation
  - Fix logger call in annual expense increase function
  - Update forecast calculations to apply annual increases
  - Add annual expense increase feature - data model, UI, and cron job
  - Initial plan


## [2.6.29] - 2026-02-05

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #459 from spospordo/copilot/redesign-apartment-module-layout
  - Redesign apartment module to prioritize financial data display
  - Initial plan


## [2.6.28] - 2026-02-05

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #457 from spospordo/copilot/add-reconcile-forecast-cash-flow
  - Fix expense and mortgage calculation logic based on code review
  - Address code review feedback: Improve terminology clarity
  - Testing complete: All features working correctly
  - Implement reconcile date, 24-month forecast, and fix forecasted rent API
  - Initial plan


## [2.6.27] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #455 from spospordo/copilot/add-expenses-rent-tracking
  - Complete expense and rent tracking UI implementation with code review
  - Implement expense and income management UI for apartments
  - Initial plan


## [2.6.26] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #453 from spospordo/copilot/add-apartment-sub-tab-finance
  - Fix month calculation accuracy and remove duplicate utility functions
  - Add frontend UI and JavaScript for apartment tracking
  - Add backend support for apartment investment property tracking
  - Initial plan


## [2.6.25] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #451 from spospordo/copilot/extend-party-scheduling-feature
  - Fix ID generation to prevent collisions in rapid party creation
  - Complete multi-party scheduling implementation with full testing
  - Add multi-party frontend UI with party selector and management
  - Add multi-party backend API and migration logic
  - Initial plan


## [2.6.24] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #449 from spospordo/copilot/fix-api-key-validation
  - Add comprehensive implementation summary documentation
  - Fix code review issues: operator precedence and XSS vulnerability
  - Enhance flight validation error message with setup guidance
  - Add API key fingerprint logging and diagnostics endpoint
  - Initial plan


## [2.6.23] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #447 from spospordo/copilot/fix-flight-validation-api-key
  - Add comprehensive implementation summary document
  - Address code review feedback - simplify API key preservation logic
  - Add test script and update documentation for flight API key fix
  - Fix flight API key preservation and improve error messaging
  - Initial plan


## [2.6.22]

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Removed
- **NFS Network Drive Feature**: Removed NFS (Network File System) network drive functionality due to unreliable container mounting
  - Removed NFS module (`modules/nfs.js`)
  - Removed 15 NFS API endpoints
  - Removed NFS UI components from admin dashboard
  - Removed NFS backup/restore functions
  - Removed NFS-specific error handling
  - Removed NFS client package (`nfs-common`) from Docker image
  - Removed documentation files (`NFS_NETWORK_DRIVE.md`, `NFS_TESTING_GUIDE.md`)
  - **Migration Note**: Users currently using NFS for backups should export their configuration via the admin dashboard's Backup/Restore feature and store backups using alternative methods (local storage, cloud storage services, or manual file transfer)

### Added
- **Finance Module - Account Merging (v2.3.0)**: Merge duplicate or split accounts into a single account
  - Multi-select interface with checkboxes to select accounts for merging
  - Automatically identifies the most recently updated account as the surviving account
  - Transfers all history entries from merged accounts to the surviving account
  - Stores previous account names in `previousNames` array to prevent future re-creation
  - Enhanced fuzzy matching checks both current name and previous names during screenshot uploads
  - Audit trail with `accounts_merged` history entry documenting the merge operation
  - Confirmation dialog showing preview of merge before execution
  - Visual indicator showing "Merged from" badge on accounts that have absorbed others
  - New API endpoint: `POST /admin/api/finance/accounts/merge`
  - Comprehensive documentation in FINANCE_MODULE.md

### Fixed
- **Smart Mirror Dashboard 404 Error**: Fixed issue where `/smart-mirror` route would return 404 Not Found after enabling the dashboard in admin settings
  - Added enabled state check to `/smart-mirror` route
  - Returns helpful 404 page with link to admin settings when Smart Mirror is disabled
  - Serves dashboard HTML when Smart Mirror is enabled in configuration
  - Added proper logging for access attempts (enabled/disabled states)
  - Resolves production deployment issue where dashboard was inaccessible

### Added
- **Magic Mirror - Forecast Widget**: New separate widget for multi-day weather forecasts
  - Displays weather projections for tomorrow and up to 10 days ahead
  - Shows daily temperature ranges (min/max)
  - Configurable forecast duration (1, 3, 5, or 10 days)
  - Weather condition icons for each forecast day
  - Humidity and wind speed information per day
  - New API endpoint: `GET /api/magicmirror/forecast`
- **Magic Mirror - Weather API Testing**: New endpoint `/api/magicmirror/weather/test` for testing OpenWeather API connectivity
  - Tests API key validity with detailed error messages
  - Validates location configuration and provides suggestions for corrections
  - Diagnoses network connectivity issues
  - Provides helpful troubleshooting guidance for common problems
  - Returns actual weather data on successful connection
- **Magic Mirror - Webcal Protocol Support**: Calendar widget now supports `webcal://` and `webcals://` URLs
  - Automatically converts webcal URLs to https for compatibility
  - Fixes "Unsupported protocol webcal:" error
  - Works seamlessly with iCloud and other calendar services using webcal links

### Changed
- **Weather Widget Title**: Changed from "Weather" to "Current Weather" to distinguish from forecast
- Enhanced weather API response to include `condition` field (main weather category)
- Enhanced weather API response to include `unit` field (temperature unit)
- Improved weather widget display with larger weather icons
- Enhanced calendar endpoint to automatically convert webcal:// and webcals:// protocols to https://
- Improved weather API error handling with specific error codes and detailed troubleshooting messages
- Updated Magic Mirror documentation with forecast widget and enhanced weather features

### Fixed
- **Weather Widget Data Rendering**: Fixed 'undefined' values in weather display
  - Corrected API response field mapping (`condition` instead of just `description`)
  - Added missing `unit` field for temperature display
  - Fixed placeholder data to include all required fields
  - All weather data now displays correctly
- Calendar widget now accepts shared calendars with webcal:// protocol links
- Weather API key persistence confirmed working across container restarts (already implemented in v2.2.4)

### Technical
- Modified `/api/magicmirror/weather` endpoint to include `condition` and `unit` fields
- Added new endpoint: `GET /api/magicmirror/forecast` for multi-day weather forecasts
- Modified `/api/magicmirror/calendar` endpoint to handle webcal protocol conversion
- Added weather icon mapping in both HTML and module files
- Enhanced widget templates to support forecast widget
- Added forecast configuration to DEFAULT_CONFIG in magicmirror.js
- Added comprehensive test suite: `scripts/test-webcal-weather.js`
- Weather and forecast tests passing (7/7)

## [2.6.22] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #445 from spospordo/copilot/fix-flight-validation-deletion-actions
  - Add comprehensive test suite for flight validation, deletion, and tracking fixes
  - Update documentation for admin action bypass and enhanced tracked flights display
  - Fix flight validation, deletion, and tracked flights display
  - Initial plan


## [2.6.21] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #443 from spospordo/copilot/integrate-aviationstack-api
  - Fix security and code quality issues from review
  - Add comprehensive documentation for AviationStack integration
  - Add Flight API admin UI with connection testing and usage tracking
  - Add AviationStack API integration modules and backend endpoints
  - Initial plan


## [2.6.20] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #441 from spospordo/copilot/enhance-vacation-widget-flight-tracking
  - Refactor: Extract flight ID generation into helper function for DRY
  - Final code review fixes: improve ID generation and date window calculation
  - Fix code review issues: date comparison and ID generation
  - Complete flight tracking feature with UI, validation, and smart mirror integration
  - Add flight tracking backend and UI - initial implementation
  - Initial plan


## [2.6.19] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #440 from spospordo/copilot/fix-weather-info-error
  - Complete party weather detection fix with full documentation
  - Add integration tests and verification documentation
  - Fix regex pattern in test script (code review feedback)
  - Add comprehensive test for weather detection fix
  - Fix weather detection logic for party features
  - Initial plan


## [2.6.18] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #437 from spospordo/copilot/add-air-quality-widget
  - Add implementation summary document
  - Add Air Quality Widget documentation and demo pages
  - Add Air Quality Widget - backend API, frontend display, and admin configuration
  - Initial plan


## [2.6.17] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #435 from spospordo/copilot/update-vacation-widget-support
  - Clean up test data - restore config to original state
  - Add comprehensive implementation documentation for multiple vacations support
  - Update documentation for multiple vacation support
  - Implement multiple vacation support for Smart Widget vacation sub-widget
  - Initial plan


## [2.6.16] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #433 from spospordo/copilot/fix-calendar-widget-holiday-bug
  - Add visual demonstration of calendar fix
  - Address code review feedback: rename function and improve warning message
  - Add test for calendar object property handling
  - Fix calendar widget: handle object-type event properties
  - Initial plan


## [2.6.15] - 2026-02-04

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #431 from spospordo/copilot/fix-collapse-expand-controls
  - Further improve generateSectionKey to ensure uniqueness and prevent duplicate listeners
  - Address code review feedback: extract generateSectionKey helper and use position-based fallback
  - Testing complete: All collapse/expand controls working with state persistence
  - Fix toggleCollapsible to handle both element and ID, add localStorage persistence
  - Initial plan


## [2.6.14] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #429 from spospordo/copilot/add-weather-info-to-party-page
  - Add implementation summary for party weather integration
  - Add documentation for party weather integration
  - Add test script for party weather integration
  - Add weather forecast integration for party scheduling and widget
  - Initial plan


## [2.6.13] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #427 from spospordo/copilot/ui-adjust-timezone-display
  - Complete: Additional timezones display smaller and more secondary
  - Make additional timezones smaller and more secondary in clock widget
  - Initial plan


## [2.6.12] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #425 from spospordo/copilot/fix-party-widget-display
  - Add comprehensive documentation for party widget fix
  - Fix party sub-widget data source bug - access global config instead of smart mirror config
  - Initial analysis of party sub-widget display issue
  - Initial plan


## [2.6.11] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #423 from spospordo/copilot/enhance-party-sub-widget
  - Address code review feedback: add radix to parseInt and extract magic number constant
  - Fix date condition logic for party widget visibility window
  - Update test script with phase-based validation checks
  - Add context-aware party widget with phase-based content display
  - Initial plan


## [2.6.10] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #421 from spospordo/copilot/fix-party-sub-widget-display-again
  - docs: Add comprehensive documentation for wrapper container fix
  - Add test to validate wrapper container fix
  - Fix: Properly wrap sub-widgets in styled container
  - Initial plan


## [2.6.9] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #419 from spospordo/copilot/add-party-scheduling-validation
  - Improve code quality: use browser locale and template literals
  - Add party scheduling validation and widget preview features
  - Initial plan


## [2.6.8] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #417 from spospordo/copilot/fix-party-sub-widget-display
  - Add comprehensive resolution documentation for party widget display fix
  - Address code review: Improve variable naming and error messages
  - Add comprehensive test script for party widget bug fixes
  - Fix party sub-widget display: Add robust data validation and date normalization
  - Initial plan


## [2.6.7] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #415 from spospordo/copilot/update-interactive-grid-editor
  - Fix version number consistency in documentation
  - Update Smart Widget documentation with grid editor usage
  - Add Smart Widget to WIDGET_ICONS for grid editor visibility
  - Initial plan


## [2.6.6] - 2026-02-03

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #413 from spospordo/copilot/fix-smart-widget-party-info
  - Add comprehensive party widget documentation and admin setup guide
  - Add party sub-widget to default smart widget configuration
  - Initial plan


## [2.6.5] - 2026-02-02

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #411 from spospordo/copilot/add-party-sub-widget
  - Add party widget demo HTML for visual reference
  - Add comprehensive documentation for party sub-widget
  - Fix code review issues: date parsing and formatting
  - Add test script for party sub-widget
  - Add party sub-widget configuration to admin dashboard
  - Add party sub-widget to smart mirror
  - Initial plan


## [2.6.4] - 2026-02-02

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #409 from spospordo/copilot/add-scheduling-sub-tab-party
  - Use property shorthand for cleaner code
  - Fix code review issues: remove redundant fallback and improve ID generation
  - Complete Party scheduling sub-tab implementation with full testing
  - Add Party scheduling sub-tab with all features
  - Initial plan


## [2.6.3] - 2026-02-02

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #407 from spospordo/copilot/add-apis-and-connections-section
  - Fix JavaScript errors by updating to use centralized API key fields
  - Changes before error encountered
  - Initial plan


## [2.6.2] - 2026-02-02

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #403 from spospordo/copilot/fix-clock-widget-timezones
  - Remove runtime config file and reset unrelated package-lock changes
  - Fix clock widget: include additionalTimezones in public config and pass config to updateClockWidget
  - Initial plan


## [2.6.1] - 2026-02-02

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #405 from spospordo/copilot/fix-admin-portal-hanging
  - Fix: Rename duplicate const entityIds variables to resolve admin portal hang
  - Initial plan


## [2.6.0] - 2026-02-02

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #401 from spospordo/copilot/add-smart-widget-display
  - docs: Add detailed implementation summary for Smart Widget
  - docs: Add Smart Widget documentation and update README
  - feat: Add Smart Widget admin interface configuration
  - feat: Add Smart Widget backend and frontend rendering
  - Initial plan


## [2.5.0] - 2026-02-01

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #399 from spospordo/copilot/fix-widget-appearance-editor
  - fix: Update test to only check for correct vacation emoji
  - feat: Add vacation widget to grid editor WIDGET_ICONS
  - Initial plan


## [2.4.4] - 2026-02-01

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #397 from spospordo/copilot/update-clock-widget-timezones
  - Remove test clock widget file
  - Remove test files from public directory
  - Complete multi-timezone clock widget implementation with UI testing
  - Add multi-timezone support to clock widget
  - Initial plan


## [2.4.3] - 2026-01-27

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #393 from spospordo/copilot/add-upcoming-vacations-widget-again
  - Fix vacation widget grid constraints to match 4×6 portrait grid
  - Update test to verify vacation widget admin integration
  - Add vacation widget configuration to admin dashboard
  - Initial plan


## [2.4.2] - 2026-01-27

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #391 from spospordo/copilot/add-upcoming-vacation-widget
  - Improve error handling logic in weather fallback
  - Fix potential runtime errors in weather data handling
  - Fix documentation to match implementation (5-day forecast)
  - Fix weather forecast fallback logic and improve code readability
  - Add vacation widget test script and comprehensive documentation
  - Add vacation widget frontend implementation and admin UI validation
  - Add backend API endpoints and vacation widget configuration
  - Initial plan


## [2.4.1] - 2026-01-23

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #387 from spospordo/revert-386-copilot/support-nfs-storage-locations
  - Revert "feat: Add NFS storage support for network-attached storage devices"


## [2.4.0] - 2026-01-23

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #386 from spospordo/copilot/support-nfs-storage-locations
  - refactor: Address final code review feedback - cache initialization and constants
  - docs: Add comprehensive implementation summary
  - fix: Address code review feedback - race conditions, caching, and performance
  - test: Add comprehensive tests for NFS storage functionality
  - feat: Add NFS storage support with health monitoring and API endpoints
  - Initial plan


## [2.3.4] - 2026-01-23

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #384 from spospordo/copilot/remove-nfs-feature-code
  - Final cleanup: update .gitignore for NFS directories
  - Remove remaining NFS documentation from README
  - Remove NFS UI, documentation, and Docker dependencies
  - Remove NFS module, API endpoints, and core functionality
  - Initial plan


## [2.3.3] - 2026-01-23

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #382 from spospordo/copilot/refine-nfs-feature-support
  - Fix regex patterns for precise SMB/NFS version detection and option matching
  - Refine validation: fix vers regex, make uid/gid warnings, clarify Synology guidance
  - Fix validation logic to avoid false positives and correctly handle NFS options
  - Add NFS mount option validation and Synology-specific guidance
  - Initial plan


## [2.3.2] - 2026-01-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #378 from spospordo/copilot/display-nfs-error-messages
  - Fix XSS vulnerability in NFS error display
  - Add detailed NFS error display in admin UI
  - Initial plan


## [2.3.1] - 2026-01-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #376 from spospordo/copilot/improve-error-handling
  - Add feature summary documentation
  - Address code review feedback: move imports and improve documentation
  - Enhance finance.js error handling and add comprehensive ERROR_HANDLING.md documentation
  - Enhance server.js error handling with logger integration
  - Add error-helper module and enhance NFS/GitHub error handling
  - Initial plan


## [2.3.0] - 2026-01-22

### Minor Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #374 from spospordo/copilot/add-nfs-network-drive-connection
  - docs: add comprehensive NFS testing guide
  - docs: add NFS documentation and update README
  - feat: add NFS UI to admin dashboard
  - feat: add NFS module and server-side API endpoints
  - Initial plan


## [2.2.16] - 2026-01-22

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #372 from spospordo/copilot/improve-device-name-display
  - Final code quality improvements: eliminate duplication and improve robustness
  - Address code review feedback: improve custom icon handling and error handling
  - Complete implementation and testing of media center improvements
  - Add color and icon customization support to media center devices
  - Initial plan


## [2.2.15] - 2026-01-21

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #370 from spospordo/copilot/allow-rearranging-devices
  - Optimize cursor updates and add debounced save for device dragging
  - Implement individual device dragging on Media Center connection diagram
  - Initial plan


## [2.2.14] - 2026-01-21

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #368 from spospordo/copilot/fix-device-list-display
  - Change amplifier icon to control knobs (🎛️) for better distinction
  - Fix Media Center device list display and add amplifier type
  - Initial plan for Media Center fix and amplifier type addition
  - Initial plan


## [2.2.13] - 2026-01-21

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #366 from spospordo/copilot/add-media-center-sub-tab
  - Complete Media Center sub-tab implementation - all features working
  - Add Media Center frontend - UI, modals, and JavaScript functions
  - Add Media Center backend support - module and API endpoints
  - Initial plan


## [2.2.12] - 2026-01-21

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #364 from spospordo/copilot/create-house-page-for-info
  - Complete House Page implementation with testing
  - Add House module with Vacation and Documentation tabs
  - Initial plan


## [2.2.11] - 2026-01-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #362 from spospordo/copilot/move-account-sections-to-sub-tab
  - Fix version number in documentation (v2.2.10)
  - Update FINANCE_MODULE.md documentation for Account sub-tab
  - Add Account sub-tab to Finance module and reorganize sections
  - Initial plan


## [2.2.10] - 2026-01-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #360 from spospordo/copilot/allow-admin-unmerge-accounts
  - Address code review feedback: use crypto.randomUUID and consistent date format
  - Update documentation for account unmerge feature
  - Add account unmerge feature implementation
  - Initial plan


## [2.2.9] - 2026-01-20

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #358 from spospordo/copilot/add-merge-split-accounts-feature
  - Address code review feedback
  - Add test script for account merge functionality
  - Implement account merge feature for Finance module
  - Initial plan


## [2.2.8] - 2026-01-07

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #354 from spospordo/copilot/implement-server-side-caching
  - Address code review feedback - improve maintainability
  - Add comprehensive documentation for calendar caching feature
  - Add test script for calendar caching functionality
  - Add admin UI for calendar cache configuration and status
  - Implement server-side calendar caching with ETag support
  - Initial plan


## [2.2.7] - 2026-01-07

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #350 from spospordo/copilot/reduce-failed-login-logs
  - Address final nitpicks - extract all magic values to constants
  - Extract constants and use package.json version for maintainability
  - Address code review feedback - improve code quality and test coverage
  - Fix version mismatch in documentation (2.2.6 not 2.2.7)
  - Add comprehensive documentation for HA login logs fix
  - Add User-Agent headers, request caching, and rate limiting to fix HA login logs
  - Initial plan


## [2.2.6] - 2026-01-06

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #344 from spospordo/copilot/add-webhooks-display-dashboard
  - Complete webhook dashboard display and navigation fixes
  - Fix webhook back to dashboard link and add webhook list display on dashboard
  - Initial plan


## [2.2.5] - 2026-01-06

### Patch Update
- Automated version bump based on recent changes
- Changes included:
  - Merge pull request #342 from spospordo/copilot/fix-typeerror-bump-version


## [2.2.4] - 2025-10-13

### Added
- **Complete Magic Mirror Implementation**: Fully functional magic mirror dashboard with real data integration
  - Weather widget now fetches live weather data from OpenWeather API
  - Calendar widget parses and displays iCal/ICS feeds with upcoming events
  - News widget fetches and displays RSS feed items
  - Backend API endpoints for weather, calendar, and news data
  - Graceful fallbacks when API keys or feeds are not configured
  - Real-time updates for all widgets (weather: 10 min, calendar: 1 hour, news: 15 min)
  - Comprehensive error handling and user-friendly error messages
  
### Changed
- Magic Mirror weather widget now displays live weather data with temperature, conditions, humidity, and wind speed
- Magic Mirror calendar widget now shows actual upcoming events from iCal feeds
- Magic Mirror news widget now displays real RSS feed items with titles and timestamps
- Enhanced magic mirror HTML with improved weather display including weather icons
- Improved error handling for all magic mirror API endpoints

### Fixed
- Magic mirror placeholder implementations replaced with fully functional integrations
- Weather API now properly handles both configured and unconfigured API key states
- Calendar parsing now correctly filters and sorts upcoming events
- News feed parsing now properly extracts RSS items

### Technical
- Added `node-ical` dependency for iCal/ICS calendar parsing
- New API endpoints:
  - `GET /api/magicmirror/weather` - Fetch weather data
  - `GET /api/magicmirror/calendar` - Fetch calendar events
  - `GET /api/magicmirror/news` - Fetch news feed items
- Added comprehensive test suite: `scripts/test-magic-mirror.js`
- All tests passing (14/14)

## [2.2.3] - 2025-10-13

### Added
- **Magic Mirror Dashboard**: New tab in Server section for configurable information dashboard
  - Admin interface to enable/disable Magic Mirror dashboard
  - Widget configuration (Clock, Weather, Calendar, News)
  - Weather settings with location and optional API key support
  - Calendar integration via iCal/ICS URL
  - News feed integration via RSS URL
  - Public dashboard page accessible at `/magic-mirror`
  - Secure encrypted storage for configuration (AES-256-GCM)
  - New backend module `modules/magicmirror.js` for configuration management
  - API endpoints:
    - `GET /admin/api/magicmirror/config` - Get configuration (admin only)
    - `POST /admin/api/magicmirror/config` - Update configuration (admin only)
    - `GET /api/magicmirror/data` - Get dashboard data (public, enabled check)

### Changed
- Added Magic Mirror sub-tab to Server section in admin dashboard
- Enhanced server configuration capabilities with dashboard display functionality

## [2.2.2] - 2025-10-13

### Added
- **Advanced Settings for Finance Module**: New Advanced Settings page accessible from "My Data" tab
  - Configure Monte Carlo simulation parameters (number of simulations, years in retirement)
  - Customize inflation rate and savings rate assumptions
  - Adjust expected returns and volatility for each risk profile (conservative, moderate, aggressive)
  - Set retirement phase adjustments for return and volatility
  - All settings influence both retirement assessment and allocation recommendations
  - Reset to defaults option available
- "Advanced settings" link at the bottom of the Finance "My Data" tab
- New API endpoints:
  - `GET /admin/api/finance/advanced-settings` - Get advanced settings
  - `POST /admin/api/finance/advanced-settings` - Update advanced settings

### Changed
- Retirement evaluation now uses configurable advanced settings instead of hardcoded values
- Demo retirement evaluation also respects user's advanced settings
- Finance module default data structure now includes advancedSettings object

## [2.2.1] - 2025-10-13

### Fixed
- **CRITICAL: Persistence Bug Fixed**: Config files no longer copied into Docker image, ensuring settings persist across container rebuilds
- Added all persistent config files to .dockerignore to prevent them from being baked into the image
- Finance module profile data now properly persists (was already working, now documented)
- Vidiots scraper enable/disable state now properly persists across redeploys
- GitHub upload enable/disable state now properly persists across redeploys

### Changed
- Updated .dockerignore to exclude all persistent configuration files:
  - config/config.json (main configuration)
  - config/.client_auth (client passwords)
  - config/.finance_key and config/.finance_data (finance module)
  - config/.gitconfig (git identity)
  - config/ollama-config.json.enc and config/.ollama-key (Ollama AI)
  - config/config.json.backup and backups/ (backup files)

### Documentation
- Enhanced PERSISTENCE.md with complete list of all persistent data points:
  - Added Vidiots scraper configuration section
  - Added Finance module data section with encryption details
  - Added Ollama AI integration section
  - Added GitHub integration settings section
  - Added Espresso data section
- All data persistence mechanisms now documented with locations and auto-persist status

## [2.2.0] - 2025-10-10

### Added
- Finance tab now includes three sub-tabs: Demo, My Data, and Spending
- Demo sub-tab: Empty placeholder for future content
- My Data sub-tab: Contains all existing Finance module functionality (accounts, demographics, retirement planning, etc.)
- Spending sub-tab: Admin interface for Ollama LLM integration via Open WebUI
  - **Backend integration completed**: Real API communication with Ollama/Open WebUI instances
  - Connection configuration UI for Ollama LLM instances on TrueNAS or local network
  - Secure AES-256-GCM encrypted storage for API keys and configuration
  - Connection status display with real-time testing (connected/disconnected, error messages)
  - Live AI chat with prompt/response interface
  - Conversation history tracking (currently localStorage, server-side storage planned)
  - Performance metrics display (actual response time from Ollama)
  - Comprehensive error handling with user-friendly suggestions
  - Support for all Ollama models (llama2, mistral, codellama, etc.)
  - Admin-only access with session-based authentication
  - New API endpoints:
    - `GET /admin/api/ollama/config` - Get Ollama configuration
    - `POST /admin/api/ollama/config` - Save Ollama configuration
    - `POST /admin/api/ollama/test-connection` - Test connection to Open WebUI
    - `POST /admin/api/ollama/chat` - Send prompt and receive AI response
    - `GET /admin/api/ollama/models` - Get available models
- Sub-tab navigation follows same pattern as Party and Server tabs
- New documentation: `OLLAMA_INTEGRATION.md` with comprehensive setup and API guide

### Changed
- Reorganized Finance tab to use sub-tab architecture
- All existing Finance functionality moved to "My Data" sub-tab
- Spending tab now uses real backend API instead of UI mockup
- Configuration stored server-side with encryption instead of browser localStorage

## [1.1.5] - 2025-10-08

### Fixed
- **DEFINITIVE ARM64 FIX**: Resolved sharp module ARM64 runtime error by excluding package-lock.json from Docker builds
- Sharp now correctly installs platform-specific binaries on Raspberry Pi ARM64 deployments
- Fixed platform binary mismatch that occurred when package-lock.json contained x64-specific dependencies

### Added
- Timestamp logging in server startup (shows version, date/time when server starts)
- Timestamp logging in container startup (shows date/time when container initializes)
- Added package-lock.json to .dockerignore to prevent cross-platform binary conflicts

### Changed
- Dockerfile now uses `npm install` instead of `npm ci` to ensure correct platform detection
- Package-lock.json is excluded from Docker builds to avoid locked platform-specific packages
- Container startup and server startup now display timestamps for easier log tracking

### Technical Details
The root cause of the persistent ARM64 sharp error was package-lock.json containing locked platform-specific binaries (often from x64 development environments). When copied into the Docker build context and used with `npm ci`, it forced installation of wrong-platform binaries even when building on ARM64.

**The Fix:**
1. Added `package-lock.json` to `.dockerignore` - prevents platform-locked dependencies from entering Docker build
2. Docker build now uses `npm install` (not `npm ci`) - ensures platform detection works correctly
3. Sharp is rebuilt after installation - guarantees ARM64 binaries are compiled correctly

This ensures that when Portainer builds the image on Raspberry Pi, npm detects ARM64 and installs the correct linux-arm64 sharp binaries, eliminating the runtime error.

## [1.1.3] - 2025-01-08

### Fixed
- **CRITICAL FIX**: Resolved persistent sharp module ARM64 runtime error on Raspberry Pi deployments
- Added libvips-dev build dependency installation in Dockerfile for ARM64 compatibility
- Sharp now correctly builds and loads on ARM64 architecture (Raspberry Pi, etc.)

### Added
- docker-compose.portainer.yml - Dedicated compose file optimized for Portainer Git repository deployments
- Installation of libvips-dev native library in Dockerfile for sharp module support on ARM64

### Changed
- Updated Dockerfile to install libvips-dev before npm install for proper ARM64 sharp compilation
- Improved Portainer deployment documentation with correct Git repository deployment method

### Technical Details
The root cause of the persistent "Could not load the sharp module using the linux-arm64 runtime" error was the absence of libvips native libraries. The sharp npm module requires platform-specific native bindings, and on ARM64 (Raspberry Pi), it needs libvips-dev to be installed during the Docker build process. Without these libraries, even `npm rebuild sharp --verbose` cannot compile/download the correct binaries.

**What changed:**
- Added `apt-get install libvips-dev` before npm dependencies installation
- This ensures the native libraries are available when sharp builds its ARM64 binaries
- The npm rebuild step can now properly compile sharp for linux-arm64 runtime

This fix enables successful Portainer deployment on Raspberry Pi by ensuring all required build dependencies are present during the Docker image build process.

## [1.1.2] - 2025-01-08

### Fixed
- Fixed sharp module ARM64 deployment issue when deploying from Portainer Git repository
- Added explicit `npm rebuild sharp --verbose` step to ensure platform-specific binaries are correctly installed
- Ensures sharp works correctly on Raspberry Pi ARM64 architecture

### Changed
- Updated Dockerfile to include explicit sharp rebuild step after npm install
- This forces sharp to compile/download the correct ARM64 binaries during Docker build on Raspberry Pi

### Technical Details
The issue persisted in v1.1.1 because npm install alone wasn't sufficient to get the correct ARM64 binaries for sharp in all deployment scenarios (especially Portainer Git builds). By adding an explicit `npm rebuild sharp --verbose` step after the dependency installation, we ensure that sharp is rebuilt for the exact platform where the Docker image is being built. This guarantees that the linux-arm64 runtime binaries are present when the container starts.

## [1.1.1] - 2025-01-07

### Fixed
- Fixed sharp module ARM64 compatibility when deploying via Portainer from Git repository
- Added `node_modules` to `.dockerignore` to prevent build context conflicts
- Improved npm install fallback logic: `npm ci || npm install` for better platform compatibility

### Changed
- Updated Dockerfile to use `npm ci || npm install --include=optional` for more robust dependency installation
- Enhanced PORTAINER.md with ARM64-specific troubleshooting guide
- Updated DEPLOYMENT.md and SHARP_ARM64_FIX.md with clearer ARM64 build instructions

### Documentation
- Added detailed troubleshooting section for "Could not load sharp module using linux-arm64 runtime" error
- Clarified that ARM64 users must build images on ARM64 devices or use ARM64-specific image tags
- Added note about Docker build cache clearing for Raspberry Pi deployments

## [1.1.0] - 2025-01-07

### Fixed
- Fixed sharp module ARM64 runtime loading issue on Raspberry Pi
- Removed `--omit=dev` flag from npm install in Dockerfile to ensure all optional dependencies are properly installed
- Removed redundant `npm rebuild sharp` command that was ineffective

### Changed
- Updated npm ci to use `--include=optional` only for better compatibility with platform-specific binaries
- Updated DEPLOYMENT.md to reflect the fix for ARM64 compatibility

### Technical Details
The issue was caused by `--omit=dev` flag preventing npm from properly installing platform-specific optional dependencies for sharp. By removing this flag and keeping `--include=optional`, npm correctly installs the linux-arm64 native bindings for sharp during the Docker build process.

## [1.0.3] - Previous Version
- Previous stable release
