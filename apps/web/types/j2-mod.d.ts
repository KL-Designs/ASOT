import type { ObjectId } from 'mongodb'

export { }

declare global {

    /**
     * One ARMA 3 mod in the J2 mod database.
     * Created and managed by J2 members; deletable by J2 leads only.
     */
    interface J2Mod {
        _id: ObjectId
        workshopUrl: string
        name: string
        /** Steam Workshop preview image URL, auto-pulled from the Workshop page. */
        thumbnailUrl: string
        pros: string[]
        cons: string[]
        notes: string
        /** e.g. "Essential", "Optional", "Deprecated", "Untested" */
        flags: string[]
        lastUsed: Date | null
        addedBy: string
        addedAt: Date
        updatedAt: Date
        updatedBy: string
    }

}
