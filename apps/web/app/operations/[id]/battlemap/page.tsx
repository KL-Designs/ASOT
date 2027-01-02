import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import BattleMapPanel from './BattleMapPanel'

export default async function BattleMapPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    await connection()

    const me = await client.fetchMe().catch(() => null)
    if (!me) redirect(`/operations/${id}`)
    if (!client.hasRoles(me, PERMISSIONS.departments.j2)) redirect(`/operations/${id}`)

    if (!ObjectId.isValid(id)) redirect('/operations')
    const operationId = new ObjectId(id)

    const operation = await Db.operations.findOne(
        { _id: operationId },
        { projection: { title: 1, campaignId: 1, themeColor: 1 } },
    ).catch(() => null)

    if (!operation || !operation.campaignId) redirect(`/operations/${id}`)

    const campaign = await Db.operationCampaigns
        .findOne({ _id: operation.campaignId, isDeleted: { $ne: true } }, { projection: { name: 1 } })
        .catch(() => null)

    const snapshots = await Db.j2BattleMapSnapshots
        .find({ campaignId: operation.campaignId.toString() })
        .sort({ createdAt: -1 })
        .toArray()
        .catch(() => [])

    const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)

    return (
        <BattleMapPanel
            operationId={id}
            campaignId={operation.campaignId.toString()}
            campaignName={campaign?.name ?? 'Unknown Campaign'}
            operationTitle={operation.title}
            themeColor={operation.themeColor}
            initialSnapshots={JSON.parse(JSON.stringify(snapshots))}
            meId={me.id}
            meName={me.name ?? me.globalName ?? me.id}
            isLead={isLead}
        />
    )
}
