import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

/**
 * `/api/j2/compositions` — the J2 Eden Compositions database (rows 344/345).
 *
 *  - `GET`            — list all compositions; supports `?search=` for name/author/description.
 *  - `POST { ... }`   — create a new composition entry (J2 members). If `workshopUrl`
 *                       is a Steam Workshop URL the handler attempts to fetch
 *                       the page and extract the composition name and preview image.
 */

async function access() {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
    const isJ4 = client.hasRoles(me, PERMISSIONS.departments.j4)
    const isJ2 = isJ4 || client.hasRoles(me, PERMISSIONS.departments.j2)
    if (!isJ2) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    const isLead = isJ4 || await hasPermission(me, 'departmentLeads.j2')
    return { me, isLead }
}

/** Attempt to pull item name and preview image from a Steam Workshop item page. */
async function fetchWorkshopMeta(url: string): Promise<{ name?: string; thumbnailUrl?: string }> {
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
        if (!res.ok) return {}
        const html = await res.text()
        const nameMatch = html.match(/<div class="workshopItemTitle[^"]*">([^<]+)<\/div>/)
        const imgMatch = html.match(/<img[^>]+class="workshopItemPreviewImage[^"]*"[^>]+src="([^"]+)"/)
        return {
            name: nameMatch?.[1]?.trim(),
            thumbnailUrl: imgMatch?.[1]?.trim(),
        }
    } catch {
        return {}
    }
}

export async function GET(req: NextRequest) {
    const who = await access()
    if ('error' in who) return who.error

    const search = req.nextUrl.searchParams.get('search')?.trim()

    const filter = search
        ? {
            $or: [
                { name: { $regex: search, $options: 'i' } },
                { author: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
            ],
        }
        : {}

    const compositions = await Db.j2Compositions.find(filter).sort({ addedAt: -1 }).toArray()
    return NextResponse.json({ isLead: who.isLead, compositions })
}

export async function POST(req: NextRequest) {
    const who = await access()
    if ('error' in who) return who.error

    const body = await req.json().catch(() => ({}))
    const { workshopUrl, workshopId, author, description, tags } = body
    let { name, thumbnailUrl } = body

    if (typeof name !== 'string' || !name.trim()) {
        if (typeof workshopUrl === 'string' && workshopUrl.includes('steamcommunity.com')) {
            const meta = await fetchWorkshopMeta(workshopUrl)
            if (!meta.name) return NextResponse.json({ error: 'name is required' }, { status: 400 })
            name = meta.name
            thumbnailUrl = thumbnailUrl || meta.thumbnailUrl || ''
        } else {
            return NextResponse.json({ error: 'name is required' }, { status: 400 })
        }
    } else if (typeof workshopUrl === 'string' && workshopUrl.includes('steamcommunity.com') && !thumbnailUrl) {
        const meta = await fetchWorkshopMeta(workshopUrl)
        thumbnailUrl = meta.thumbnailUrl || ''
    }

    if (typeof author !== 'string' || !author.trim()) {
        return NextResponse.json({ error: 'author is required' }, { status: 400 })
    }

    const now = new Date()
    const userId = who.me.id

    const composition: J2Composition = {
        _id: new ObjectId(),
        workshopUrl: typeof workshopUrl === 'string' ? workshopUrl.trim() : '',
        ...(typeof workshopId === 'string' && workshopId.trim() ? { workshopId: workshopId.trim() } : {}),
        name: name.trim(),
        author: author.trim(),
        thumbnailUrl: typeof thumbnailUrl === 'string' ? thumbnailUrl.trim() : '',
        description: typeof description === 'string' ? description.trim() : '',
        ...(Array.isArray(tags) && tags.length > 0 ? { tags: tags.map(String).filter(Boolean) } : {}),
        addedBy: userId,
        addedAt: now,
        updatedAt: now,
        updatedBy: userId,
    }

    await Db.j2Compositions.insertOne(composition)

    logAction({
        action: 'j2.composition.create', category: 'system', department: 'j2',
        performedBy: who.me.id, performedByName: who.me.guild?.displayName || who.me.username || who.me.id,
        entityType: 'j2_composition', entityId: String(composition._id), target: composition.name,
        details: {},
    }).catch(console.error)

    return NextResponse.json(composition, { status: 201 })
}
