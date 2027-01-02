import { MongoClient, Collection as MongoCollection, Document } from 'mongodb'
import { hidePrivateOperations } from './operations/private-scope'

if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set')
if (!process.env.MONGO_DB) throw new Error('MONGO_DB is not set')

// Cache the client on global so Next.js HMR doesn't leak a new connection on every hot reload
const globalWithMongo = global as typeof globalThis & { _mongoClient?: MongoClient }

if (!globalWithMongo._mongoClient) {
    globalWithMongo._mongoClient = new MongoClient(process.env.MONGO_URI)
    globalWithMongo._mongoClient.connect().catch(console.error)
}

const client = globalWithMongo._mongoClient
const db = client.db(process.env.MONGO_DB)

const DbInterface = {
    stats: () => db.stats().then(console.table).catch(console.error),

    users: db.collection('users') as MongoCollection<User>,
    roles: db.collection('roles') as MongoCollection<Role>,
    milpacs: db.collection('milpacs') as MongoCollection<Milpac>,
    optionals: db.collection('optionals') as MongoCollection<Optional>,
    /** Trainees' private assessment copies are hidden from every query that is not by id: see lib/operations/private-scope.ts. */
    operations: hidePrivateOperations(db.collection('operations') as MongoCollection<Operation>),
    operationActivity: db.collection<OperationActivityLog>('operation_activity'),
    minigameScores: db.collection('minigame_scores'),
    minigameLive: db.collection('minigame_live'),
    orbatPositions: db.collection('orbat_positions') as MongoCollection<OrbatPosition>,
    orbatSectionMeta: db.collection('orbat_section_meta') as MongoCollection<OrbatSectionMeta>,
    orbatRoles: db.collection('orbat_roles') as MongoCollection<OrbatRole>,
    orbatRoleGroups: db.collection('orbat_role_groups') as MongoCollection<OrbatRoleGroup>,
    departmentRoles: db.collection('department_roles') as MongoCollection<DepartmentRole>,
    tsGroupLinks: db.collection('ts_group_links') as MongoCollection<TsGroupLink>,
    boardColumns: db.collection('board_columns') as MongoCollection<BoardColumn>,
    boardCards: db.collection('board_cards') as MongoCollection<BoardCard>,
    departmentLinks: db.collection('department_links') as MongoCollection<DepartmentLink>,
    operationAttendance: db.collection('operation_attendance') as MongoCollection<OperationAttendance>,
    operationDocAcks: db.collection('operation_doc_acknowledgements') as MongoCollection<DocAcknowledgement>,
    /** One member's Fix/Sustain/Improve for one operation. See lib/operations/aar.ts. */
    operationAars: db.collection('operation_aars') as MongoCollection<OperationAarEntry>,
    /** One member's read on how the night went. Separate from the AAR because
     *  they answer to different people — the section's commander, and the
     *  mission maker. */
    operationFeedback: db.collection('operation_feedback') as MongoCollection<OperationFeedback>,
    /** Row 328: a section's shared Mission AAR block (situation, MIA/captured, vehicles) per operation. */
    operationMissionAars: db.collection('operation_mission_aars') as MongoCollection<OperationMissionAar>,
    /** Row 330: commendations written on the AAR, rolled up in AAR Reports. */
    operationCommendations: db.collection('operation_commendations') as MongoCollection<OperationCommendation>,
    /** Row 329: cached AI summaries of AAR entries, keyed by scope, level and unit. */
    aarSummaries: db.collection('aar_summaries') as MongoCollection<AarSummary>,
    intelEntries: db.collection('intel_entries') as MongoCollection<IntelEntry>,
    intelVotes: db.collection('intel_votes') as MongoCollection<IntelVote>,
    intelComments: db.collection('intel_comments') as MongoCollection<IntelComment>,
    doctrines: db.collection('doctrines') as MongoCollection<Doctrine>,
    doctrineVersions: db.collection('doctrine_versions') as MongoCollection<DoctrineVersion>,
    doctrineOptions: db.collection('doctrine_options') as MongoCollection<DoctrineGlobalOption>,
    ordersAssessmentConfigs: db.collection('orders_assessment_configs') as MongoCollection<OrdersAssessmentConfig>,
    ordersAssessments: db.collection('orders_assessments') as MongoCollection<OrdersAssessment>,
    /** The comment thread under an operation's orders. See lib/operations/comments.ts. */
    operationComments: db.collection('operation_comments') as MongoCollection<OperationComment>,

    // ── Gallery ───────────────────────────────────────────────────────────────
    /** Every piece of gallery media, legacy and submitted alike. The gallery
     *  reads from here rather than from the folder tree. */
    galleryMedia: db.collection('gallery_media') as MongoCollection<GalleryMedia>,
    galleryVotes: db.collection('gallery_votes') as MongoCollection<GalleryVote>,
    galleryTags:  db.collection('gallery_tags')  as MongoCollection<GalleryTag>,
    /** One document, overwritten by each reconcile pass. The Health view reads
     *  it instead of re-walking the whole content tree on every page load. */
    galleryHealth: db.collection('gallery_health') as MongoCollection<GalleryHealth>,

    j1Applications: db.collection('j1_applications') as MongoCollection<J1Application>,
    tickets: db.collection('tickets') as MongoCollection<Ticket>,
    calendarEvents: db.collection('calendar_events') as MongoCollection<CalendarEvent>,
    siteSettings: db.collection('site_settings') as MongoCollection<{ _id: string } & Record<string, unknown>>,
    /** Row 391: singleton document for the mid/end-of-year recruitment break popup. */
    recruitmentBreak: db.collection('site_settings') as MongoCollection<RecruitmentBreakSettings>,
    /** Row 391: singleton document controlling whether the Enlist button points at Discord or the website flow. */
    enlistMode: db.collection('site_settings') as MongoCollection<EnlistModeSettings>,
    operationTemplates: db.collection('operation_templates') as MongoCollection<OperationTemplate>,
    operationCampaigns: db.collection('operation_campaigns') as MongoCollection<OperationCampaign>,
    campaignMissions: db.collection('campaign_missions') as MongoCollection<CampaignMission>,
    notifications: db.collection('notifications') as MongoCollection<Notification>,
    loadouts: db.collection('loadouts') as MongoCollection<MemberLoadout>,
    loadoutRatings: db.collection('loadout_ratings') as MongoCollection<LoadoutRating>,
    loadoutCopies: db.collection('loadout_copies') as MongoCollection<LoadoutCopy>,
    tasks: db.collection('tasks') as MongoCollection<Task>,
    calendarReminders: db.collection('calendar_reminders') as MongoCollection<CalendarReminder>,
    reminders: db.collection('reminders') as MongoCollection<Reminder>,
    meetings: db.collection('meetings') as MongoCollection<Meeting>,
    actionLogs: db.collection('action_logs') as MongoCollection<ActionLog>,
    errorLogs: db.collection('error_logs') as MongoCollection<ErrorLog>,
    discordLogs: db.collection('discord_logs') as MongoCollection<DiscordLog>,
    driversLicense: db.collection('drivers_license') as MongoCollection<DriverLicenseEntry>,
    mapPresets: db.collection('map_presets'),
    retiredMembers: db.collection('retired_members') as MongoCollection<RetiredMember>,
    quizAttempts: db.collection('quiz_attempts') as MongoCollection<QuizAttempt>,
    communityTickets: db.collection('feedback') as MongoCollection<CommunityTicket>,
    modDatabase: db.collection('mod_database') as MongoCollection<ModEntry>,
    missionBibleVersions: db.collection('mission_bible_versions') as MongoCollection<MissionBibleVersion>,
    missionBibleDraft: db.collection('mission_bible_draft') as MongoCollection<MissionBibleDraft>,
    objectiveSuggestions: db.collection('objective_suggestions') as MongoCollection<ObjectiveSuggestion>,
    communityTicketComments: db.collection('feedback_comments') as MongoCollection<CommunityTicketComment>,
    meetingNotifQueue: db.collection('meeting_notif_queue') as MongoCollection<MeetingNotifQueueRecord>,
    userPreferences: db.collection('user_preferences') as MongoCollection<UserPreferences>,
    notifPolicyConfig: db.collection('notif_policy_config') as MongoCollection<NotifPolicyConfig>,
    sops: db.collection('sops') as MongoCollection<SopDocument>,
    trainingDocs: db.collection('training_docs') as MongoCollection<TrainingDocItem>,
    trainingDocAcks: db.collection('training_doc_acknowledgements') as MongoCollection<TrainingDocAcknowledgement>,
    teamspeakSnapshots: db.collection('teamspeak_snapshots') as MongoCollection<TsSnapshot>,
    recruitSessions: db.collection('recruit_sessions') as MongoCollection<RecruitSession>,
    tfarPlugins: db.collection('tfar_plugins'),
    inProgressRecruitments: db.collection('in_progress_recruitments') as MongoCollection<Document>,
    workspaceFiles: db.collection('workspace_files') as MongoCollection<Document>,
    workspaceDocs: db.collection('workspace_docs') as MongoCollection<Document>,
    workspaceVersions: db.collection('workspace_versions') as MongoCollection<Document>,
    leavingHistory: db.collection('leaving_history') as MongoCollection<LeavingHistoryRecord>,
    deniedApplicationsHQ: db.collection('denied_applications_hq') as MongoCollection<DeniedApplicationRecord>,
    disciplineRecords: db.collection('discipline_records') as MongoCollection<DisciplineRecord>,
    billetExtras: db.collection('billet_extras') as MongoCollection<BilletExtra>,
    memberEmails: db.collection('member_emails') as MongoCollection<MemberEmail>,
    mastersheetRecycleBin: db.collection('mastersheet_recycle_bin') as MongoCollection<MastersheetRecycleBinEntry>,
    dischargeSnapshots: db.collection('discharge_snapshots') as MongoCollection<DischargeSnapshot>,
    trainingTypes: db.collection('training_types') as MongoCollection<TrainingType>,
    trainingEvents: db.collection('training_events') as MongoCollection<TrainingEvent>,
    trainingAttendance: db.collection('training_attendance') as MongoCollection<TrainingAttendance>,
    trainingPreLearning: db.collection('training_pre_learning') as MongoCollection<TrainingPreLearning>,
    ncoAssessments: db.collection('nco_assessments') as MongoCollection<NcoAssessment>,
    trainingTypeDocs: db.collection('training_type_docs') as MongoCollection<TrainingDocument>,
    trainingRequests: db.collection('training_requests') as MongoCollection<TrainingRequest>,
    trainingTickets: db.collection('training_tickets') as MongoCollection<TrainingTicket>,
    trainingReminders: db.collection('training_reminders') as MongoCollection<TrainingReminderRecord>,
    trainingImportRecords: db.collection('training_import_records') as MongoCollection<Document>,

    // ── Operations import ─────────────────────────────────────────────────────
    operationImports:       db.collection('operation_imports')        as MongoCollection<OperationImport>,
    operationImportBatches: db.collection('operation_import_batches') as MongoCollection<OperationImportBatch>,

    // ── AI service ────────────────────────────────────────────────────────────
    aiUsage:           db.collection('ai_usage')            as MongoCollection<AiUsageRecord>,
    aiBudgets:         db.collection('ai_budgets')          as MongoCollection<AiBudgetConfig>,
    aiConfig:          db.collection('ai_config')           as MongoCollection<AiSiteConfig & { _id: string }>,
    aiGeneratedImages: db.collection('ai_generated_images') as MongoCollection<AiGeneratedImage>,

    // ── Intel Package ─────────────────────────────────────────────────────────
    intelPackages: db.collection('intel_packages') as MongoCollection<IntelPackage>,

    // ── Recruitment Video ─────────────────────────────────────────────────────
    recruitVideoConfig:   db.collection('recruit_video_config')   as MongoCollection<RecruitVideoConfig & { _id: string }>,
    recruitVideoProgress: db.collection('recruit_video_progress') as MongoCollection<RecruitVideoProgress>,

    // ── Member Induction (row 213) ────────────────────────────────────────────
    /** One new member's progress through the website induction. Config lives in siteSettings ('inductionPack'). */
    inductionProgress: db.collection('induction_progress') as MongoCollection<InductionProgress>,

    // ── Guided tutorials ──────────────────────────────────────────────────────
    /** Which guided tutorials each member has finished (one doc per member + tutorial). Tutorials themselves never write anything else. */
    tutorialProgress: db.collection('tutorial_progress') as MongoCollection<TutorialProgress>,
    /** In-progress step position so a member can resume a tutorial they left mid-way. Cleared on completion. */
    tutorialStepProgress: db.collection('tutorial_step_progress') as MongoCollection<TutorialStepProgress>,
    /** Row 384: physical award preference per member, and the awards waiting to be posted. LT GEN Thomas only. */
    awardPostagePrefs: db.collection('award_postage_prefs') as MongoCollection<AwardPostagePref>,
    awardPostageItems: db.collection('award_postage_items') as MongoCollection<AwardPostageItem>,

    // ── Forms (Row 45) ────────────────────────────────────────────────────────
    forms: db.collection('forms') as MongoCollection<SiteForm>,
    formResponses: db.collection('form_responses') as MongoCollection<FormResponse>,

    // ── Training Guides ───────────────────────────────────────────────────────
    trainingGuides: db.collection('training_guides') as MongoCollection<TrainingGuide>,

    // ── Course Instances (Selection / Reinforcement Cycle) ────────────────────
    courseInstances:            db.collection('course_instances')              as MongoCollection<CourseInstance>,
    courseInstanceCounters:     db.collection('course_instance_counters')      as MongoCollection<CourseInstanceCounter>,
    courseSessions:             db.collection('course_sessions')               as MongoCollection<CourseSession>,
    courseCandidates:           db.collection('course_candidates')             as MongoCollection<CourseCandidate>,
    permanentCandidateCounters: db.collection('permanent_candidate_counters')  as MongoCollection<PermanentCandidateCounter>,
    courseStaff:                db.collection('course_staff')                  as MongoCollection<CourseStaffMember>,
    courseSessionStaff:         db.collection('course_session_staff')          as MongoCollection<CourseSessionStaff>,
    candidateAttendance:        db.collection('candidate_attendance')          as MongoCollection<CandidateSessionAttendance>,
    candidateEventFeedback:     db.collection('candidate_event_feedback')      as MongoCollection<CandidateEventFeedback>,
    courseActivityLogs:         db.collection('course_activity_logs')          as MongoCollection<CourseActivityLog>,
    catchUpPlans:               db.collection('catchup_plans')                 as MongoCollection<CatchUpPlan>,
    peerReviewRounds:           db.collection('peer_review_rounds')            as MongoCollection<PeerReviewRound>,
    peerReviewSubmissions:      db.collection('peer_review_submissions')       as MongoCollection<PeerReviewSubmission>,
    changeProposals:            db.collection('change_proposals')              as MongoCollection<ChangeProposal>,

    // ── Training Videos ───────────────────────────────────────────────────────
    trainingTypeVideos:    db.collection('training_type_videos')    as MongoCollection<TrainingTypeVideo>,
    trainingVideoProgress: db.collection('training_video_progress') as MongoCollection<TrainingVideoProgress>,

    eraOptions: db.collection('era_options') as MongoCollection<EraOption>,

    // ── Help wiki (the "?" button, /help, J7's review tab) ────────────────────
    /** Articles edited or added by J7; overlay the built-in ones in lib/help/articles.ts by slug. */
    helpArticles:    db.collection('help_articles')    as MongoCollection<HelpArticle>,
    /** Edit suggestions, new-article ideas, bug reports and questions sent in from the wiki. */
    helpSuggestions: db.collection('help_suggestions') as MongoCollection<HelpSuggestion>,
    /** The previous copy of an article each time it changes. */
    helpRevisions:   db.collection('help_revisions')   as MongoCollection<HelpRevision>,
    /** Every question asked on the help assistant, rewordings folded together: the living FAQ. */
    helpQuestions:   db.collection('help_questions')   as MongoCollection<HelpQuestion>,

    // ── Staff Induction (callsign/promotion induction) ────────────────────────
    staffInductions: db.collection('staff_induction_records') as MongoCollection<StaffInductionRecord>,

    // ── Leave of Absence ──────────────────────────────────────────────────────
    memberLoas: db.collection('member_loa') as MongoCollection<MemberLoa>,

    // ── Mission File Submissions (J2 upload, J7 Duty Admin view) ─────────────
    /** PBO / mission HTML files uploaded per operation for download by server admins. */
    missionFiles: db.collection('mission_file_submissions') as MongoCollection<MissionFileSubmission>,

    // ── Operation Document Snapshots (Row 316: version history) ─────────────
    /** Y.js state snapshots for operation documents — auto-saved and manually saved versions. */
    operationDocSnapshots: db.collection('operation_doc_snapshots') as MongoCollection<OperationDocSnapshot>,

    // ── Mission Mod Feedback (post-mission mod issue reports, J2) ────────────
    /** Mod issues/observations submitted by J2 after a mission; can be promoted to ModEntry. */
    operationModFeedback: db.collection('operation_mod_feedback') as MongoCollection<OperationModFeedback>,

    // ── J2 Campaign Development Framework ────────────────────────────────────────
    /** Campaign planning documents created by J2 mission makers. */
    j2Campaigns: db.collection('j2_campaigns') as MongoCollection<J2Campaign>,
    /** AI wizard conversation messages, one doc per message per campaign. */
    j2WizardMessages: db.collection('j2_wizard_messages') as MongoCollection<J2WizardMessage>,
    /** J2 campaign intel entries — staff truth and player-discoverable intel picture. */
    j2CampaignIntel: db.collection('j2_campaign_intel') as MongoCollection<J2CampaignIntel>,
    /** Phase D battle map snapshots — week-by-week game-state snapshots with markers. */
    j2BattleMapSnapshots: db.collection('j2_battlemap_snapshots') as MongoCollection<J2BattleMapSnapshot>,

    // ── J2 Mod Database (rows 344/345) ────────────────────────────────────────
    /** ARMA 3 mods catalogued by J2 — thumbnails, pros/cons, flags, last-used date. */
    j2Mods: db.collection('j2_mods') as MongoCollection<J2Mod>,
    /** ARMA 3 Eden Editor compositions catalogued by J2. */
    j2Compositions: db.collection('j2_compositions') as MongoCollection<J2Composition>,
    /** J2 acronym/abbreviation dictionary — approved entries feed the AI summarise
     *  glossary; AI-detected candidates land here with approved: false for J2 review. */
    j2Acronyms: db.collection('j2_acronyms') as MongoCollection<J2Acronym>,

    // ── ASOT Mod and Features wiki (unit/mod-features, J7+J4 review) ──────────
    /** Articles edited by J7/J4; overlay the built-in ones in lib/mod-wiki/articles.ts by slug. */
    modWikiArticles:    db.collection('mod_wiki_articles')    as MongoCollection<ModWikiArticle>,
    /** Edit suggestions and bug reports sent in by members. */
    modWikiSuggestions: db.collection('mod_wiki_suggestions') as MongoCollection<ModWikiSuggestion>,
    /** The previous copy of an article each time it changes. */
    modWikiRevisions:   db.collection('mod_wiki_revisions')   as MongoCollection<ModWikiRevision>,
}

export default DbInterface
