import type { ObjectId, Binary } from 'mongodb'

export { }

declare global {
    /**
     * Row 316: version history snapshots for operation documents.
     * Each snapshot captures the full Y.js state of one page at a point in time.
     */
    interface OperationDocSnapshot {
        _id: ObjectId
        operationId: string
        pageId: string          // 'main' or specific page ID
        state: Binary           // Y.encodeStateAsUpdateV2(ydoc) — binary blob
        createdAt: Date
        createdBy: string       // userId
        createdByName: string
        label?: string          // optional user-set label e.g. "Before Zeus changes"
        autoSave: boolean       // true = automatic; false = manual "Save version"
    }
}
