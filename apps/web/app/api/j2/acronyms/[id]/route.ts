import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

/**
 * `/api/j2/acronyms/[id]`
 *
 * - `PATCH`  — update (approve, edit); J2 lead only
 * - `DELETE` — delete; J2 lead only
 */

async function access() {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
    const isJ4 = client.hasRoles(me, PERMISSIONS.departments.j4)
    const isJ2 = isJ4 || client.hasRoles(me, PERMISSIONS.departments.j2)
    if (!isJ2) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
    const isLead = isJ4 || await hasPermission(me, 'departmentLeads.j2')
    if (!isLead) return { error: NextResponse.json({ error: 'Forbidden — J2 lead required' }, { status: 403 }) }
    return { me }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const who = await access()
    if ('error' in who) return who.error

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const body = await req.json() as Partial<Pick<J2Acronym, 'abbreviation' | 'expansion' | 'approved'>>

    const $set: Record<string, unknown> = {}
    if (body.abbreviation !== undefined) $set.abbreviation = body.abbreviation.trim()
    if (body.expansion !== undefined) $set.expansion = body.expansion.trim()
    if (body.approved !== undefined) $set.approved = Boolean(body.approved)

    if (Object.keys($set).length === 0) {
        return NextResponse.json({ error: 'No fields to update' }, { status: 400 })
    }

    const result = await Db.j2Acronyms.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set },
        { returnDocument: 'after' },
    )
    if (!result) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    await logAction({
        action: 'j2.acronym.update',
        category: 'system',
        performedBy: who.me.id,
        performedByName: who.me.name ?? who.me.globalName ?? who.me.id,
        department: 'j2',
        entityType: 'j2_acronym',
        entityId: id,
        after: $set,
    })

    return NextResponse.json(result)
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const who = await access()
    if ('error' in who) return who.error

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const result = await Db.j2Acronyms.findOneAndDelete({ _id: new ObjectId(id) })
    if (!result) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    await logAction({
        action: 'j2.acronym.delete',
        category: 'system',
        performedBy: who.me.id,
        performedByName: who.me.name ?? who.me.globalName ?? who.me.id,
        department: 'j2',
        entityType: 'j2_acronym',
        entityId: id,
    })

    return NextResponse.json({ ok: true })
}
