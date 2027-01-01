import type { Collection } from 'mongodb'

export interface DeduplicateResult {
    inserted: number
    updated: number
    skipped: number
}

/**
 * Generic import deduplication helper.
 *
 * For each incoming record:
 *   - If a document with the same value at `uniqueKey` already exists:
 *       - If a `merge` function is provided, call it to get fields to update
 *         and apply them ($set).  The merge function may return an empty object
 *         to leave the existing record untouched (counted as skipped).
 *       - If no `merge` function is provided, skip the record entirely.
 *   - If no matching document exists, insert it.
 *
 * Returns counts of inserted / updated / skipped records.
 *
 * @param collection  The MongoDB collection to operate on.
 * @param records     The incoming records to import.
 * @param uniqueKey   The field name used as the uniqueness key (must be present
 *                    on every record and on every existing document).
 * @param merge       Optional.  Called with (existingDoc, incomingRecord) and
 *                    should return the fields to $set on the existing document.
 *                    Return an empty object `{}` to skip the update entirely.
 */
export async function deduplicateImport<T extends Record<string, unknown>>(
    collection: Collection<T>,
    records: T[],
    uniqueKey: keyof T,
    merge?: (existing: T, incoming: T) => Partial<T>,
): Promise<DeduplicateResult> {
    if (records.length === 0) return { inserted: 0, updated: 0, skipped: 0 }

    // Collect all unique key values from the incoming batch
    const incomingKeys = records
        .map(r => r[uniqueKey])
        .filter(v => v != null && v !== '')

    // Fetch all existing documents that match any incoming key in one query
    const existing = await collection
        .find({ [uniqueKey as string]: { $in: incomingKeys } } as Parameters<typeof collection.find>[0])
        .toArray()

    const existingByKey = new Map<unknown, T>()
    for (const doc of existing) {
        existingByKey.set(doc[uniqueKey as string], doc as T)
    }

    let inserted = 0
    let updated = 0
    let skipped = 0

    for (const record of records) {
        const keyVal = record[uniqueKey]
        const existingDoc = keyVal != null && keyVal !== ''
            ? existingByKey.get(keyVal)
            : undefined

        if (existingDoc) {
            if (merge) {
                const patch = merge(existingDoc, record)
                if (Object.keys(patch).length > 0) {
                    await collection.updateOne(
                        { [uniqueKey as string]: keyVal } as Parameters<typeof collection.updateOne>[0],
                        { $set: patch } as Parameters<typeof collection.updateOne>[1],
                    )
                    updated++
                } else {
                    skipped++
                }
            } else {
                skipped++
            }
        } else {
            await collection.insertOne(record as Parameters<typeof collection.insertOne>[0])
            inserted++
        }
    }

    return { inserted, updated, skipped }
}
