import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'
import { hasPermission } from '@/lib/orbat/hasPermission'
import { logAction } from '@/lib/logAction'

// PATCH /api/j1/applications/[id]/undo-reject
// Restores a rejected application back to pending status.
// Auth: J1 lead or J4 only.
export async function PATCH(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    let me: User
    try {
        me = await client.fetchMe()
    } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Must be J1 department member first
    if (!client.hasRoles(me, PERMISSIONS.departments.j1)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const isJ1Lead = await hasPermission(me, 'departmentLeads.j1')
    const isJ4 = client.hasRoles(me, PERMISSIONS.departments.j4)

    if (!isJ1Lead && !isJ4) {
        return NextResponse.json({ error: 'Forbidden — J1 lead or J4 only' }, { status: 403 })
    }

    const { id } = await params

    let objectId: ObjectId
    try {
        objectId = new ObjectId(id)
    } catch {
        return NextResponse.json({ error: 'Invalid application ID.' }, { status: 400 })
    }

    const app = await Db.j1Applications.findOne({ _id: objectId })
    if (!app) {
        return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
    }

    if (app.status !== 'rejected') {
        return NextResponse.json({ error: 'Application is not in rejected state.' }, { status: 409 })
    }

    const displayName = me.guild?.nickname || me.globalName || me.username || 'Unknown'

    await Db.j1Applications.updateOne(
        { _id: objectId },
        {
            $set: { status: 'pending' },
            $unset: { reviewedAt: '', reviewedBy: '' },
        },
    )

    await logAction({
        action: 'j1_application_undo_reject',
        category: 'member',
        performedBy: me.id,
        performedByName: displayName,
        department: 'J1',
        entityType: 'j1_application',
        entityId: id,
        target: app.inGameName?.trim() || app.discordUsername,
        details: { applicant: app.discordUsername, restoredFrom: 'rejected', restoredTo: 'pending' },
    }).catch(() => null)

    const updated = await Db.j1Applications.findOne({ _id: objectId })
    return NextResponse.json({ application: updated })
}
