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
        /** Steam Workshop item ID (the `?id=` param), used for daily sync. */
        workshopId?: string
        /** Display name of the mod author from Steam. */
        author?: string
        pros: string[]
        cons: string[]
        notes: string
        /** e.g. "Essential", "Optional", "Deprecated", "Untested" */
        flags: string[]
        /** Steam Workshop category tags, e.g. "Weapon", "Terrain", "Equipment". */
        modTypes?: string[]
        lastUsed: Date | null
        /** When the mod metadata was last synced from the Steam API. */
        lastWorkshopSync?: Date
        addedBy: string
        addedAt: Date
        updatedAt: Date
        updatedBy: string
    }

}
