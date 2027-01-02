'use client'

import { useState, useEffect } from 'react'
import { Typography, Switch, FormControlLabel, CircularProgress } from '@mui/material'

interface BreakHistory {
    startDate: string
    endDate:   string
    type:      'mid-year' | 'end-year'
}

interface BreakSettings {
    active:        boolean
    startDate:     string
    endDate:       string
    updatedAt:     string | null
    autoActivate?: boolean
    breakHistory?: BreakHistory[]
    popupTitle?:   string
    popupBody?:    string
    popupImageUrl?: string
}

const inputSx: React.CSSProperties = {
    background:   'rgba(255,255,255,0.05)',
    border:       '1px solid rgba(219,0,29,0.25)',
    color:        '#ededed',
    fontSize:     '0.82rem',
    padding:      '8px 10px',
    width:        '100%',
    outline:      'none',
    borderRadius: 0,
    colorScheme:  'dark',
    boxSizing:    'border-box',
}

const textareaSx: React.CSSProperties = {
    ...inputSx,
    resize: 'vertical',
    fontFamily: 'inherit',
    lineHeight: 1.6,
}

const lbl: React.CSSProperties = {
    display:       'block',
    fontSize:      '0.6rem',
    fontWeight:    700,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color:         'rgba(237,237,237,0.35)',
    marginBottom:  6,
}

function formatDate(iso: string): string {
    const [year, month, day] = iso.split('-').map(Number)
    return new Date(year, month - 1, day).toLocaleDateString('en-AU', {
        day: 'numeric', month: 'long', year: 'numeric',
    })
}

