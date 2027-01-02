# ASOT-Website — Site Map Index

Full inventory of every page, API route, and `lib`/`types`/`components` file in this codebase: what it does, its permission gate, and which `Db.*` collections it touches. **Consult this before building or editing a feature** so you reuse existing routes/helpers/models instead of duplicating them.

**How to use this:** don't read every part file. Scan the **Find it fast** table below for your topic, open only the linked file(s), and use your editor's search within that file for the specific route/component name. Each part file is 20–60KB — still large, so within a file, search for the exact route path or filename rather than reading it top to bottom.

**Maintenance:** this is a snapshot, not derived automatically. When you add, remove, rename, or meaningfully change a route, page, or lib/type/component file, update or add its entry in the relevant part file as part of the same change. If a change doesn't fit any existing part cleanly, add a new part file and link it here rather than stuffing it into an unrelated one.

---

## Part files

| Part | File | Scope |
|---|---|---|
| A | [a-admin-api.md](a-admin-api.md) | `app/api/admin/**` — 78 routes (activity, tickets, calendar, j1, j4 mastersheet/member-emails, meetings, members, orbat, quiz, retired) |
| B | [b-operations-j2-api.md](b-operations-j2-api.md) | `app/api/operations/**` + `app/api/j2/**` — 55 routes (ops CRUD, campaigns, attendance, OCAP, J2 workspace, dev-checks, acronym dictionary) |
| C | [c-training-tickets-sops-api.md](c-training-tickets-sops-api.md) | `app/api/training/**`, `training-docs/**`, `tickets/**` (community feedback), `sops/**`, `backups/**` — 50 routes |
| D | [d-misc-api.md](d-misc-api.md) | Everything else under `app/api/**` — teamspeak, cron, applications (public join flow), me, gallery, community, uploads, minigame, members, notifications, misc single-route features — 79 routes |
| E | [e-dashboard-j1-j4.md](e-dashboard-j1-j4.md) | `app/dashboard/j1/**`–`j4/**` — recruitment, mission-making, training, administration panels |
| F | [f-dashboard-j5-j7-other.md](f-dashboard-j5-j7-other.md) | `app/dashboard/j5/**`–`j7/**`, personnel, ORBAT manager, quiz review, retired import, tasks, unit (calendar/SOPs/tickets/training-docs), standalone meeting view, shared `_components` |
| G | [g-public-pages.md](g-public-pages.md) | `app/(landing)/**`, `app/operations/**`, `app/members/**`, `app/maps/**`, `app/optionals/**`, `app/login/**`, `app/me/**`, `app/recruit-session/**`, misc public pages |
| H | [h-lib-types-components.md](h-lib-types-components.md) | `lib/**` (55 files), `types/**` (30 files), `components/**`, root config (`server.mjs`, `next.config.ts`, `middleware.ts`, `themes/unit.ts`) — **read this first when looking for an existing helper/model** |

---

## Find it fast

