export {}

declare global {
    /** One member's record of a guided tutorial they have finished. See lib/tutorial/README.md. */
    interface TutorialProgress {
        _id?: import('mongodb').ObjectId
        userId: string
        tutorialId: string
        firstCompletedAt: Date
        lastCompletedAt: Date
        /** Completed runs, replays included. */
        runs: number
    }

    /** In-progress step position for a tutorial the member has not yet finished. */
    interface TutorialStepProgress {
        _id?: import('mongodb').ObjectId
        userId: string
        tutorialId: string
        /** Zero-based index of the last step the member reached. */
        stepIndex: number
        updatedAt: Date
    }
}
