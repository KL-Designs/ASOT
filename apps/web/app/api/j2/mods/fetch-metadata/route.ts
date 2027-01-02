import { NextRequest, NextResponse } from 'next/server'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'

/**
 * `POST /api/j2/mods/fetch-metadata`
 *
 * Fetches Steam Workshop metadata for one or more items without creating a
 * database record — used by the import modal to preview before saving.
 *
 * Body: `{ url: string }` for a single URL, or `{ ids: string[] }` for a
 * batch lookup (HTML import path).
 *
 * Returns: `{ name, thumbnailUrl, workshopUrl, workshopId, author }` for a
 * single item, or `{ items: [...] }` for a batch.
 */

async function access() {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
    const isJ4 = client.hasRoles(me, PERMISSIONS.departments.j4)
    const isJ2 = isJ4 || client.hasRoles(me, PERMISSIONS.departments.j2)
    if (!isJ2) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    return { me }
}

const STEAM_MOD_CATEGORIES = new Set([
    'animation', 'boat', 'campaign', 'character', 'editor extension', 'equipment',
    'helicopter', 'mechanics', 'plane', 'sound', 'structure', 'terrain',
    'tracked', 'weapon', 'wheeled',
])

interface SteamFileDetails {
    publishedfileid: string
    title: string
    preview_url: string
    creator: string
    file_url: string
    short_description: string
    result: number
    tags?: { tag: string }[]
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
            signal: AbortSignal.timeout(10_000),
        },
    )
    if (!res.ok) throw new Error(`Steam API HTTP ${res.status}`)
    const json = await res.json() as {
        response?: { publishedfiledetails?: SteamFileDetails[] }
    }
    return json?.response?.publishedfiledetails ?? []
}

function extractWorkshopId(url: string): string | null {
    try {
        const u = new URL(url)
        return u.searchParams.get('id')
    } catch {
        return null
    }
}

function mapItem(detail: SteamFileDetails) {
    const id = detail.publishedfileid
    const rawTags = (detail.tags ?? []).map(t => t.tag)
    const modTypes = rawTags.filter(t => STEAM_MOD_CATEGORIES.has(t.toLowerCase()))
    return {
        workshopId: id,
        name: detail.title || '',
        thumbnailUrl: detail.preview_url || '',
        workshopUrl: `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`,
        author: detail.creator || '',
        modTypes,
        tags: rawTags,
    }
}

export async function POST(req: NextRequest) {
    const who = await access()
    if ('error' in who) return who.error

    const body = await req.json().catch(() => ({})) as { url?: string; ids?: string[] }

    // Batch path — array of IDs from HTML parse
    if (Array.isArray(body.ids) && body.ids.length > 0) {
        const ids = body.ids.slice(0, 100).map(String).filter(Boolean)
        try {
            const details = await fetchSteamBatch(ids)
            const items = details
                .filter(d => d.result === 1)
                .map(mapItem)
            return NextResponse.json({ items })
        } catch (e) {
            const msg = e instanceof Error ? e.message : 'Steam API error'
            return NextResponse.json({ error: msg }, { status: 502 })
        }
    }

    // Single URL path
    if (typeof body.url !== 'string' || !body.url.trim()) {
        return NextResponse.json({ error: 'url or ids is required' }, { status: 400 })
    }

    const id = extractWorkshopId(body.url.trim())
    if (!id) {
        return NextResponse.json({ error: 'Could not extract a Workshop item ID from that URL.' }, { status: 400 })
    }

    try {
        const details = await fetchSteamBatch([id])
        const detail = details[0]
        if (!detail || detail.result !== 1) {
            return NextResponse.json({ error: 'Steam could not find that Workshop item.' }, { status: 404 })
        }
        return NextResponse.json(mapItem(detail))
    } catch (e) {
        const msg = e instanceof Error ? e.message : 'Steam API error'
        return NextResponse.json({ error: msg }, { status: 502 })
    }
}
