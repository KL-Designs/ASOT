'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, Typography } from '@mui/material'

const SESSION_KEY = 'asot_recruitment_break_shown'
const COUNTDOWN_SECS = 5

interface BreakData {
    active:    boolean
    startDate?: string
    endDate?:   string
}

function formatDate(iso: string): string {
    // ISO date YYYY-MM-DD — parse as local so we don't get off-by-one from UTC shift
    const [year, month, day] = iso.split('-').map(Number)
    return new Date(year, month - 1, day).toLocaleDateString('en-AU', {
        day: 'numeric', month: 'long', year: 'numeric',
    })
}

export default function RecruitmentBreakPopup() {
    const [open,       setOpen]       = useState(false)
    const [countdown,  setCountdown]  = useState(COUNTDOWN_SECS)
    const [breakData,  setBreakData]  = useState<BreakData | null>(null)

    useEffect(() => {
        // Don't show again in the same session
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY)) return

        fetch('/api/recruitment-break')
            .then(r => r.json())
            .then((data: BreakData) => {
                if (data.active) {
                    setBreakData(data)
                    setOpen(true)
                    sessionStorage.setItem(SESSION_KEY, '1')
                }
            })
            .catch(() => { /* silently ignore — don't block page load */ })
    }, [])

    // Countdown timer — only runs while the modal is open
    useEffect(() => {
        if (!open) return
        if (countdown <= 0) return
        const id = setTimeout(() => setCountdown(c => c - 1), 1000)
        return () => clearTimeout(id)
    }, [open, countdown])

    function dismiss() {
        if (countdown > 0) return
        setOpen(false)
    }

    if (!breakData?.active || !breakData.startDate || !breakData.endDate) return null

    const canDismiss = countdown <= 0

    return (
        <Dialog
            open={open}
            disableEscapeKeyDown
            onClose={() => { /* blocked until countdown reaches zero */ }}
            PaperProps={{
                style: {
                    background:   '#111',
                    border:       '1px solid rgba(219,0,29,0.35)',
                    borderTop:    '3px solid var(--red)',
                    borderRadius: 0,
                    minWidth:     340,
                    maxWidth:     520,
                    color:        '#ededed',
                },
            }}
        >
            <DialogContent style={{ padding: '32px 32px 28px' }}>
                {/* Kicker */}
                <Typography
                    fontSize='0.6rem'
                    fontWeight={700}
                    letterSpacing={3}
                    style={{ textTransform: 'uppercase', color: 'rgba(219,0,29,0.7)', marginBottom: 6 }}
                >
                    J1 — Recruitment
                </Typography>

                {/* Title */}
                <Typography
                    fontWeight={700}
                    fontSize='0.95rem'
                    letterSpacing='0.1em'
                    style={{ textTransform: 'uppercase', marginBottom: 20 }}
                >
                    Recruitment Break
                </Typography>

                {/* Body */}
                <Typography
                    fontSize='0.82rem'
                    style={{ color: 'rgba(237,237,237,0.75)', lineHeight: 1.7, marginBottom: 8 }}
                >
                    ASOT is currently on a recruitment break from{' '}
                    <strong style={{ color: '#ededed' }}>{formatDate(breakData.startDate)}</strong>
                    {' '}to{' '}
                    <strong style={{ color: '#ededed' }}>{formatDate(breakData.endDate)}</strong>.
                </Typography>
                <Typography
                    fontSize='0.82rem'
                    style={{ color: 'rgba(237,237,237,0.55)', lineHeight: 1.7, marginBottom: 24 }}
                >
                    Recruitment and training continue at reduced tempo during this period. You may still submit an application — your submission will be reviewed when full tempo resumes.
                </Typography>

                {/* Dismiss button with countdown */}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                        onClick={dismiss}
                        disabled={!canDismiss}
                        aria-label={canDismiss ? 'Dismiss this notice' : `Please wait ${countdown} seconds`}
                        style={{
                            background:    canDismiss ? 'rgba(219,0,29,0.25)' : 'rgba(255,255,255,0.05)',
                            border:        `1px solid ${canDismiss ? 'rgba(219,0,29,0.45)' : 'rgba(255,255,255,0.12)'}`,
                            color:         canDismiss ? '#ededed' : 'rgba(237,237,237,0.35)',
                            padding:       '8px 22px',
                            cursor:        canDismiss ? 'pointer' : 'not-allowed',
                            fontSize:      '0.72rem',
                            fontWeight:    700,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            transition:    'background 0.2s, border-color 0.2s, color 0.2s',
                            minWidth:      112,
                        }}
                    >
                        {canDismiss ? 'Dismiss' : `Dismiss (${countdown})`}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
