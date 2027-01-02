import { NextResponse } from 'next/server'
import client from '@/lib/discord'
import { callText } from '@/lib/ai/service'

export async function POST(req: Request) {
    try {
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const body = await req.json() as { content?: string; format?: string }

        if (!body.content || typeof body.content !== 'string') {
            return NextResponse.json({ error: 'content is required' }, { status: 400 })
        }

        const format = body.format === 'dot_points' ? 'dot_points' : 'paragraphs'
        const formatInstruction = format === 'dot_points'
            ? 'Format the summary as concise dot points (use a dash "-" at the start of each point).'
            : 'Format the summary as concise paragraphs.'

        const result = await callText(
            {
                systemPrompt: 'You are a military operations assistant. Summarise the following orders text. Be concise and accurate. Output only the summary in the requested format.',
                messages: [
                    {
                        role: 'user',
                        content: `${formatInstruction}\n\n${body.content}`,
                    },
                ],
                maxTokens: 512,
            },
            {
                userId: me.id,
                userName: me.name ?? me.globalName ?? me.id,
                roles: me.guild?.roles ?? [],
                feature: 'operations.summarise',
            },
        )

        return NextResponse.json({ summary: result.content })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/ai/summarise POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
