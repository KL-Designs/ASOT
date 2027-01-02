import { NextResponse } from 'next/server'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/discord-roles — fetch the list of Discord guild roles (J4 only).
 * Returns roles sourced from the synced `roles` collection.
 * Used by the form builder role picker.
 */
export async function GET() {
    let me: User
    try { me = await client.fetchMe() } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const roles = await Db.roles
        .find({ name: { $ne: '@everyone' } })
        .sort({ name: 1 })
        .project({ _id: 0, id: 1, name: 1, color: 1 })
        .toArray()

    return NextResponse.json(roles)
}
