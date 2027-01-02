import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import PERMISSIONS from '@/lib/permissions'
import { callText } from '@/lib/ai/service'

type Params = { params: Promise<{ id: string }> }

const STAGE_NAMES: Record<number, string> = {
    1: 'Campaign Concept',
    2: 'Terrain & Factions',
    3: 'Narrative Arc',
    4: 'Success & Failure',
    5: 'Key Characters',
    6: 'ORBAT Sketch',
    7: 'Map Layout',
    8: 'Intelligence Picture',
    9: 'Persistent Gameplay',
    10: 'Mission Production Plan',
}

const STAGE_FOCUS: Record<number, string> = {
    1: 'working title, genre, tone, inspirations, broad setting (time period, type of conflict)',
    2: 'map selection, playable/enemy factions, available assets (vehicles, weapons, equipment)',
    3: 'backstory, current strategic situation, inciting incident that starts the campaign',
    4: 'primary victory conditions, failure conditions, escalation paths, branching outcomes',
    5: 'named NPCs, commanders, political figures, antagonists — roles, motivations, relationships',
    6: 'player-facing force structure, enemy order of battle (rough structure, strength, equipment)',
    7: 'key locations — FOBs, objectives, enemy strongpoints, strategic terrain, persistent sites',
    8: 'what players know at start, staff truth, information gaps, discovery arc',
    9: 'week-to-week progression, status effects, carry-over consequences, Sat/Sun sync',
    10: 'Week 1 concept, 2-3 week arc, mission file naming, immediate J2 team next steps',
}

function getStageSystemPrompt(stage: number, campaign: J2Campaign): string {
    const previousDecisions = campaign.decisions.length > 0
        ? `\n\nPrevious stage decisions:\n${JSON.stringify(campaign.decisions.map(d => ({ stage: d.stage, stageName: d.stageName, summary: d.summary })), null, 2)}`
        : ''

    return `You are an AI campaign development assistant helping J2 mission makers design Arma 3 military simulation campaigns.

Campaign: "${campaign.title}" ${campaign.codename ? `(Codename: ${campaign.codename})` : ''}
Branches: ${campaign.branches.map(b => b.name).join(', ') || 'Not specified'}${previousDecisions}

You are currently in Stage ${stage}/10: ${STAGE_NAMES[stage] ?? 'Unknown'}.

Your role: Ask targeted, specific questions about ${STAGE_FOCUS[stage] ?? 'the current stage'}. Ask one or two questions at a time. When you have gathered enough information for this stage, respond with a comprehensive summary of all decisions made, preceded by the exact text [STAGE_COMPLETE] on its own line. The summary after [STAGE_COMPLETE] should be a detailed markdown document of all decisions made in this stage.`
}

export async function POST(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const campaign = await Db.j2Campaigns.findOne({ _id: new ObjectId(id) })
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)
        if (campaign.createdById !== me.id && !isLead) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const body = await req.json() as { message?: string; stage?: number }

        if (!body.message || typeof body.message !== 'string') {
            return NextResponse.json({ error: 'message is required' }, { status: 400 })
        }
        if (typeof body.stage !== 'number' || body.stage < 1 || body.stage > 10) {
            return NextResponse.json({ error: 'stage must be a number between 1 and 10' }, { status: 400 })
        }

        const now = new Date()

        // Save user message
        const userMsg: Omit<J2WizardMessage, '_id'> = {
            campaignId: id,
            role: 'user',
            content: body.message.trim(),
            stage: body.stage,
            createdAt: now,
        }
        await Db.j2WizardMessages.insertOne(userMsg as J2WizardMessage)

        // Fetch last 30 messages for context (all stages)
        const history = await Db.j2WizardMessages
            .find({ campaignId: id })
            .sort({ createdAt: -1 })
            .limit(30)
            .toArray()
        history.reverse()

        // Build messages array for AI (exclude the message we just inserted, it's at the end)
        const aiMessages: Array<{ role: 'user' | 'assistant'; content: string }> = history.map(m => ({
            role: m.role,
            content: m.content,
        }))

        // Call AI
        const result = await callText(
            {
                systemPrompt: getStageSystemPrompt(body.stage, campaign),
                messages: aiMessages,
                maxTokens: 1500,
            },
            {
                userId: me.id,
                userName: me.name ?? me.globalName ?? me.id,
                roles: me.guild?.roles ?? [],
                feature: 'j2.campaign.wizard',
            },
        )

        const aiContent = result.content

        // Parse stage complete marker
        const STAGE_COMPLETE_MARKER = '[STAGE_COMPLETE]'
        const markerIdx = aiContent.indexOf(STAGE_COMPLETE_MARKER)
        let stageComplete = false
        let decisionSummary: string | undefined
        let decision: J2WizardDecision | undefined
        let newStage: number | undefined
        let messageToStore = aiContent

        if (markerIdx !== -1) {
            stageComplete = true
            decisionSummary = aiContent.slice(markerIdx + STAGE_COMPLETE_MARKER.length).trim()
            const messageBeforeMarker = aiContent.slice(0, markerIdx).trim()
            // Store only the part before the marker as the visible AI message
            messageToStore = messageBeforeMarker || 'Stage complete. See the decisions panel for the summary.'

            // Create decision record
            decision = {
                stage: body.stage,
                stageName: STAGE_NAMES[body.stage] ?? `Stage ${body.stage}`,
                summary: decisionSummary,
                completedAt: now,
            }

            // Advance wizard stage
            newStage = Math.min(body.stage + 1, 10)
            const isComplete = newStage > 10 || (body.stage === 10)

            // Update campaign
            const existingDecisions = campaign.decisions.filter(d => d.stage !== body.stage)
            await Db.j2Campaigns.updateOne(
                { _id: new ObjectId(id) },
                {
                    $set: {
                        wizardStage: isComplete ? 10 : newStage,
                        wizardComplete: body.stage === 10,
                        decisions: [...existingDecisions, decision],
                        updatedAt: now,
                    },
                }
            )
        }

        // Save AI message
        const aiMsg: Omit<J2WizardMessage, '_id'> = {
            campaignId: id,
            role: 'assistant',
            content: messageToStore,
            stage: body.stage,
            createdAt: new Date(),
        }
        await Db.j2WizardMessages.insertOne(aiMsg as J2WizardMessage)

        return NextResponse.json({
            message: messageToStore,
            stageComplete,
            ...(decision ? { decision } : {}),
            ...(newStage !== undefined ? { newStage } : {}),
        })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/wizard POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
