import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

/**
 * `/api/j2/mods` — the J2 Mod Database (rows 344/345).
 *
 *  - `GET`            — list all mods; supports `?search=` for name/pros/cons/notes.
 *  - `POST { ... }`   — create a new mod entry (J2 members). If `workshopUrl`
 *                       is a Steam Workshop URL the handler attempts to fetch
 *                       the page and extract the mod name and preview image.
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

/** Attempt to pull mod name and preview image from a Steam Workshop item page. */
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
                { pros: { $regex: search, $options: 'i' } },
                { cons: { $regex: search, $options: 'i' } },
                { notes: { $regex: search, $options: 'i' } },
            ],
        }
        : {}

    const mods = await Db.j2Mods.find(filter).sort({ addedAt: -1 }).toArray()
    return NextResponse.json({ isLead: who.isLead, mods })
}

export async function POST(req: NextRequest) {
    const who = await access()
    if ('error' in who) return who.error

    const body = await req.json().catch(() => ({}))
    const { workshopUrl, pros, cons, notes, flags, lastUsed, workshopId, author, modTypes } = body
    let { name, thumbnailUrl } = body

    if (typeof name !== 'string' || !name.trim()) {
        // Attempt auto-fill from Workshop URL before failing
        if (typeof workshopUrl === 'string' && workshopUrl.includes('steamcommunity.com')) {
            const meta = await fetchWorkshopMeta(workshopUrl)
            if (!meta.name) return NextResponse.json({ error: 'name is required' }, { status: 400 })
            name = meta.name
            thumbnailUrl = thumbnailUrl || meta.thumbnailUrl || ''
        } else {
            return NextResponse.json({ error: 'name is required' }, { status: 400 })
        }
    } else if (typeof workshopUrl === 'string' && workshopUrl.includes('steamcommunity.com') && !thumbnailUrl) {
        // Name was provided but no thumbnail — try to fill thumbnail
        const meta = await fetchWorkshopMeta(workshopUrl)
        thumbnailUrl = meta.thumbnailUrl || ''
    }

    const now = new Date()
    const userId = who.me.id

    const mod: J2Mod = {
        _id: new ObjectId(),
        workshopUrl: typeof workshopUrl === 'string' ? workshopUrl.trim() : '',
        name: name.trim(),
        thumbnailUrl: typeof thumbnailUrl === 'string' ? thumbnailUrl.trim() : '',
        ...(typeof workshopId === 'string' && workshopId.trim() ? { workshopId: workshopId.trim() } : {}),
        ...(typeof author === 'string' && author.trim() ? { author: author.trim() } : {}),
        pros: Array.isArray(pros) ? pros.map(String).filter(Boolean) : [],
        cons: Array.isArray(cons) ? cons.map(String).filter(Boolean) : [],
        notes: typeof notes === 'string' ? notes.trim() : '',
        flags: Array.isArray(flags) ? flags.map(String).filter(Boolean) : [],
        ...(Array.isArray(modTypes) && modTypes.length > 0 ? { modTypes: modTypes.map(String).filter(Boolean) } : {}),
        lastUsed: lastUsed ? new Date(lastUsed) : null,
        addedBy: userId,
        addedAt: now,
        updatedAt: now,
        updatedBy: userId,
    }

    await Db.j2Mods.insertOne(mod)

    logAction({
        action: 'j2.mod.create', category: 'system', department: 'j2',
        performedBy: who.me.id, performedByName: who.me.guild?.displayName || who.me.username || who.me.id,
        entityType: 'j2_mod', entityId: String(mod._id), target: mod.name,
        details: { flags: mod.flags },
    }).catch(console.error)

    return NextResponse.json(mod, { status: 201 })
}