/** Calculates "30 days before lastYear.startDate + 1 year" reminder date. */
function nextReminderDate(lastStartDate: string): string {
    const [year, month, day] = lastStartDate.split('-').map(Number)
    const base = new Date(year + 1, month - 1, day)
    base.setDate(base.getDate() - 30)
    return base.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Live popup preview component — mirrors RecruitmentBreakPopup styling. */
function PopupPreview({
    title, bodyText, imageUrl, startDate, endDate,
}: {
    title: string; bodyText: string; imageUrl: string
    startDate: string; endDate: string
}) {
    const displayTitle    = title.trim()    || 'Recruitment Break'
    const displayBody     = bodyText.trim() || null
    const displayImageUrl = imageUrl.trim() || null

    const defaultBody = startDate && endDate
        ? `ASOT is currently on a recruitment break from ${formatDate(startDate)} to ${formatDate(endDate)}.\n\nRecruitment and training continue at reduced tempo during this period. You may still submit an application — your submission will be reviewed when full tempo resumes.`
        : 'Configure break dates to see the default body text here.'

    return (
        <div style={{
            border:       '1px solid rgba(219,0,29,0.35)',
            borderTop:    '3px solid rgba(219,0,29,0.85)',
            background:   '#111',
            padding:      '24px 24px 20px',
            color:        '#ededed',
            maxWidth:     400,
            width:        '100%',
        }}>
            {/* Kicker */}
            <div style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: 3, textTransform: 'uppercase', color: 'rgba(219,0,29,0.7)', marginBottom: 6 }}>
                J1 — Recruitment
            </div>

            {/* Title */}
            <div style={{ fontWeight: 700, fontSize: '0.88rem', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>
                {displayTitle}
            </div>

            {/* Image */}
            {displayImageUrl && (
                <div style={{ marginBottom: 16, overflow: 'hidden', maxHeight: 120 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={displayImageUrl} alt='' style={{ width: '100%', objectFit: 'cover', display: 'block' }} />
                </div>
            )}

            {/* Body */}
            <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.7)', lineHeight: 1.7, marginBottom: 20, whiteSpace: 'pre-wrap' }}>
                {displayBody ?? defaultBody}
            </div>

            {/* Button — shown at countdown=0 state for preview */}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{
                    background:    'rgba(34,197,94,0.25)',
                    border:        '2px solid rgba(34,197,94,0.6)',
                    color:         'rgba(134,239,172,0.95)',
                    padding:       '9px 22px',
                    fontSize:      '0.72rem',
                    fontWeight:    700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    boxShadow:     '0 0 12px rgba(34,197,94,0.15)',
                }}>
                    Continue Application
                </div>
            </div>
        </div>
    )
}

export default function RecruitmentBreakTab() {
    const [settings, setSettings] = useState<BreakSettings>({
        active: false, startDate: '', endDate: '', updatedAt: null,
        autoActivate: false, breakHistory: [],
        popupTitle: '', popupBody: '', popupImageUrl: '',
    })
    const [loading,  setLoading]  = useState(true)
    const [saving,   setSaving]   = useState(false)
    const [error,    setError]    = useState<string | null>(null)
    const [success,  setSuccess]  = useState(false)

    useEffect(() => {
        fetch('/api/admin/recruitment-break')
            .then(r => r.json())
            .then((d: BreakSettings) => setSettings(d))
            .catch(() => setError('Failed to load settings.'))
            .finally(() => setLoading(false))
    }, [])

    async function save() {
        setSaving(true)
        setError(null)
        setSuccess(false)
        try {
            const res = await fetch('/api/admin/recruitment-break', {
                method:  'PUT',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({
                    active:       settings.active,
                    startDate:    settings.startDate,
                    endDate:      settings.endDate,
                    autoActivate: settings.autoActivate ?? false,
                    popupTitle:   settings.popupTitle   ?? '',
                    popupBody:    settings.popupBody    ?? '',
                    popupImageUrl: settings.popupImageUrl ?? '',
                }),
            })
            const data = await res.json()
            if (!res.ok) {
                setError(data.error ?? 'Save failed.')
            } else {
                setSuccess(true)
                setSettings(prev => ({ ...prev, updatedAt: new Date().toISOString() }))
                setTimeout(() => setSuccess(false), 3000)
            }
        } catch {
            setError('Network error. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    if (loading) return (
        <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress size={24} style={{ color: 'var(--red)' }} />
        </div>
    )

    const hasValidDates = settings.startDate && settings.endDate

    // Last year's breaks from history
    const history      = settings.breakHistory ?? []
    const lastMidYear  = [...history].reverse().find(h => h.type === 'mid-year')
    const lastEndYear  = [...history].reverse().find(h => h.type === 'end-year')
    const lastBreak    = history[history.length - 1]

    return (
        <div style={{ padding: '32px 40px', display: 'flex', gap: 48, alignItems: 'flex-start' }}>

            {/* ── Left column: settings ── */}
            <div style={{ flex: 1, minWidth: 0, maxWidth: 640 }}>
                <Typography
                    fontSize='0.65rem'
                    fontWeight={700}
                    letterSpacing={3}
                    style={{ textTransform: 'uppercase', color: 'rgba(237,237,237,0.3)', marginBottom: 24 }}
                >
                    Recruitment Break
                </Typography>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

                    {/* Active toggle */}
                    <div style={{ padding: '18px 20px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 }}>
                            <div>
                                <Typography fontSize='0.8rem' fontWeight={700} style={{ color: 'rgba(237,237,237,0.85)', marginBottom: 4 }}>
                                    Break Active
                                </Typography>
                                <Typography fontSize='0.72rem' style={{ color: 'rgba(237,237,237,0.4)', lineHeight: 1.6 }}>
                                    When enabled and today falls between the configured dates, a modal will appear on the public join page alerting applicants that ASOT is on a recruitment break.
                                </Typography>
                            </div>
                            <div style={{ flexShrink: 0 }}>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={settings.active}
                                            onChange={e => setSettings(prev => ({ ...prev, active: e.target.checked }))}
                                            sx={{
                                                '& .MuiSwitch-switchBase.Mui-checked':                      { color: 'var(--red)' },
                                                '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track':  { backgroundColor: 'var(--red)' },
                                            }}
                                        />
                                    }
                                    label={
                                        <Typography
                                            fontSize='0.68rem'
                                            fontWeight={700}
                                            style={{
                                                color:         settings.active ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.3)',
                                                letterSpacing: '0.1em',
                                                textTransform: 'uppercase',
                                            }}
                                        >
                                            {settings.active ? 'Enabled' : 'Disabled'}
                                        </Typography>
                                    }
                                    labelPlacement='start'
                                    sx={{ margin: 0 }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Auto-activate toggle */}
                    <div style={{ padding: '18px 20px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 }}>
                            <div>
                                <Typography fontSize='0.8rem' fontWeight={700} style={{ color: 'rgba(237,237,237,0.85)', marginBottom: 4 }}>
                                    Auto-activate based on dates
                                </Typography>
                                <Typography fontSize='0.72rem' style={{ color: 'rgba(237,237,237,0.4)', lineHeight: 1.6 }}>
                                    When enabled, the system automatically activates the break popup when today reaches{' '}
                                    <strong style={{ color: 'rgba(237,237,237,0.6)' }}>Start Date</strong>{' '}and deactivates it
                                    (recording history) when today passes{' '}
                                    <strong style={{ color: 'rgba(237,237,237,0.6)' }}>End Date</strong>.
                                    Runs once daily at 3 AM.
                                </Typography>
                            </div>
                            <div style={{ flexShrink: 0 }}>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={settings.autoActivate ?? false}
                                            onChange={e => setSettings(prev => ({ ...prev, autoActivate: e.target.checked }))}
                                            sx={{
                                                '& .MuiSwitch-switchBase.Mui-checked':                      { color: 'var(--red)' },
                                                '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track':  { backgroundColor: 'var(--red)' },
                                            }}
                                        />
                                    }
                                    label={
                                        <Typography
                                            fontSize='0.68rem'
                                            fontWeight={700}
                                            style={{
                                                color:         (settings.autoActivate ?? false) ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.3)',
                                                letterSpacing: '0.1em',
                                                textTransform: 'uppercase',
                                            }}
                                        >
                                            {(settings.autoActivate ?? false) ? 'Enabled' : 'Disabled'}
                                        </Typography>
                                    }
                                    labelPlacement='start'
                                    sx={{ margin: 0 }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Date pickers */}
                    <div style={{ padding: '18px 20px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <Typography fontSize='0.8rem' fontWeight={700} style={{ color: 'rgba(237,237,237,0.85)', marginBottom: 4 }}>
                            Break Dates
                        </Typography>
                        <Typography fontSize='0.72rem' style={{ color: 'rgba(237,237,237,0.4)', lineHeight: 1.6, marginBottom: 16 }}>
                            Set the start and end dates for the break period. These are shown in the popup on the join page.
                        </Typography>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                            <div>
                                <label style={lbl}>Break Start Date</label>
                                <input
                                    type='date'
                                    value={settings.startDate}
                                    onChange={e => setSettings(prev => ({ ...prev, startDate: e.target.value }))}
                                    style={inputSx}
                                />
                            </div>
                            <div>
                                <label style={lbl}>Break End Date</label>
                                <input
                                    type='date'
                                    value={settings.endDate}
                                    onChange={e => setSettings(prev => ({ ...prev, endDate: e.target.value }))}
                                    style={inputSx}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Current saved dates display */}
                    {settings.updatedAt && hasValidDates && (
                        <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <Typography fontSize='0.65rem' style={{ color: 'rgba(237,237,237,0.3)', lineHeight: 1.7 }}>
                                <span style={{ color: 'rgba(237,237,237,0.5)', fontWeight: 600 }}>Saved break period:</span>{' '}
                                {new Date(settings.startDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}
                                {' — '}
                                {new Date(settings.endDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}
                            </Typography>
                            <Typography fontSize='0.6rem' style={{ color: 'rgba(237,237,237,0.2)', marginTop: 2 }}>
                                Last saved {new Date(settings.updatedAt).toLocaleString('en-AU')}
                            </Typography>
                        </div>
                    )}

                    {/* ── Popup editor ── */}
                    <div style={{ marginTop: 12 }}>
                        <Typography
                            fontSize='0.65rem'
                            fontWeight={700}
                            letterSpacing={3}
                            style={{ textTransform: 'uppercase', color: 'rgba(237,237,237,0.3)', marginBottom: 16 }}
                        >
                            Popup Content
                        </Typography>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div style={{ padding: '16px 18px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                                <label style={lbl}>Title</label>
                                <input
                                    type='text'
                                    placeholder='Recruitment Break'
                                    value={settings.popupTitle ?? ''}
                                    onChange={e => setSettings(prev => ({ ...prev, popupTitle: e.target.value }))}
                                    style={inputSx}
                                />
                                <div style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.2)', marginTop: 5 }}>
                                    Leave blank to use the default title.
                                </div>
                            </div>

                            <div style={{ padding: '16px 18px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                                <label style={lbl}>Body Text</label>
                                <textarea
                                    rows={4}
                                    placeholder='Leave blank to use the default body text (includes break dates automatically).'
                                    value={settings.popupBody ?? ''}
                                    onChange={e => setSettings(prev => ({ ...prev, popupBody: e.target.value }))}
                                    style={textareaSx}
                                />
                            </div>

                            <div style={{ padding: '16px 18px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                                <label style={lbl}>Image URL (optional)</label>
                                <input
                                    type='url'
                                    placeholder='https://…'
                                    value={settings.popupImageUrl ?? ''}
                                    onChange={e => setSettings(prev => ({ ...prev, popupImageUrl: e.target.value }))}
                                    style={inputSx}
                                />
                                <div style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.2)', marginTop: 5 }}>
                                    Paste a full URL to an image. Leave blank for no image.
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Errors / success */}
                    {error && (
                        <Typography fontSize='0.75rem' style={{ color: '#ff4444' }}>{error}</Typography>
                    )}
                    {success && (
                        <Typography fontSize='0.75rem' style={{ color: 'rgba(100,220,100,0.9)' }}>Settings saved.</Typography>
                    )}

                    {/* Save button */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                            onClick={save}
                            disabled={saving}
                            style={{
                                background:    saving ? 'rgba(219,0,29,0.15)' : 'rgba(219,0,29,0.25)',
                                border:        '1px solid rgba(219,0,29,0.4)',
                                color:         saving ? 'rgba(237,237,237,0.4)' : '#ededed',
                                padding:       '8px 24px',
                                cursor:        saving ? 'not-allowed' : 'pointer',
                                fontSize:      '0.72rem',
                                fontWeight:    700,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                            }}
                        >
                            {saving ? 'Saving…' : 'Save'}
                        </button>
                    </div>

                </div>
            </div>

            {/* ── Right column: history + live preview ── */}
            <div style={{ flexShrink: 0, width: 340, display: 'flex', flexDirection: 'column', gap: 24 }}>

                {/* History panel */}
                <div>
                    <Typography
                        fontSize='0.65rem'
                        fontWeight={700}
                        letterSpacing={3}
                        style={{ textTransform: 'uppercase', color: 'rgba(237,237,237,0.3)', marginBottom: 14 }}
                    >
                        Previous Year&apos;s Breaks
                    </Typography>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.5)', marginBottom: 5 }}>
                                Mid-Year Break
                            </div>
                            {lastMidYear ? (
                                <div style={{ fontSize: '0.75rem', color: 'rgba(237,237,237,0.65)', lineHeight: 1.6 }}>
                                    {formatDate(lastMidYear.startDate)} — {formatDate(lastMidYear.endDate)}
                                </div>
                            ) : (
                                <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.25)', fontStyle: 'italic' }}>No record yet</div>
                            )}
                        </div>

                        <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.5)', marginBottom: 5 }}>
                                End-Year Break
                            </div>
                            {lastEndYear ? (
                                <div style={{ fontSize: '0.75rem', color: 'rgba(237,237,237,0.65)', lineHeight: 1.6 }}>
                                    {formatDate(lastEndYear.startDate)} — {formatDate(lastEndYear.endDate)}
                                </div>
                            ) : (
                                <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.25)', fontStyle: 'italic' }}>No record yet</div>
                            )}
                        </div>

                        {lastBreak && (
                            <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                                <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.25)', marginBottom: 5 }}>
                                    Reminder scheduled
                                </div>
                                <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.45)', lineHeight: 1.6 }}>
                                    {nextReminderDate(lastBreak.startDate)}
                                    <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.25)', marginTop: 3 }}>
                                        30 days before the anniversary of the last break start
                                    </div>
                                </div>
                            </div>
                        )}

                        {history.length === 0 && (
                            <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.2)', fontStyle: 'italic', padding: '8px 4px' }}>
                                Break history is recorded automatically when auto-activate ends a break period.
                            </div>
                        )}
                    </div>
                </div>

                {/* Live popup preview */}
                <div>
                    <Typography
                        fontSize='0.65rem'
                        fontWeight={700}
                        letterSpacing={3}
                        style={{ textTransform: 'uppercase', color: 'rgba(237,237,237,0.3)', marginBottom: 14 }}
                    >
                        Popup Preview
                    </Typography>
                    <PopupPreview
                        title={settings.popupTitle ?? ''}
                        bodyText={settings.popupBody ?? ''}
                        imageUrl={settings.popupImageUrl ?? ''}
                        startDate={settings.startDate}
                        endDate={settings.endDate}
                    />
                    <div style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.2)', marginTop: 8, lineHeight: 1.5 }}>
                        Preview shows the button in its activated (post-countdown) state. On the live site the button is locked for 5 seconds before enabling.
                    </div>
                </div>

            </div>
        </div>
    )
}
