/**
 * Singleton document that controls enlist-button behaviour.
 * Stored as `{ _id: 'enlist_mode', mode: 'discord' | 'website' }` in `site_settings`.
 */
interface EnlistModeSettings {
    _id: 'enlist_mode'
    /** 'discord' → button links to discord.gg/asot (default). 'website' → button starts the website recruitment flow. */
    mode: 'discord' | 'website'
}

/** Singleton settings document for the recruitment break feature. */
interface RecruitmentBreakSettings {
    _id: 'recruitment_break'
    /** Whether the break is currently active and the popup should fire. */
    active: boolean
    /** ISO date string for the start of the break (YYYY-MM-DD). */
    startDate: string
    /** ISO date string for the end of the break (YYYY-MM-DD). */
    endDate: string
    /** ISO timestamp of when settings were last saved. */
    updatedAt: string
    /** Discord user ID of the last editor. */
    updatedBy?: string
    /**
     * Task ID of the advance-reminder task created when these settings were
     * saved with a start date. Used to prevent duplicate tasks being created
     * each time J4 re-saves the settings.
     */
    reminderTaskId?: string

    // ── Row 391 additions ─────────────────────────────────────────────────────

    /**
     * When true, the daily cron at /api/cron/recruitment-break auto-flips
     * `active` on/off as today crosses `startDate` / `endDate`.
     */
    autoActivate?: boolean

    /**
     * Historical break periods — appended when a break period ends while
     * `autoActivate` is on (cron sets active=false after endDate is passed).
     */
    breakHistory?: {
        startDate: string
        endDate:   string
        type:      'mid-year' | 'end-year'
    }[]

    /** Custom popup title shown on the join page (default: "Recruitment Break"). */
    popupTitle?: string
    /** Custom popup body text (default: hardcoded paragraph). */
    popupBody?: string
    /** Optional image URL shown in the popup (leave empty for no image). */
    popupImageUrl?: string
}
