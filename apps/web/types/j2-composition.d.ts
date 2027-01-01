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
        name: string
        author: string
        /** Workshop preview image URL or user-supplied thumbnail URL. */
        thumbnailUrl: string
        description: string
        addedBy: string
        addedAt: Date
        updatedAt: Date
        updatedBy: string
    }

}
