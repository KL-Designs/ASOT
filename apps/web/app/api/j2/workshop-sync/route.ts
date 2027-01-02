import { NextResponse } from 'next/server'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import { hasDepartmentPermission } from '@/lib/orbat/hasDepartmentPermission'

/**
 * POST /api/j2/workshop-sync
 *
 * Browser-callable version of the workshop sync for J2 leads — authenticates
 * via Discord session cookie (same pattern as all other J2 routes) rather than
 * the CRON_SECRET bearer token used by the cron route.
 *
 * Returns: `{ updated: number }`
 */

interface SteamFileDetails {
    publishedfileid: string
    title: string
    preview_url: string
    creator: string
    result: number
}

async function fetchSteamBatch(ids: string[]): Promise<SteamFileDetails[]> {
    const form = new URLSearchParams()
    form.set('itemcount', String(ids.length))
    ids.forEach((id, i) => form.set(`publishedfileids[${i}]`, id))

    const res = await fetch(
        'https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/',
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: form.toString(),
            signal: AbortSignal.timeout(15_000),
        },
    )
    if (!res.ok) throw new Error(`Steam API HTTP ${res.status}`)
    const json = await res.json() as {
        response?: { publishedfiledetails?: SteamFileDetails[] }
    }
    return json?.response?.publishedfiledetails ?? []
}

/** Chunk an array into pages of at most `size`. */
function chunks<T>(arr: T[], size: number): T[][] {
    const out: T[][] = []
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
    return out
}

export async function POST() {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const isLead = await hasDepartmentPermission(me, 'j2', 'departmentLeads.j2')
    if (!isLead) return NextResponse.json({ error: 'Forbidden — J2 lead permission required' }, { status: 403 })

    const now = new Date()
    let updated = 0

    // ── Sync J2 Mods ─────────────────────────────────────────────────────────

    const mods = await Db.j2Mods
        .find({ workshopId: { $exists: true, $ne: '' } }, { projection: { _id: 1, workshopId: 1 } })
        .toArray()

    for (const batch of chunks(mods, 100)) {
        const ids = batch.map(m => m.workshopId as string)
        let details: SteamFileDetails[]
        try {
            details = await fetchSteamBatch(ids)
        } catch (e) {
            console.error('[j2/workshop-sync] Steam batch error (mods):', (e as Error).message)
            continue
        }

        for (const detail of details) {
            if (detail.result !== 1) continue
            const mod = batch.find(m => m.workshopId === detail.publishedfileid)
            if (!mod) continue
            await Db.j2Mods.updateOne(
                { _id: mod._id },
                {
                    $set: {
                        thumbnailUrl: detail.preview_url || '',
                        author: detail.creator || '',
                        lastWorkshopSync: now,
                    },
                },
            )
            updated++
        }
    }

    // ── Sync J2 Compositions ─────────────────────────────────────────────────

    const compositions = await Db.j2Compositions
        .find({ workshopId: { $exists: true, $ne: '' } }, { projection: { _id: 1, workshopId: 1 } })
        .toArray()

    for (const batch of chunks(compositions, 100)) {
        const ids = batch.map(c => c.workshopId as string)
        let details: SteamFileDetails[]
        try {
            details = await fetchSteamBatch(ids)
        } catch (e) {
            console.error('[j2/workshop-sync] Steam batch error (compositions):', (e as Error).message)
            continue
        }

        for (const detail of details) {
            if (detail.result !== 1) continue
            const comp = batch.find(c => c.workshopId === detail.publishedfileid)
            if (!comp) continue
            await Db.j2Compositions.updateOne(
                { _id: comp._id },
                {
                    $set: {
                        thumbnailUrl: detail.preview_url || '',
                        lastWorkshopSync: now,
                    },
                },
            )
            updated++
        }
    }

    console.log(`[j2/workshop-sync] updated=${updated}`)
    return NextResponse.json({ updated })
}