| Topic / keyword | Where to look |
|---|---|
| Shared UI primitives — notched buttons, pulses, section heads, progress/rank bars, countdown, topo backdrop | H (`components/ui/**`, `styles/ui.module.css`) — **check here before writing a new button, badge or bar** |
| Public page shell — masthead, kicker/lede, aside, sticky section rail (active cell by longest prefix), card grid, real lists, FAQ rows | H (`components/container.tsx`, `components/ui/Masthead.tsx`, `MastheadAside.tsx`, `SectionRail.tsx`, `Card.tsx`, `List.tsx`, `QaRow.tsx`, `lib/shell/masthead.ts`, `lib/shell/rail.ts`, `styles/shell.module.css`), G (`about/shell.tsx` and the six About pages — rail, no aside; `join/page.tsx` — aside) — **check here before wrapping a new public page in its own banner markup** |
| Landing home page, hero, intel board, platoon cards, gallery strip, enlist band, site footer | G (`app/(landing)/page.tsx`, `app/(landing)/_components/**`, `app/footer.tsx`), H (`lib/landing.ts`), plus `styles/landing.module.css` and `styles/footer.module.css` |
| Site navigation, navbar, status rail, mega panels, mobile sheet, topo backdrop, nav fonts/palette | G (`app/navbar.tsx`, `app/layout.tsx` fonts), H (`components/nav/**`), D (`/api/nav/status`, `/api/me/promotion-progress`), plus `styles/navbar.module.css` and the Command Strip tokens in `styles/globals.css` |
| Auth, login, Discord OAuth, `token` cookie | G (`/login`, `/login/callback`), H (`lib/discord/index.ts`, `lib/discord/oauth.ts`) |
| Permissions, role gates, `PERMISSIONS.*` | H (`lib/permissions.ts` — single source of truth) |
| Granular permission keys, ORBAT-Role-granted permissions | H (`lib/permissions-catalog.ts`, `lib/orbat/hasPermission.ts`: additive mechanism, wired into `attendance.confirm` and, as of the permission-system migration, `pages.member` (35 call sites); `lib/orbat/hasPermissions.ts`: batch variant, same semantics), A (`/api/admin/orbat/permission-keys`) |
| Discord bot DMs, role add/remove, nickname sync, dev-mode gate | H (`lib/discord/bot.ts`, `lib/discord/dept-roles.ts`) |
| Members / milpac CRUD, name/role/department edit, "Danger Zone" (delete account) | A (`/api/admin/members`), D (`/api/members/[username]`), F (`personnel/all/MemberDetailPanel.tsx` — shared by both the Members page and the ORBAT member popout, see `orbat/OrbatManager.tsx` entry), G (`/members/[username]/MilpacEditor.tsx`) |
| Discharge, reinstate, discharge snapshot, returning-member check | A (`/api/admin/members/discharged`, `/api/admin/tickets` j4-discharge, `/api/admin/j1/discharge-info`, `/api/admin/j1/applications` returning-member logic), E (J4AdminPanel `DischargeModal`/`ReinstateModal`), H (`types/discharge-snapshot.d.ts`, `lib/milpac-gen/generate-for-user.ts` archive fns) |
| Retired members (CSV import + public memorial wall) | A (`/api/admin/retired/import`), D (`/api/community/retired[/snapshot]`), F (`dashboard/retired/page.tsx` — **no page-level permission gate**, flagged), G (`retired/RetiredWall.tsx`), H (`types/retired-member.d.ts`) |
| Internal staff tickets (move-request, discipline, promotion, discharge, performance-report, department-membership) | A (`/api/admin/tickets`), E/F (`personnel/all-staff/tabs/*`, `unit/tickets/TicketsPanel.tsx`), H (`types/tickets.d.ts`) — **distinct from** community feedback tickets below |
| Community feedback tickets (bug/feature/mission/complaint/award) | C (`/api/tickets/**`, backed by `Db.communityTickets`), F (`_components/tickets/DeptTicketsTab.tsx`), E (J4 `CommunityTicketsTab.tsx`), H (`types/community-tickets.d.ts`) |
| ORBAT (structure, positions, reservists, section meta, move requests) | A (`/api/admin/orbat/**`), F (`dashboard/orbat/OrbatManager.tsx`), G (`orbat/page.tsx` public board), H (`lib/orbat/**`, `types/orbat.d.ts`) |
| ORBAT Roles (predefined position job-titles, Discord role + permission grants, category-scoped same-name Roles) | A (`/api/admin/orbat/roles/**`, `/api/admin/orbat/permission-keys`), F (`dashboard/orbat/RolesManagerPanel.tsx`, `RoleSelect.tsx`), H (`types/orbat-role.d.ts`, `lib/permissions-catalog.ts`, `lib/orbat/hasPermission.ts`, `lib/orbat/categoriesOverlap.ts`) — design spec: `docs/superpowers/specs/2026-07-13-orbat-roles-design.md`, `docs/superpowers/specs/2026-08-09-orbat-role-groups-design.md` |
| ORBAT Role Groups / Chain of Command (visual graph editor, Role/Group parent hierarchy, cycle detection) | A (`/api/admin/orbat/groups/**`, `/api/admin/orbat/roles/[roleId]` parent fields), F (`dashboard/orbat/ChainOfCommandPanel.tsx`), H (`types/orbat-role-group.d.ts`, `lib/orbat/chainOfCommand.ts`) — design spec: `docs/superpowers/specs/2026-08-09-orbat-chain-of-command-design.md`, `docs/superpowers/specs/2026-08-09-orbat-role-groups-design.md` |
| Member Sync (Discord role + TeamSpeak group drift report/fix across every member, Roles Manager tab) | A (`/api/admin/orbat/member-sync`, `/api/admin/orbat/member-sync/apply`), F (`dashboard/orbat/MemberSyncTab.tsx`), H (`lib/orbat/member-sync.ts`) |
| Operations (briefings, lifecycle, publish, campaigns, templates, recycle bin) | B, E (`j2/tabs/J2OperationsTab.tsx`), G (`/operations`, `/operations/[id]`, `/operations/[id]/edit`), H (`types/operation.d.ts`) |
| Campaign auto-grouping / normalise (turning ops that carry a `campaignId` but no `campaignMissionId` into real missions, per campaign or across all of them) | B (`/api/operations/campaigns/[id]/normalise`, `/api/operations/campaigns/normalise-all`), H (`lib/operations/normalise-campaign.ts`, `normalise-campaign-run.ts`), E (`j2/tabs/J2OperationsTab.tsx` — the per-campaign and all-campaigns buttons) |
| Attendance / RSVP / confirmation / Lead Zeus / reservist allocation | B (`/api/operations/[id]/attendance/**`), F (`components/operations/AttendancePanel.tsx` etc. — see H), H (`lib/attendance/**`, `types/attendance.d.ts`) |
| Live attendance board / slot roster / reservist pool / drag-to-place | B (`/api/operations/[id]/attendance/roster`), H (`lib/attendance/roster.ts` + `snapshot.ts` + `actions.ts`, `components/operations/board/**`), G (`app/operations/[id]/page.tsx` renders it full-width) |
| OCAP after-action recordings | B (`/api/operations/ocap/**`), G (`OcapLinkPanel.tsx`, `OcapStatsPanel.tsx`), H (`lib/ocap.ts`) |
| J2 member workspace (files/docs/versions) | B (`/api/j2/workspace/**`), E (`j2/tabs/MembersWorkspaceTab.tsx`) |
| Mission development checks / dev-checks | B (`/api/j2/dev-checks/**`), E (`j2/tabs/MissionChecksTab.tsx`), D (`cron/dev-check-escalation`) |
| J2 AI Acronym Dictionary (approved entries feed AI summarise glossary; AI-suggested pending entries await J2 lead review) | B (`/api/j2/acronyms`, `/api/j2/acronyms/[id]`), E (`j2/tabs/AcronymsTab.tsx`, `J2Panel.tsx` Admin section), D (`/api/ai/summarise` — auto-suggests on summary generation), H (`types/ai.d.ts` `J2Acronym`) |
| AI text summarise (operation briefing sections, callsign-specific phrase highlights) | D (`/api/ai/summarise`), H (`components/editor/CollabEditor.tsx` `handleSummarise`/`applyHighlightsToSummary`, `types/ai.d.ts` `AiSummariseResponse`) |
| Collaborative editor (TipTap/Y.js/Hocuspocus) | H (`components/editor/CollabEditor.tsx`, `PageSidebar.tsx`, `ImageNodeView.tsx`, `SimpleEditor.tsx`, `server.mjs` Hocuspocus setup), D (`/api/auth/collab`, `/api/me/token`) |
| Operation map (Leaflet, annotations, METIS/A3 icons, SQF export) | H (`components/operations/map/**`, `lib/sqf-export.ts`), G (`/maps`, `/operations/[id]/map`) |
| Training (types, events, RSVP, tickets, requests, docs) | C (`/api/training/**`), E (J3 tabs), F (`unit/training-docs/TrainingHub.tsx`, `EventsTab.tsx`, `RequestsTab.tsx`, `TrainingDocsPanel.tsx` — two distinct doc concepts, see note in F), H (`lib/training/**`, `types/training.d.ts`) |
| Training Docs (standalone Google-Docs-style knowledge base) | C (`/api/training-docs/**`), F (`TrainingDocsPanel.tsx`), H (`lib/training-docs/parse-gdocs-zip.ts`) |
| SOPs | C (`/api/sops/**`), F (`unit/sops/SopsPanel.tsx`), H (`types/sops.d.ts`) |
| Quiz (BCT confirmation quiz, assign/review) | A (`/api/admin/quiz/**`), D (`/api/community/quiz/[attemptId]`), F (`dashboard/quiz/review/**`), G (`quiz/[attemptId]/**`), H (`lib/quiz-data.ts`, `types/quiz.d.ts`) |
| Meetings (dept meetings, attendance, transfer, standalone view) | A (`/api/admin/meetings/**`), F (`_components/meetings/**`, standalone `dashboard/meeting/[id]/page.tsx` — no page-level gate but API enforces it, confirmed non-issue), H (`lib/attendance/meeting-init.ts`, `lib/notifications/meeting.ts`, `types/meetings.d.ts`) |
| Calendar (unit-wide, per-dept, reminders, BCT/quiz availability, J2 unavailability/mission-check) | A (`/api/admin/calendar/**`), F (`unit/calendar/**`), E (`j1/tabs/BCTAvailabilityCalendar.tsx`), D (`cron/calendar-reminders`), H (`types/calendar.d.ts`) |
| Tasks (assignment, extension, reassignment, deletion workflows, escalation, lockout) | A (`/api/admin/tasks/**`, `/api/admin/task-limit-policy`, `/api/admin/task-lockout-policy`), F (`dashboard/tasks/TasksPage.tsx`), D (`cron/task-reminders`), H (`lib/lockout.ts`, `types/notification.d.ts` `Task`) |
| Board (J7 Trello-style kanban — columns, cards, drag-and-drop, optional link to a `Db.tasks` item) | A (`/api/admin/board/**`), F (`dashboard/j7/tabs/BoardTab.tsx`, `BoardCardModal.tsx`, `J7Panel.tsx`), H (`types/board.d.ts`, `lib/discord/bot.ts` `sendBoardCardAssignedDM`) — design spec: `docs/superpowers/specs/2026-07-14-j7-board-design.md`, plan: `docs/superpowers/plans/2026-07-14-j7-board-implementation.md` |
| Department quick links (J1-J7 favicon tile rail, per-link sub-role visibility, self-hosted favicons, home-page surfacing) | A (`/api/admin/dept-links/**`, `/api/dashboard/quick-links`), E/F (`_components/dept-links/**`, `DeptSettingsView.tsx`, the J1-J7 panels' Management view, `DashboardQuickLinks.tsx`), H (`types/department-link.d.ts`, `lib/safe-fetch.ts`, `lib/dept-links/**`, `lib/orbat/hasDepartmentPermission(s).ts`); design specs: `docs/superpowers/specs/2026-08-11-dept-quick-links-design.md`, `docs/superpowers/specs/2026-08-12-dept-quick-links-permissions-design.md` |
| Help wiki — the "?" button on every page, `/help`, search, AI "Ask", edit suggestions / bug reports / questions, J7 review queue, article history, living FAQ from asked questions, assistant-raised gaps and faults, department-scoped guides, /help contents | D (`/api/help/**`), F (`j7/tabs/HelpWikiTab.tsx`), G (`/help`, the launcher), H (`lib/help/**`, `components/help/**`, `types/help.d.ts`) |
| ASOT Mod & Features wiki — `/dashboard/unit/mod-features`, mod/script guides, CBRN article, Mission Template guide, built-in article seeding, suggestions, review queue, revision history, J7/J4 editing | D (`/api/mod-wiki/**`), F (`unit/mod-features/**`, `j7/tabs/ModWikiTab.tsx`), H (`lib/mod-wiki/**`, `components/mod-wiki/**`, `types/mod-wiki.d.ts`) |
| Notifications (in-app + Discord DM, SSE push, preferences policy) | D (`/api/notifications/**`, `/api/preferences`), H (`lib/notifications/**`, `types/notification.d.ts`, `types/preferences.d.ts`) |
| Mastersheet (billet, leaving-history, denied-applications, discipline, recycle bin) | A (`/api/admin/j4/mastersheet/**`), E (J4 `MasterSheetTab.tsx`, `BilletMastersheetTab.tsx`), H (`lib/billetMastersheet.ts`, `types/mastersheet.d.ts`) |
| J1 recruitment (applications, recruit wizard, live recruit session, TFAR plugin) | A (`/api/admin/j1/**`), D (`/api/applications/**` public join flow, `/api/recruit-session/**`, `/api/tfar/download`), E (`j1/tabs/**`), G (`join/JoinForm.tsx`, `recruit-session/**`) |
| Recruitment break popup — mid/end-of-year break, join page countdown modal, J4 settings card | A (`/api/admin/recruitment-break`), D (`/api/recruitment-break` — public), E (`j4/tabs/RecruitmentBreakTab.tsx`), G (`join/RecruitmentBreakPopup.tsx`), H (`types/site-settings.d.ts`) — Row 391 |
| Milpac generation (uniform/medal/certificate PNGs) | D (`/api/generate/milpac/[username]`, `/api/milpac/certificate/[username]`, `/api/milpacs/[name]`, `/api/bot/milpac/[discordId]` — the Discord bot's `/milpac` commands), H (`lib/milpac-gen/**` — rendering itself lives in `apps/milpac`) |
| Awards / certifications / ranks / promotion points | H (`lib/military/**`), D (`/api/award-request`) |
| Kits / loadouts (ACE arsenal import, per-member kit tab, the unit's shared-kit shelf, star ratings, kit tags/filtering, copy counts) | G (`milpacs/[username]/loadout-panel.tsx`, `loadout-manager.tsx`, `kits/**`), D (`/api/loadouts/**`, incl. `[id]/rating`, `[id]/copy`), H (`lib/loadout/**` incl. `rating.ts`/`tags.ts`/`shelf.ts`, `components/loadout/stars.tsx`/`tag-chips.tsx`, `types/loadout.d.ts`) — "kit" is the reader-facing word, "loadout" the code's |
| HZN-MED medical minigame (`/ace` — ACE/KAT parody: wounds, dressings, airway, drugs, rhythms, overdoses) | G (`ace/**`, and `milpacs/[username]/medical-menu-link.tsx` — the only link to it, on one member's milpac); unlisted rather than gated, no API routes, nothing persisted |
| Gallery / Screenshot of the Month / the featured rail (`featuredOrder`: membership from `PATCH /api/gallery/admin/media/[id]`, arrangement from `PUT /api/gallery/admin/featured/order`, cap in `lib/gallery/featured.ts`) | A (`gallery/admin/*` in D's scope note — actually under D as non-admin fetch/featured/sotm; admin folder mgmt lives in E `J5Panel` tabs calling `/api/gallery/admin/**`), D (`/api/gallery/**`), E (`j5/tabs/GalleryOperationsTab.tsx` etc.) |
| Gallery storage grammar (which folder a photo's bytes are filed into, the `year`/`campaign`/`operation`/`mission` facets, the Media tab's rail tree, reconciling disk against database) | H (`lib/gallery/**` — `content-path.ts`, `relocate.ts`, `operation-facets.ts`, `reconcile.ts`, `naming.ts`, `paths.ts`, `deps.ts`, `library-query.ts`; `types/gallery.d.ts`, `types/gallery-media.d.ts`), F (`j5/tabs/media/**`) |
| J5 console controls (the department's own field/select/tag-picker components and their styles — not MUI) | F (`j5/controls/**`), plus `styles/j5-fields.module.css` and `styles/j5-controls.module.css` |
| TeamSpeak (client mgmt, snapshots, dev-mode gate, TS-ORBAT sync) | D (`/api/teamspeak/**`), F (`j4/tabs/TeamspeakTab.tsx`), H (`lib/teamspeak/**`) |
| Database / site backups (restic-backed, deduplicating, hourly, tiered retention) | C (`/api/backups/**`, `/api/cron/backups`), E (`j4/BackupsTab.tsx`), H (`lib/backups.ts`) |
| Minigames (physics dodger, shooting range, live leaderboard) | D (`/api/minigame/**`), H (`components/physics-game.tsx`), G (`/shoot`) |
| Services-ASOT (driver's license tracker, `1-2` role only) | D (`/api/services-asot/**`), G (`/services-asot`) — uses raw Discord role names, not `PERMISSIONS` |
| Optionals (mod list manager) | G (`app/optionals/**` — route handlers live directly under `app/optionals/*/route.ts`, not `app/api`) |
| Forms builder / form responses / form distribution (Row 45) | D (`/api/forms/**`), E (`j4/tabs/FormsTab.tsx`), G (`/forms/[id]`), H (`types/form.d.ts`, `Db.forms`, `Db.formResponses`) |
| Cron jobs | D (`/api/cron/**`), H (`server.mjs` scheduler section, `lib/cron-auth.ts`) |
| Event-loop diagnostics / watchdog (production stall detection, in-flight request/job tracking) | H (`lib/diagnostics.mjs`, `server.mjs` §6) |
| Guided tutorials, tutorial mode / sandbox, `data-tour` attributes, Tutorial button | H (`lib/tutorial/**`, `components/tutorial/**`, `types/tutorial.d.ts`; start with `lib/tutorial/README.md`), D (`/api/tutorials/progress`) |
| Impersonation ("Login As") | A (`/api/admin/impersonate[/return]`), G (`members/MemberList.tsx`) |
| Dashboard service status icons (Website/Database/Backups/Discord/TeamSpeak connectivity + dev-mode) | D (`/api/dashboard/status`), F (`DashboardOverview.tsx` `ServiceStatusIcons`) |
| Known gaps / flagged issues | `POST /api/admin/discord-bot-test` has no auth check (A); `/api/dev/grant-all-roles` and `/api/dev/test-application` lack a `NODE_ENV` guard (D); `app/dashboard/retired/page.tsx` has no page-level permission gate (F) |

---

## Background facts assumed throughout (not repeated per-entry)

- `Db` = `lib/mongo.ts` singleton, one typed property per MongoDB collection.
- `PERMISSIONS` = `lib/permissions.ts`, the single source of truth for role gates.
- `client.fetchMe()` / `client.hasRoles()` = `lib/discord/index.ts`.
- `logAction()` — **two versions exist**: `lib/logAction.ts` and `lib/logs.ts` (different input typing, same `Db.actionLogs` collection) — check which one a call site imports before adding a third variant.
- `createNotification()` / `createNotificationForRole()` = `lib/notifications/index.ts`.
