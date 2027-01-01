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
}
