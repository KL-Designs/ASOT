import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

/**
 * `/api/j2/mods/[id]`
 *
 *  - `PATCH` — update a mod (J2 members).
 *  - `DELETE` — delete a mod (J2 leads only).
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

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const who = await access()
    if ('error' in who) return who.error

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const body = await req.json().catch(() => ({}))

    const $set: Partial<J2Mod> = { updatedAt: new Date(), updatedBy: who.me.id }
    if (typeof body.name === 'string' && body.name.trim()) $set.name = body.name.trim()
    if (typeof body.workshopUrl === 'string') $set.workshopUrl = body.workshopUrl.trim()
    if (typeof body.thumbnailUrl === 'string') $set.thumbnailUrl = body.thumbnailUrl.trim()
    if (typeof body.workshopId === 'string') $set.workshopId = body.workshopId.trim()
    if (typeof body.author === 'string') $set.author = body.author.trim()
    if (Array.isArray(body.pros)) $set.pros = body.pros.map(String).filter(Boolean)
    if (Array.isArray(body.cons)) $set.cons = body.cons.map(String).filter(Boolean)
    if (typeof body.notes === 'string') $set.notes = body.notes.trim()
    if (Array.isArray(body.flags)) $set.flags = body.flags.map(String).filter(Boolean)
    if (Array.isArray(body.modTypes)) $set.modTypes = body.modTypes.map(String).filter(Boolean)
    if ('lastUsed' in body) $set.lastUsed = body.lastUsed ? new Date(body.lastUsed) : null

    const result = await Db.j2Mods.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set },
        { returnDocument: 'after' },
    )
    if (!result) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    logAction({
        action: 'j2.mod.update', category: 'system', department: 'j2',
        performedBy: who.me.id, performedByName: who.me.guild?.displayName || who.me.username || who.me.id,
        entityType: 'j2_mod', entityId: id, target: result.name,
        details: {},
    }).catch(console.error)

    return NextResponse.json(result)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const who = await access()
    if ('error' in who) return who.error
    if (!who.isLead) return NextResponse.json({ error: 'Only J2 leads can delete mods.' }, { status: 403 })

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const mod = await Db.j2Mods.findOneAndDelete({ _id: new ObjectId(id) })
    if (!mod) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    logAction({
        action: 'j2.mod.delete', category: 'system', department: 'j2',
        performedBy: who.me.id, performedByName: who.me.guild?.displayName || who.me.username || who.me.id,
        entityType: 'j2_mod', entityId: id, target: mod.name,
        details: {},
    }).catch(console.error)

    return NextResponse.json({ ok: true })
}
