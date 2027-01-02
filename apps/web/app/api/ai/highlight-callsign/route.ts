import { NextResponse } from 'next/server'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import { callText } from '@/lib/ai/service'

/**
 * POST /api/ai/highlight-callsign
 *
 * Given a section of operation orders and the viewer's ORBAT callsign,
 * identifies phrases that directly reference or task that callsign.
 * Used by SectionEditor in read-only staff_orders pages.
 *
 * Body: { content: string; callsign: string }
 * Returns: { relevantPhrases: string[] }
 */
export async function POST(req: Request) {
    try {
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.ai.use)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        const body = await req.json() as { content?: string; callsign?: string }
        if (!body.content || !body.callsign) {
            return NextResponse.json({ error: 'content and callsign are required' }, { status: 400 })
        }
        if (body.content.length > 20000) {
            return NextResponse.json({ error: 'content too large' }, { status: 400 })
        }

        const systemPrompt = `You are a military orders analyst. Given a section of operation orders and a specific callsign, identify phrases or sentences that directly task, reference, or involve that callsign specifically. Include only text that explicitly names or tasks this callsign — not generic instructions that apply to all units. Return a JSON array of exact phrase strings from the text, no other output. If nothing is relevant, return an empty array.`

        const result = await callText(
            {
                systemPrompt,
                messages: [
                    {
                        role: 'user',
                        content: `Callsign: ${body.callsign}\n\nOrders section:\n${body.content}\n\nReturn a JSON array of relevant phrases exactly as they appear in the text.`,
                    },
                ],
                maxTokens: 512,
            },
            {
                userId:   me.id,
                userName: me.name ?? me.globalName ?? me.id,
                roles:    me.guild?.roles ?? [],
                feature:  'operations.highlight',
            }
        )

        // Parse the JSON array from the AI response
        let relevantPhrases: string[] = []
        try {
            const text = result.content.trim()
            // Strip markdown code fences if present
            const jsonStr = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
            const parsed = JSON.parse(jsonStr)
            if (Array.isArray(parsed)) {
                relevantPhrases = parsed.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            }
        } catch {
            // If parsing fails, return empty — non-fatal
        }

        return NextResponse.json({ relevantPhrases })
    } catch (err) {
        console.error('[api/ai/highlight-callsign POST]', err)
        return NextResponse.json({ error: 'Server error' }, { status: 500 })
    }
}
