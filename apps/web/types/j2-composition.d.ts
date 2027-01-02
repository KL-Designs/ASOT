import type { ObjectId } from 'mongodb'

export { }

declare global {

    /**
     * One ARMA 3 Eden Editor composition in the J2 compositions database.
     * Created and managed by J2 members; deletable by J2 leads only.
     */
    interface J2Composition {
        _id: ObjectId
        /** Steam Workshop URL — optional */
        workshopUrl: string
        /** Steam Workshop item ID (the `?id=` param), used for daily sync. */
        workshopId?: string
        name: string
        author: string
        /** Workshop preview image URL or user-supplied thumbnail URL. */
        thumbnailUrl: string
        description: string
        /** Raw Steam Workshop tag strings returned from GetPublishedFileDetails. */
        tags?: string[]
        /** When the composition metadata was last synced from the Steam API. */
        lastWorkshopSync?: Date
        addedBy: string
        addedAt: Date
        updatedAt: Date
        updatedBy: string
    }

}
