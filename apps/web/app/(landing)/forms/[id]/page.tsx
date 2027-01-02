import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import FormPageClient from './FormPageClient'

interface Props {
    params: Promise<{ id: string }>
}

export default async function FormPage({ params }: Props) {
    await connection()
    const { id } = await params

    let oid: ObjectId
    try { oid = new ObjectId(id) } catch { redirect('/') }

    const form = await Db.forms.findOne({ _id: oid })
    if (!form) redirect('/')

    const me = await client.fetchMe().catch(() => null)

    // If not anonymous and no user, redirect to login
    if (!form.allowAnonymous && !me) {
        redirect(`/login?redirect=/forms/${id}`)
    }

    // Check for existing response (authenticated users)
    let alreadySubmitted = false
    if (me) {
        const existing = await Db.formResponses.findOne({ formId: id, respondentId: me.id })
        alreadySubmitted = !!existing
    }

    const respondentName = me
        ? (me.guild?.nickname || me.globalName || me.username || undefined)
        : undefined

    // Normalise to pages structure (backward compat: old docs have a flat `questions` array)
    const pages: FormPage[] = form.pages ?? (
        form.questions
            ? [{ id: 'page_1', title: undefined, questions: form.questions }]
            : [{ id: 'page_1', title: undefined, questions: [] }]
    )

    return (
        <FormPageClient
            formId={id}
            title={form.title}
            description={form.description}
            pages={pages}
            open={form.open}
            allowAnonymous={form.allowAnonymous}
            resultsPublic={form.resultsPublic}
            alreadySubmitted={alreadySubmitted}
            isLoggedIn={!!me}
            respondentName={respondentName}
        />
    )
}
