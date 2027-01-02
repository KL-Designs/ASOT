import { NextResponse } from 'next/server'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

/**
 * `/api/j2/acronyms`
 *
 * - `GET`  — list all acronyms; any J2 member
 * - `POST` — create a new acronym; J2 lead only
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

export async function GET() {
    const who = await access()
    if ('error' in who) return who.error

    const acronyms = await Db.j2Acronyms
        .find({})
        .sort({ approved: -1, abbreviation: 1 })
        .toArray()

    return NextResponse.json(acronyms)
}

export async function POST(req: Request) {
    const who = await access()
    if ('error' in who) return who.error
    if (!who.isLead) return NextResponse.json({ error: 'Forbidden — J2 lead required' }, { status: 403 })

    const body = await req.json() as { abbreviation?: string; expansion?: string }
    if (!body.abbreviation?.trim() || !body.expansion?.trim()) {
        return NextResponse.json({ error: 'abbreviation and expansion are required' }, { status: 400 })
    }

    const now = new Date()
    const doc: Omit<J2Acronym, '_id'> = {
        abbreviation: body.abbreviation.trim(),
        expansion: body.expansion.trim(),
        approved: true,
        createdAt: now,
    }

    const result = await Db.j2Acronyms.insertOne(doc as J2Acronym)

    await logAction({
        action: 'j2.acronym.create',
        category: 'system',
        performedBy: who.me.id,
        performedByName: who.me.name ?? who.me.globalName ?? who.me.id,
        department: 'j2',
        entityType: 'j2_acronym',
        entityId: result.insertedId.toString(),
        after: doc,
    })

    return NextResponse.json({ _id: result.insertedId, ...doc })
}
