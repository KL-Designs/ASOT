import { Metadata } from 'next'
import { Suspense } from 'react'
import Container from '@/components/container'
import MastheadAside from '@/components/ui/MastheadAside'
import JoinForm from './JoinForm'
import DevTestApplicationButton from './DevTestApplicationButton'
import RecruitmentBreakPopup from './RecruitmentBreakPopup'
import db from '@/lib/mongo'
import { focalPosition } from '@/lib/gallery/focal'

export const metadata: Metadata = {
    title: 'Join ASOT | Australian Special Operations Taskforce',
    description: 'Apply to join the Australian Special Operations Taskforce milsim community.',
}

export default async function JoinPage() {
    const sotmDoc = await db.siteSettings.findOne({ _id: 'screenshotOfMonth' }).catch(() => null)
    const sotm = sotmDoc ? (sotmDoc as unknown as ScreenshotOfMonth) : null

    return (
        <>
        <RecruitmentBreakPopup />
        <style>{`@keyframes joinFadeIn { from { opacity:0 } to { opacity:1 } }`}</style>
        <div style={{ animation: 'joinFadeIn 0.9s ease forwards' }}>
        <Container
            title='JOIN ASOT'
            kicker='Recruitment'
            subtitle='Fill out the form below to apply for membership. Our J1 Recruitment team will review your application and contact you via Discord.'
            backgroundUrl={sotm ? '/api/gallery/sotm/image' : '/images/home/1122.png'}
            backgroundPosition={focalPosition(sotm)}
            aside={
                <MastheadAside
                    heading='Applications'
                    status='Open'
                    rows={[
                        { label: 'Minimum age', value: '17' },
                        { label: 'Location', value: 'AU / NZ', accent: true },
                    ]}
                />
            }
            sx={{ bannerHeight: 'sm', maxWidth: 'max-w-sm' }}
        >
            {sotm && (
                <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.35)', letterSpacing: '0.04em', marginTop: -16, marginBottom: -8 }}>
                    <span style={{ color: 'rgba(219,0,29,0.6)', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', fontSize: '0.58rem' }}>
                        Screenshot of the Month
                    </span>
                    {' — '}
                    {sotm.credit}
                    {sotm.dateTaken && (
                        <> · {new Date(sotm.dateTaken).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}</>
                    )}
                    {sotm.operationTitle && (
                        <> · <span style={{ color: 'rgba(237,237,237,0.5)' }}>{sotm.operationTitle}</span></>
                    )}
                </div>
            )}

            <div
                id='join-form'
                className='flex flex-col gap-6 p-6'
                style={{
                    border: '1px solid rgba(219,0,29,0.15)',
                    borderTop: '2px solid var(--red)',
                    background: 'rgba(255,255,255,0.02)',
                }}
            >
                <div>
                    <div style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase', color: 'rgba(219,0,29,0.7)', marginBottom: 4 }}>
                        J1 — Recruitment
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                        Membership Application
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'rgba(237,237,237,0.45)', marginTop: 6 }}>
                        All fields are required. You must be 17+ to join, or be vouched for by a current member.
                    </div>
                </div>

                <Suspense><JoinForm /></Suspense>

                {process.env.NODE_ENV === 'development' && <DevTestApplicationButton />}
            </div>
        </Container>
        </div>
        </>
    )
}
