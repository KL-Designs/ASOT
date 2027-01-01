'use client'

import { useState, useEffect } from 'react'
import { Typography, Switch, FormControlLabel, CircularProgress } from '@mui/material'

interface BreakSettings {
    active:    boolean
    startDate: string
    endDate:   string
    updatedAt: string | null
}

const inputSx: React.CSSProperties = {
    background:  'rgba(255,255,255,0.05)',
    border:      '1px solid rgba(219,0,29,0.25)',
    color:       '#ededed',
    fontSize:    '0.82rem',
    padding:     '8px 10px',
    width:       '100%',
    outline:     'none',
    borderRadius: 0,
    colorScheme: 'dark',
}

export default function RecruitmentBreakTab() {
    const [settings, setSettings] = useState<BreakSettings>({ active: false, startDate: '', endDate: '', updatedAt: null })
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
                    active:    settings.active,
                    startDate: settings.startDate,
                    endDate:   settings.endDate,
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

    return (
        <div style={{ padding: '32px 40px', maxWidth: 640 }}>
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
                                            color:           settings.active ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.3)',
                                            letterSpacing:   '0.1em',
                                            textTransform:   'uppercase',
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
                            <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.35)', marginBottom: 6 }}>
                                Break Start Date
                            </label>
                            <input
                                type='date'
                                value={settings.startDate}
                                onChange={e => setSettings(prev => ({ ...prev, startDate: e.target.value }))}
                                style={inputSx}
                            />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.35)', marginBottom: 6 }}>
                                Break End Date
                            </label>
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
    )
}
