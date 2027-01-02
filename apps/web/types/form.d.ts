type FormQuestionType =
    | 'short_text' | 'paragraph'
    | 'multiple_choice' | 'checkboxes' | 'dropdown'
    | 'scale' | 'date' | 'time' | 'section_header'

/** Where a specific answer option routes the respondent. */
type FormPathwayTarget =
    | 'next_question'
    | 'next_page'
    | { questionId: string }
    | { pageId: string }

interface FormQuestion {
    id: string
    type: FormQuestionType
    title: string
    description?: string
    required: boolean
    options?: string[]           // for multiple_choice, checkboxes, dropdown
    /** Per-option pathway config. Key is the option value (string index matches options[]). */
    optionPathways?: Record<string, FormPathwayTarget>
    /** When true, each answer option exposes a "Goes to:" routing dropdown in the builder. */
    pathwayEnabled?: boolean
    scaleMin?: number            // for scale (default 1)
    scaleMax?: number            // for scale (default 5)
    scaleMinLabel?: string
    scaleMaxLabel?: string
    resultsHidden?: boolean      // if true, results for this question are J4-only
    /** @deprecated Use pathwayEnabled + optionPathways instead. */
    conditionalLogic?: {
        showIf?: {
            questionId: string
            operator: 'equals' | 'not_equals' | 'contains'
            value: string
        }
    }
}

interface FormPage {
    id: string
    title?: string
    questions: FormQuestion[]
}

interface SiteForm {
    _id: import('mongodb').ObjectId
    title: string
    description?: string
    /** Multi-page structure (preferred). Supersedes the legacy `questions` field. */
    pages?: FormPage[]
    /** @deprecated Use `pages` instead. Kept for backward compatibility with existing documents. */
    questions?: FormQuestion[]
    createdBy: string
    createdAt: Date
    updatedAt: Date
    open: boolean                // accepting responses
    resultsPublic: boolean       // shareable results link visible to respondents
    allowAnonymous: boolean      // respondents can choose to answer anonymously
    reminders: {
        enabled: boolean
        channels: ('website' | 'discord')[]
        intervalDays: number       // chase up every N days after first send
        maxReminders: number
    }
    targetAudience: 'all_members' | 'specific_roles'
    targetRoles?: string[]       // role IDs if targetAudience is specific_roles
    closedAt?: Date
    responseCount: number        // cached count
    discordMessage?: {
        title: string
        body: string
        /** ISO datetime string. When set, a "Complete by: <t:UNIX:F>" line is appended to the DM. */
        completeBy?: string
    }
}

interface FormResponse {
    _id: import('mongodb').ObjectId
    formId: string
    respondentId?: string        // null if anonymous
    respondentName?: string      // null if anonymous
    anonymous: boolean
    answers: { questionId: string; value: string | string[] | number }[]
    submittedAt: Date
}
