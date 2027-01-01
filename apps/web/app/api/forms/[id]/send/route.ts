import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'
import { createNotification } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

function parseId(id: string) {
    try { return new ObjectId(id) } catch { return null }
}

interface Ctx { params: Promise<{ id: string }> }

/**
 * POST /api/forms/[id]/send — send form to targeted members (J4 only).
 * Creates website notifications for all targeted members and, if Discord
 * channel is enabled, records a task for follow-up reminders.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
    const { id } = await params
    const oid = parseId(id)
    if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    let me: User
    try { me = await client.fetchMe() } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const form = await Db.forms.findOne({ _id: oid })
    if (!form) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // Resolve target members
    let members: { id: string }[]
    if (form.targetAudience === 'specific_roles' && form.targetRoles && form.targetRoles.length > 0) {
        members = await Db.users
            .find(
                { 'guild.roles': { $in: form.targetRoles }, discharged: { $exists: false }, isSkeletonAccount: { $ne: true } },
                { projection: { id: 1 } },
            )
            .toArray()
    } else {
        // all_members — anyone with a member role (non-discharged, non-skeleton)
        members = await Db.users
            .find(
                { discharged: { $exists: false }, isSkeletonAccount: { $ne: true }, id: { $exists: true, $ne: '' } },
                { projection: { id: 1 } },
            )
            .toArray()
    }

    const actionUrl = `/forms/${id}`
    const senderName = me.guild?.nickname || me.globalName || me.username || 'J4 Administration'

    // Send website notifications to all targeted members
    let notified = 0
    for (const member of members) {
        if (!member.id) continue
        await createNotification({
            userId: member.id,
            type: 'form_assigned',
            title: `Form: ${form.title}`,
            body: `${senderName} has sent you a form to complete.`,
            actionUrl,
            relatedId: id,
        })
        notified++
    }

    // Schedule reminder tasks if enabled
    if (form.reminders.enabled && form.reminders.maxReminders > 0) {
        const firstReminderDate = new Date()
        firstReminderDate.setDate(firstReminderDate.getDate() + form.reminders.intervalDays)

        await Db.tasks.insertOne({
            title: `Form reminder: ${form.title}`,
            description: `Send reminders for form "${form.title}" to members who haven't responded. Form ID: ${id}`,
            assignedBy: me.id,
            assignedByName: senderName,
            assignedRole: 'J4 - Administration',
            type: 'manual',
            department: 'j4',
            status: 'pending',
            dueDate: firstReminderDate,
            reminderDateTime: firstReminderDate,
            createdAt: new Date(),
            actionUrl,
            relatedId: id,
        } as Task)
    }

    return NextResponse.json({ ok: true, notified })
}
