import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

/**
 * `/api/j2/compositions/[id]`
 *
 *  - `PATCH`  — update a composition (J2 members).
 *  - `DELETE` — delete a composition (J2 leads only).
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

    const $set: Partial<J2Composition> = { updatedAt: new Date(), updatedBy: who.me.id }
    if (typeof body.name === 'string' && body.name.trim()) $set.name = body.name.trim()
    if (typeof body.workshopUrl === 'string') $set.workshopUrl = body.workshopUrl.trim()
    if (typeof body.workshopId === 'string') $set.workshopId = body.workshopId.trim()
    if (typeof body.thumbnailUrl === 'string') $set.thumbnailUrl = body.thumbnailUrl.trim()
    if (typeof body.author === 'string' && body.author.trim()) $set.author = body.author.trim()
    if (typeof body.description === 'string') $set.description = body.description.trim()

    const result = await Db.j2Compositions.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set },
        { returnDocument: 'after' },
    )
    if (!result) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    logAction({
        action: 'j2.composition.update', category: 'system', department: 'j2',
        performedBy: who.me.id, performedByName: who.me.guild?.displayName || who.me.username || who.me.id,
        entityType: 'j2_composition', entityId: id, target: result.name,
        details: {},
    }).catch(console.error)

    return NextResponse.json(result)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const who = await access()
    if ('error' in who) return who.error
    if (!who.isLead) return NextResponse.json({ error: 'Only J2 leads can delete compositions.' }, { status: 403 })

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const composition = await Db.j2Compositions.findOneAndDelete({ _id: new ObjectId(id) })
    if (!composition) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    logAction({
        action: 'j2.composition.delete', category: 'system', department: 'j2',
        performedBy: who.me.id, performedByName: who.me.guild?.displayName || who.me.username || who.me.id,
        entityType: 'j2_composition', entityId: id, target: composition.name,
        details: {},
    }).catch(console.error)

    return NextResponse.json({ ok: true })
}
