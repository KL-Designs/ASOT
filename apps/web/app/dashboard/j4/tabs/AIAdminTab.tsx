'use client'

import { useState, useEffect, useCallback } from 'react'
import { Typography, Tabs, Tab, Dialog, DialogContent, TextField, Select, MenuItem, FormControl, InputLabel, CircularProgress, Switch, FormControlLabel } from '@mui/material'
import { SmartToy, AttachMoney, BarChart, Settings, CheckCircle, Cancel } from '@mui/icons-material'
import { DEPT_CODES } from '@/lib/discord/dept-codes'

// ── Style helpers ──────────────────────────────────────────────────────────

const card = (accent = 'rgba(219,0,29,0.42)'): React.CSSProperties => ({
    background: 'rgba(255,255,255,0.04)',
    border: `1px solid ${accent}`,
    borderTop: `2px solid ${accent.replace('0.42', '1').replace('rgba', 'rgba')}`,
    padding: '16px 20px',
})

const labelStyle: React.CSSProperties = {
    fontSize: '0.58rem',
    fontWeight: 700,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: 'rgba(237,237,237,0.35)',
    marginBottom: 4,
}

const valueStyle: React.CSSProperties = {
    fontSize: '1.15rem',
    fontWeight: 700,
    color: '#ededed',
}

const inputSx = {
    '& .MuiOutlinedInput-root': {
        '& fieldset': { borderColor: 'rgba(219,0,29,0.25)' },
        '&:hover fieldset': { borderColor: 'rgba(219,0,29,0.5)' },
        '&.Mui-focused fieldset': { borderColor: 'var(--red)' },
        background: 'rgba(255,255,255,0.04)',
        color: '#ededed',
        borderRadius: 0,
    },
    '& .MuiInputLabel-root': { color: 'rgba(237,237,237,0.4)', fontSize: '0.85rem' },
    '& .MuiInputLabel-root.Mui-focused': { color: 'var(--red)' },
    '& .MuiSvgIcon-root': { color: 'rgba(237,237,237,0.4)' },
}

const tabSx = {
    fontSize: '0.7rem',
    fontWeight: 700,
    letterSpacing: '0.1em',
    minHeight: 36,
    padding: '6px 14px',
    color: 'rgba(237,237,237,0.45)',
    '&.Mui-selected': { color: 'var(--foreground)' },
}

function Stat({ label: lbl, val, sub }: { label: string; val: string | number; sub?: string }) {
    return (
        <div style={{ flex: '1 1 160px' }}>
            <div style={labelStyle}>{lbl}</div>
            <div style={valueStyle}>{val}</div>
            {sub && <div style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.35)', marginTop: 2 }}>{sub}</div>}
        </div>
    )
}

function ProviderDot({ active }: { active: boolean }) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            {active
                ? <CheckCircle sx={{ fontSize: 14, color: 'rgb(0,195,100)' }} />
                : <Cancel       sx={{ fontSize: 14, color: 'rgba(219,0,29,0.8)' }} />}
            <span style={{ fontSize: '0.7rem', color: active ? 'rgb(0,195,100)' : 'rgba(219,0,29,0.8)' }}>
                {active ? 'Key set' : 'No key'}
            </span>
        </span>
    )
}

// ── Department / feature / model constants ─────────────────────────────────

const DEPT_LABELS: Record<string, string> = {
    j1: 'J1 – Personnel',
    j2: 'J2 – Intelligence',
    j3: 'J3 – Training',
    j4: 'J4 – Administration',
    j5: 'J5 – Media',
    j6: 'J6 – Communications',
    j7: 'J7 – Development',
}

const FEATURE_LABELS: Record<string, string> = {
    'intel.image_generate':   'Intel Image Generate',
    'intel.image_edit':       'Intel Image Edit',
    'training.answer_review': 'Training Answer Review',
    'text.general':           'AI Summarise (General Text)',
    'aar.summary':            'AAR Summary',
    'aar.missionMaker':       'AAR Mission Maker Review',
    'doctrine.import':        'Doctrine Import',
    'help.ask':               'Help & Q&A',
    'operations.import':      'Operation Import',
    'operations.summarise':   'Operation Summarise',
    'operations.highlight':   'Operation Highlight',
}

const AI_MODELS = [
    { value: '',                          label: 'Use site default' },
    { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku (fast, economical)' },
    { value: 'claude-sonnet-4-6',         label: 'Claude Sonnet (balanced)' },
    { value: 'claude-opus-4-7',           label: 'Claude Opus (most capable)' },
    { value: 'gpt-4o-mini',              label: 'GPT-4o Mini (fast, economical)' },
    { value: 'gpt-4o',                   label: 'GPT-4o (capable)' },
]

const MODEL_SHORT: Record<string, string> = {
    'claude-haiku-4-5-20251001': 'Haiku',
    'claude-sonnet-4-6':         'Sonnet',
    'claude-opus-4-7':           'Opus',
    'gpt-4o-mini':               'GPT-4o Mini',
    'gpt-4o':                    'GPT-4o',
    'gpt-image-1':               'GPT-Image-1',
}

// ── Cost reference panel ───────────────────────────────────────────────────

function CostReferencePanel() {
    return (
        <div style={{
            width: 252,
            flexShrink: 0,
            background: 'rgba(255,255,255,0.025)',
            border: '1px solid rgba(255,255,255,0.07)',
            padding: '14px 15px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
        }}>
            <div>
                <div style={{ fontSize: '0.53rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.7)', marginBottom: 7 }}>
                    Cost Reference
                </div>
                <div style={{ color: 'rgba(237,237,237,0.38)', lineHeight: 1.55, fontSize: '0.63rem' }}>
                    These are <span style={{ color: 'rgba(237,237,237,0.65)' }}>API costs</span> — billed per token/image from your API account balance. Separate from{' '}
                    <span style={{ color: 'rgba(237,237,237,0.65)' }}>Claude Pro</span> and{' '}
                    <span style={{ color: 'rgba(237,237,237,0.65)' }}>ChatGPT Plus</span> chat subscriptions ($20/mo each). The website uses its own API account.
                </div>
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
                <div style={{ fontSize: '0.51rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.28)', marginBottom: 7 }}>
                    Text features (approx. per use)
                </div>
                {[
                    { label: 'Claude Haiku',  cost: '~$0.001', note: '~1,000/dollar' },
                    { label: 'Claude Sonnet', cost: '~$0.010', note: '~100/dollar' },
                    { label: 'Claude Opus',   cost: '~$0.075', note: '~13/dollar' },
                    { label: 'GPT-4o Mini',   cost: '~$0.001', note: '~1,000/dollar' },
                    { label: 'GPT-4o',        cost: '~$0.008', note: '~125/dollar' },
                ].map(r => (
                    <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <span style={{ fontSize: '0.63rem', color: 'rgba(237,237,237,0.55)' }}>{r.label}</span>
                        <div>
                            <span style={{ fontSize: '0.63rem', color: '#ededed' }}>{r.cost}</span>
                            <span style={{ fontSize: '0.57rem', color: 'rgba(237,237,237,0.3)', marginLeft: 5 }}>{r.note}</span>
                        </div>
                    </div>
                ))}
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
                <div style={{ fontSize: '0.51rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.28)', marginBottom: 7 }}>
                    Images (gpt-image-1)
                </div>
                {[
                    { label: 'Standard 1024px', cost: '~$0.04', note: '~25/dollar' },
                    { label: 'HD 1024px',        cost: '~$0.08', note: '~12/dollar' },
                ].map(r => (
                    <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <span style={{ fontSize: '0.63rem', color: 'rgba(237,237,237,0.55)' }}>{r.label}</span>
                        <div>
                            <span style={{ fontSize: '0.63rem', color: '#ededed' }}>{r.cost}</span>
                            <span style={{ fontSize: '0.57rem', color: 'rgba(237,237,237,0.3)', marginLeft: 5 }}>{r.note}</span>
                        </div>
                    </div>
                ))}
            </div>

            <div style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.25)', lineHeight: 1.5, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 8 }}>
                Token limits apply to text features only. Image limits apply to generate/edit features only. Set a USD cap to cover everything.
            </div>
        </div>
    )
}

// ── Usage bar ──────────────────────────────────────────────────────────────

function UsageBar({ used, limit }: { used: number; limit: number }) {
    const pct = Math.min(100, limit > 0 ? (used / limit) * 100 : 0)
    const color = pct >= 100 ? 'rgba(219,0,29,1)' : pct >= 90 ? 'rgba(219,0,29,0.75)' : pct >= 75 ? 'rgba(255,160,0,0.8)' : 'rgba(0,195,100,0.7)'
    return (
        <div style={{ height: 2, background: 'rgba(255,255,255,0.08)', borderRadius: 1, overflow: 'hidden', marginTop: 3 }}>
            <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 1 }} />
        </div>
    )
}

// ── Overview tab ───────────────────────────────────────────────────────────

interface UsageStats {
    totals: { costUsd: number; images: number; tokens: number; requests: number; errors: number }
    summary: Array<{ _id: string | null; costUsd: number; images: number; tokens: number; requests: number; errors: number }>
    recent: AiUsageRecord[]
}

function OverviewTab() {
    const [stats, setStats] = useState<UsageStats | null>(null)
    const [groupBy, setGroupBy] = useState<'feature' | 'provider' | 'department' | 'member' | 'model'>('feature')
    const [loading, setLoading] = useState(true)

    const load = useCallback(() => {
        setLoading(true)
        fetch(`/api/ai/usage?scope=month&groupBy=${groupBy}&limit=20`)
            .then(r => r.json())
            .then(setStats)
            .catch(console.error)
            .finally(() => setLoading(false))
    }, [groupBy])

    useEffect(() => { load() }, [load])

    const totals = stats?.totals

    return (
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Month totals */}
            <div>
                <div style={labelStyle}>This month</div>
                {loading ? (
                    <CircularProgress size={20} style={{ color: 'var(--red)', marginTop: 8 }} />
                ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8 }}>
                        <div style={{ ...card(), flex: '1 1 160px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <Stat label='Total cost' val={`$${(totals?.costUsd ?? 0).toFixed(4)}`} />
                        </div>
                        <div style={{ ...card(), flex: '1 1 130px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <Stat label='Requests' val={totals?.requests ?? 0} sub={`${totals?.errors ?? 0} errors`} />
                        </div>
                        <div style={{ ...card(), flex: '1 1 130px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <Stat label='Images generated' val={totals?.images ?? 0} />
                        </div>
                        <div style={{ ...card(), flex: '1 1 160px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <Stat label='Text tokens' val={(totals?.tokens ?? 0).toLocaleString()} />
                        </div>
                    </div>
                )}
            </div>

            {/* Breakdown */}
            <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                    <div style={labelStyle}>Breakdown by</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                        {(['feature', 'provider', 'department', 'member', 'model'] as const).map(g => (
                            <button
                                key={g}
                                onClick={() => setGroupBy(g)}
                                style={{
                                    fontSize: '0.6rem',
                                    fontWeight: 700,
                                    letterSpacing: '0.1em',
                                    textTransform: 'uppercase',
                                    padding: '3px 10px',
                                    background: groupBy === g ? 'rgba(219,0,29,0.3)' : 'rgba(255,255,255,0.05)',
                                    border: `1px solid ${groupBy === g ? 'rgba(219,0,29,0.5)' : 'rgba(255,255,255,0.08)'}`,
                                    color: groupBy === g ? '#ededed' : 'rgba(237,237,237,0.4)',
                                    cursor: 'pointer',
                                }}
                            >
                                {g}
                            </button>
                        ))}
                    </div>
                </div>

                {loading ? <CircularProgress size={16} style={{ color: 'var(--red)' }} /> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {(stats?.summary ?? []).map(row => (
                            <div
                                key={row._id ?? 'null'}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 16,
                                    padding: '8px 14px',
                                    background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                }}
                            >
                                <div style={{ flex: 1, fontSize: '0.8rem', fontWeight: 600 }}>
                                    {row._id ?? '(unknown)'}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'rgba(237,237,237,0.5)', display: 'flex', gap: 16 }}>
                                    <span>${row.costUsd.toFixed(4)}</span>
                                    <span>{row.requests} req</span>
                                    {row.images > 0 && <span>{row.images} img</span>}
                                    {row.errors > 0 && <span style={{ color: 'rgba(219,0,29,0.8)' }}>{row.errors} err</span>}
                                </div>
                            </div>
                        ))}
                        {stats?.summary?.length === 0 && (
                            <Typography fontSize='0.78rem' style={{ color: 'rgba(237,237,237,0.3)', padding: '12px 0' }}>
                                No AI usage this month.
                            </Typography>
                        )}
                    </div>
                )}
            </div>

            {/* Recent requests */}
            <div>
                <div style={labelStyle}>Recent requests</div>
                {loading ? <CircularProgress size={16} style={{ color: 'var(--red)', marginTop: 6 }} /> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1, marginTop: 8 }}>
                        {(stats?.recent ?? []).map((r, i) => (
                            <div
                                key={i}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    padding: '7px 12px',
                                    background: 'rgba(255,255,255,0.03)',
                                    border: '1px solid rgba(255,255,255,0.05)',
                                    fontSize: '0.73rem',
                                }}
                            >
                                <span style={{
                                    width: 56,
                                    padding: '1px 6px',
                                    background: r.status === 'success' ? 'rgba(0,195,100,0.1)' : 'rgba(219,0,29,0.1)',
                                    color: r.status === 'success' ? 'rgb(0,195,100)' : 'rgba(219,0,29,0.8)',
                                    fontSize: '0.58rem',
                                    fontWeight: 700,
                                    letterSpacing: 1,
                                    textAlign: 'center',
                                }}>
                                    {r.status.toUpperCase()}
                                </span>
                                <span style={{ flex: 1, color: '#ededed' }}>{r.userName}</span>
                                <span style={{ color: 'rgba(237,237,237,0.4)' }}>{r.feature}</span>
                                <span style={{ color: 'rgba(237,237,237,0.4)' }}>{r.provider}/{r.model}</span>
                                <span style={{ color: 'rgba(237,237,237,0.55)', minWidth: 64, textAlign: 'right' }}>
                                    ${(r.actualCostUsd ?? r.estimatedCostUsd ?? 0).toFixed(4)}
                                </span>
                                <span style={{ color: 'rgba(237,237,237,0.25)', minWidth: 100, textAlign: 'right' }}>
                                    {new Date(r.createdAt).toLocaleString('en-AU', { dateStyle: 'short', timeStyle: 'short' })}
                                </span>
                            </div>
                        ))}
                        {stats?.recent?.length === 0 && (
                            <Typography fontSize='0.78rem' style={{ color: 'rgba(237,237,237,0.3)', padding: '8px 0' }}>
                                No requests yet.
                            </Typography>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

// ── Budgets tab ────────────────────────────────────────────────────────────

interface BudgetFormState {
    _id?: string
    scopeType: AiBudgetScopeType
    scopeKey: string
    scopeLabel: string
    monthlyLimitUsd: string
    textTokenMonthlyLimit: string
    imageMonthlyLimit: string
    warningThresholds: string
    hardStop: boolean
    enabled: boolean
    preferredModel: string
}

const emptyBudgetForm = (): BudgetFormState => ({
    scopeType: 'site',
    scopeKey: 'site',
    scopeLabel: 'Site-wide',
    monthlyLimitUsd: '',
    textTokenMonthlyLimit: '',
    imageMonthlyLimit: '',
    warningThresholds: '75, 90, 100',
    hardStop: true,
    enabled: true,
    preferredModel: '',
})

const SCOPE_TYPE_LABELS: Record<AiBudgetScopeType, string> = {
    site:       'Site-wide (all AI usage)',
    department: 'Department',
    role:       'ORBAT Role',
    member:     'Specific Member',
    feature:    'Feature',
}

function BudgetDialog({ open, initial, onClose, onSaved }: {
    open: boolean
    initial?: AiBudgetConfig
    onClose: () => void
    onSaved: () => void
}) {
    const [form, setForm] = useState<BudgetFormState>(emptyBudgetForm())
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (open) {
            if (initial) {
                setForm({
                    _id: initial._id?.toString(),
                    scopeType: initial.scopeType,
                    scopeKey: initial.scopeKey,
                    scopeLabel: initial.scopeLabel,
                    monthlyLimitUsd: initial.monthlyLimitUsd?.toString() ?? '',
                    textTokenMonthlyLimit: initial.textTokenMonthlyLimit?.toString() ?? '',
                    imageMonthlyLimit: initial.imageMonthlyLimit?.toString() ?? '',
                    warningThresholds: initial.warningThresholds.map(t => Math.round(t * 100)).join(', '),
                    hardStop: initial.hardStop,
                    enabled: initial.enabled,
                    preferredModel: initial.preferredModel ?? '',
                })
            } else {
                setForm(emptyBudgetForm())
            }
            setError(null)
        }
    }, [open, initial])

    function set<K extends keyof BudgetFormState>(key: K, val: BudgetFormState[K]) {
        setForm(f => ({ ...f, [key]: val }))
    }

    function onScopeTypeChange(t: AiBudgetScopeType) {
        if (t === 'site') {
            setForm(f => ({ ...f, scopeType: t, scopeKey: 'site', scopeLabel: 'Site-wide' }))
        } else if (t === 'department') {
            const code = DEPT_CODES[0]
            setForm(f => ({ ...f, scopeType: t, scopeKey: code, scopeLabel: DEPT_LABELS[code] ?? code.toUpperCase() }))
        } else if (t === 'feature') {
            const feat = Object.keys(FEATURE_LABELS)[0]
            setForm(f => ({ ...f, scopeType: t, scopeKey: feat, scopeLabel: FEATURE_LABELS[feat] ?? feat }))
        } else {
            setForm(f => ({ ...f, scopeType: t, scopeKey: '', scopeLabel: '' }))
        }
    }

    async function save() {
        setSaving(true)
        setError(null)
        try {
            const thresholds = form.warningThresholds
                .split(',')
                .map(s => parseFloat(s.trim()) / 100)
                .filter(n => !isNaN(n))

            const body: any = {
                _id: form._id,
                scopeType: form.scopeType,
                scopeKey: form.scopeKey,
                scopeLabel: form.scopeLabel,
                monthlyLimitUsd: form.monthlyLimitUsd ? parseFloat(form.monthlyLimitUsd) : undefined,
                textTokenMonthlyLimit: form.textTokenMonthlyLimit ? parseInt(form.textTokenMonthlyLimit, 10) : undefined,
                imageMonthlyLimit: form.imageMonthlyLimit ? parseInt(form.imageMonthlyLimit, 10) : undefined,
                warningThresholds: thresholds.length ? thresholds : [0.75, 0.90, 1.0],
                hardStop: form.hardStop,
                enabled: form.enabled,
                preferredModel: form.preferredModel || undefined,
            }

            const res = await fetch('/api/ai/budgets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            })
            const data = await res.json()
            if (!res.ok) {
                setError(data.error ?? 'Save failed')
            } else {
                onSaved()
                onClose()
            }
        } catch {
            setError('Network error')
        } finally {
            setSaving(false)
        }
    }

    const menuProps = { PaperProps: { style: { background: '#1a1a1a', color: '#ededed' } } }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            PaperProps={{
                style: {
                    background: '#111',
                    border: '1px solid rgba(219,0,29,0.32)',
                    borderTop: '2px solid var(--red)',
                    borderRadius: 0,
                    minWidth: 560,
                    maxWidth: 900,
                    width: '100%',
                    color: '#ededed',
                },
            }}
        >
            <DialogContent style={{ padding: '24px 28px 20px' }}>
                <Typography fontSize='0.6rem' fontWeight={700} letterSpacing={3} style={{ textTransform: 'uppercase', color: 'rgba(219,0,29,0.7)', marginBottom: 4 }}>
                    AI Administration
                </Typography>
                <Typography fontWeight={700} fontSize='0.9rem' letterSpacing={3} style={{ textTransform: 'uppercase', marginBottom: 20 }}>
                    {form._id ? 'Edit Budget' : 'Add Budget'}
                </Typography>

                <div style={{ display: 'flex', gap: 20 }}>
                    {/* Left: form */}
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>

                        {/* Scope type */}
                        <FormControl fullWidth sx={inputSx}>
                            <InputLabel>Applies to</InputLabel>
                            <Select
                                value={form.scopeType}
                                label='Applies to'
                                onChange={e => onScopeTypeChange(e.target.value as AiBudgetScopeType)}
                                MenuProps={menuProps}
                            >
                                {(Object.keys(SCOPE_TYPE_LABELS) as AiBudgetScopeType[]).map(t => (
                                    <MenuItem key={t} value={t}>{SCOPE_TYPE_LABELS[t]}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {/* Department dropdown */}
                        {form.scopeType === 'department' && (
                            <FormControl fullWidth sx={inputSx}>
                                <InputLabel>Department</InputLabel>
                                <Select
                                    value={form.scopeKey}
                                    label='Department'
                                    onChange={e => {
                                        const code = e.target.value
                                        setForm(f => ({ ...f, scopeKey: code, scopeLabel: DEPT_LABELS[code] ?? code.toUpperCase() }))
                                    }}
                                    MenuProps={menuProps}
                                >
                                    {DEPT_CODES.map(code => (
                                        <MenuItem key={code} value={code}>{DEPT_LABELS[code]}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}

                        {/* Feature dropdown */}
                        {form.scopeType === 'feature' && (
                            <FormControl fullWidth sx={inputSx}>
                                <InputLabel>Feature</InputLabel>
                                <Select
                                    value={form.scopeKey}
                                    label='Feature'
                                    onChange={e => {
                                        const feat = e.target.value
                                        setForm(f => ({ ...f, scopeKey: feat, scopeLabel: FEATURE_LABELS[feat] ?? feat }))
                                    }}
                                    MenuProps={menuProps}
                                >
                                    {Object.entries(FEATURE_LABELS).map(([feat, lbl]) => (
                                        <MenuItem key={feat} value={feat}>{lbl}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}

                        {/* Member / Role text fields */}
                        {(form.scopeType === 'member' || form.scopeType === 'role') && (
                            <div style={{ display: 'flex', gap: 10 }}>
                                <TextField
                                    label={form.scopeType === 'member' ? 'Member Discord ID' : 'ORBAT Role Name'}
                                    value={form.scopeKey}
                                    onChange={e => set('scopeKey', e.target.value)}
                                    sx={inputSx}
                                    style={{ flex: 1 }}
                                    helperText={form.scopeType === 'member' ? 'Found in member milpac or Discord profile' : 'Must match role name exactly'}
                                    FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                                />
                                <TextField
                                    label='Display Name'
                                    value={form.scopeLabel}
                                    onChange={e => set('scopeLabel', e.target.value)}
                                    sx={inputSx}
                                    style={{ flex: 1 }}
                                    helperText='Shown in the budget list'
                                    FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                                />
                            </div>
                        )}

                        {/* Limits */}
                        <div style={{ display: 'flex', gap: 10 }}>
                            <TextField
                                label='Monthly USD cap'
                                type='number'
                                value={form.monthlyLimitUsd}
                                onChange={e => set('monthlyLimitUsd', e.target.value)}
                                sx={inputSx}
                                style={{ flex: 1 }}
                                helperText='Leave blank for no limit'
                                FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                            />
                            <TextField
                                label='Monthly image limit'
                                type='number'
                                value={form.imageMonthlyLimit}
                                onChange={e => set('imageMonthlyLimit', e.target.value)}
                                sx={inputSx}
                                style={{ flex: 1 }}
                            />
                        </div>

                        <TextField
                            label='Monthly token limit (text features)'
                            type='number'
                            value={form.textTokenMonthlyLimit}
                            onChange={e => set('textTokenMonthlyLimit', e.target.value)}
                            sx={inputSx}
                            fullWidth
                        />

                        <TextField
                            label='Warn at (% of limit)'
                            value={form.warningThresholds}
                            onChange={e => set('warningThresholds', e.target.value)}
                            sx={inputSx}
                            fullWidth
                            helperText='Comma-separated, e.g. 75, 90, 100'
                            FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                        />

                        {/* Preferred model */}
                        <FormControl fullWidth sx={inputSx}>
                            <InputLabel>Preferred AI model</InputLabel>
                            <Select
                                value={form.preferredModel}
                                label='Preferred AI model'
                                onChange={e => set('preferredModel', e.target.value)}
                                MenuProps={menuProps}
                            >
                                {AI_MODELS.map(m => (
                                    <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={form.hardStop}
                                        onChange={e => set('hardStop', e.target.checked)}
                                        sx={{ '& .MuiSwitch-thumb': { background: 'var(--red)' }, '& .Mui-checked + .MuiSwitch-track': { background: 'rgba(219,0,29,0.5)' } }}
                                    />
                                }
                                label={<span style={{ fontSize: '0.75rem', color: 'rgba(237,237,237,0.6)' }}>Hard stop at limit</span>}
                            />
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={form.enabled}
                                        onChange={e => set('enabled', e.target.checked)}
                                        sx={{ '& .MuiSwitch-thumb': { background: 'var(--red)' }, '& .Mui-checked + .MuiSwitch-track': { background: 'rgba(219,0,29,0.5)' } }}
                                    />
                                }
                                label={<span style={{ fontSize: '0.75rem', color: 'rgba(237,237,237,0.6)' }}>Enabled</span>}
                            />
                        </div>

                        {error && <Typography fontSize='0.75rem' style={{ color: '#ff4444', marginTop: 4 }}>{error}</Typography>}

                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                            <button onClick={onClose} style={{ background: 'none', border: '1px solid rgba(237,237,237,0.15)', color: 'rgba(237,237,237,0.6)', padding: '7px 18px', cursor: 'pointer', fontSize: '0.78rem', letterSpacing: 1 }}>
                                CANCEL
                            </button>
                            <button onClick={save} disabled={saving} style={{ background: 'rgba(219,0,29,0.3)', border: '1px solid rgba(219,0,29,0.27)', color: saving ? 'rgba(237,237,237,0.4)' : '#ededed', padding: '7px 18px', cursor: saving ? 'not-allowed' : 'pointer', fontSize: '0.78rem', letterSpacing: 1 }}>
                                {saving ? 'SAVING…' : 'SAVE'}
                            </button>
                        </div>
                    </div>

                    {/* Right: cost reference */}
                    <CostReferencePanel />
                </div>
            </DialogContent>
        </Dialog>
    )
}

interface ScopeUsageMap {
    totals:    { costUsd: number; images: number; tokens: number }
    byFeature: Record<string, { costUsd: number; images: number; tokens: number }>
    byDept:    Record<string, { costUsd: number; images: number; tokens: number }>
    byMember:  Record<string, { costUsd: number; images: number; tokens: number }>
}

type UsageEntry = { costUsd: number; images: number; tokens: number }

function getBudgetUsage(b: AiBudgetConfig, map: ScopeUsageMap | null): UsageEntry | null {
    if (!map) return null
    const zero: UsageEntry = { costUsd: 0, images: 0, tokens: 0 }
    switch (b.scopeType) {
        case 'site':       return map.totals
        case 'feature':    return map.byFeature[b.scopeKey]  ?? zero
        case 'department': return map.byDept[b.scopeKey]     ?? zero
        case 'member':     return map.byMember[b.scopeKey]   ?? zero
        default:           return null
    }
}

function BudgetsTab() {
    const [budgets, setBudgets] = useState<AiBudgetConfig[]>([])
    const [loading, setLoading] = useState(true)
    const [usageMap, setUsageMap] = useState<ScopeUsageMap | null>(null)
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editTarget, setEditTarget] = useState<AiBudgetConfig | undefined>()
    const [deleting, setDeleting] = useState<string | null>(null)

    const load = useCallback(() => {
        setLoading(true)
        Promise.all([
            fetch('/api/ai/budgets').then(r => r.json()),
            fetch('/api/ai/usage?scope=month&groupBy=feature&limit=50').then(r => r.json()),
            fetch('/api/ai/usage?scope=month&groupBy=department&limit=20').then(r => r.json()),
            fetch('/api/ai/usage?scope=month&groupBy=member&limit=200').then(r => r.json()),
        ])
        .then(([budgetsData, featureData, deptData, memberData]) => {
            setBudgets(budgetsData.budgets ?? [])

            const byFeature: Record<string, UsageEntry> = {}
            for (const r of (featureData.summary ?? [])) {
                if (r._id) byFeature[r._id] = { costUsd: r.costUsd, images: r.images, tokens: r.tokens }
            }
            const byDept: Record<string, UsageEntry> = {}
            for (const r of (deptData.summary ?? [])) {
                if (r._id) byDept[r._id] = { costUsd: r.costUsd, images: r.images, tokens: r.tokens }
            }
            const byMember: Record<string, UsageEntry> = {}
            for (const r of (memberData.summary ?? [])) {
                if (r._id) byMember[r._id] = { costUsd: r.costUsd, images: r.images, tokens: r.tokens }
            }

            setUsageMap({
                totals:    featureData.totals ?? { costUsd: 0, images: 0, tokens: 0 },
                byFeature,
                byDept,
                byMember,
            })
        })
        .catch(console.error)
        .finally(() => setLoading(false))
    }, [])

    useEffect(() => { load() }, [load])

    async function deleteBudget(id: string) {
        setDeleting(id)
        await fetch(`/api/ai/budgets?id=${id}`, { method: 'DELETE' })
        setBudgets(prev => prev.filter(b => b._id?.toString() !== id))
        setDeleting(null)
    }

    const SCOPE_COLORS: Record<AiBudgetScopeType, string> = {
        site:       'rgba(219,0,29,0.8)',
        department: 'rgba(0,120,255,0.8)',
        role:       'rgba(140,0,200,0.8)',
        member:     'rgba(0,195,100,0.8)',
        feature:    'rgba(255,160,0,0.8)',
    }

    return (
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography fontSize='0.65rem' fontWeight={700} letterSpacing={3} style={{ textTransform: 'uppercase', color: 'rgba(237,237,237,0.3)' }}>
                    Budget Configurations
                </Typography>
                <button
                    onClick={() => { setEditTarget(undefined); setDialogOpen(true) }}
                    style={{ background: 'rgba(219,0,29,0.2)', border: '1px solid rgba(219,0,29,0.4)', color: '#ededed', padding: '5px 14px', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 700, letterSpacing: 1 }}
                >
                    + ADD BUDGET
                </button>
            </div>

            {loading && <CircularProgress size={20} style={{ color: 'var(--red)' }} />}

            {!loading && budgets.length === 0 && (
                <Typography fontSize='0.78rem' style={{ color: 'rgba(237,237,237,0.3)' }}>
                    No budgets configured. Add a site-wide cap to get started.
                </Typography>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {budgets.map(b => {
                    const u = getBudgetUsage(b, usageMap)
                    const hasLimit = b.monthlyLimitUsd !== undefined || b.imageMonthlyLimit !== undefined || b.textTokenMonthlyLimit !== undefined
                    return (
                        <div
                            key={b._id?.toString()}
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 12,
                                padding: '10px 14px',
                                background: b.enabled ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)',
                                border: '1px solid rgba(255,255,255,0.06)',
                                opacity: b.enabled ? 1 : 0.5,
                            }}
                        >
                            <span style={{
                                fontSize: '0.58rem', fontWeight: 700, letterSpacing: 1,
                                padding: '1px 7px',
                                background: `${SCOPE_COLORS[b.scopeType]}20`,
                                color: SCOPE_COLORS[b.scopeType],
                                textTransform: 'uppercase',
                                whiteSpace: 'nowrap',
                                marginTop: 3,
                            }}>
                                {b.scopeType}
                            </span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{b.scopeLabel}</div>
                                <div style={{ fontSize: '0.67rem', color: 'rgba(237,237,237,0.35)', marginTop: 2, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                    {b.monthlyLimitUsd !== undefined && <span>${b.monthlyLimitUsd}/mo cap</span>}
                                    {b.imageMonthlyLimit !== undefined && <span>{b.imageMonthlyLimit} imgs/mo</span>}
                                    {b.textTokenMonthlyLimit !== undefined && <span>{b.textTokenMonthlyLimit.toLocaleString()} tokens/mo</span>}
                                    {!hasLimit && <span style={{ color: 'rgba(237,237,237,0.2)' }}>No limits set</span>}
                                    <span>{b.hardStop ? '· Hard stop' : '· Soft warning'}</span>
                                    {b.preferredModel && (
                                        <span style={{ color: 'rgba(237,237,237,0.25)' }}>
                                            · {MODEL_SHORT[b.preferredModel] ?? b.preferredModel}
                                        </span>
                                    )}
                                </div>

                                {/* Usage bars (only when there's a limit and usage data) */}
                                {u && hasLimit && (
                                    <div style={{ marginTop: 7, display: 'flex', flexDirection: 'column', gap: 5 }}>
                                        {b.monthlyLimitUsd !== undefined && (
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.59rem', color: 'rgba(237,237,237,0.3)' }}>
                                                    <span>USD this month</span>
                                                    <span>${u.costUsd.toFixed(3)} / ${b.monthlyLimitUsd.toFixed(2)}</span>
                                                </div>
                                                <UsageBar used={u.costUsd} limit={b.monthlyLimitUsd} />
                                            </div>
                                        )}
                                        {b.textTokenMonthlyLimit !== undefined && (
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.59rem', color: 'rgba(237,237,237,0.3)' }}>
                                                    <span>Tokens this month</span>
                                                    <span>{u.tokens.toLocaleString()} / {b.textTokenMonthlyLimit.toLocaleString()}</span>
                                                </div>
                                                <UsageBar used={u.tokens} limit={b.textTokenMonthlyLimit} />
                                            </div>
                                        )}
                                        {b.imageMonthlyLimit !== undefined && (
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.59rem', color: 'rgba(237,237,237,0.3)' }}>
                                                    <span>Images this month</span>
                                                    <span>{u.images} / {b.imageMonthlyLimit}</span>
                                                </div>
                                                <UsageBar used={u.images} limit={b.imageMonthlyLimit} />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexShrink: 0, marginTop: 2 }}>
                                <button
                                    onClick={() => { setEditTarget(b); setDialogOpen(true) }}
                                    style={{ background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.5)', padding: '4px 12px', cursor: 'pointer', fontSize: '0.65rem', letterSpacing: 1 }}
                                >
                                    EDIT
                                </button>
                                <button
                                    onClick={() => deleteBudget(b._id!.toString())}
                                    disabled={deleting === b._id?.toString()}
                                    style={{ background: 'none', border: '1px solid rgba(219,0,29,0.2)', color: 'rgba(219,0,29,0.6)', padding: '4px 12px', cursor: 'pointer', fontSize: '0.65rem', letterSpacing: 1 }}
                                >
                                    {deleting === b._id?.toString() ? '…' : 'DELETE'}
                                </button>
                            </div>
                        </div>
                    )
                })}
            </div>

            <BudgetDialog
                open={dialogOpen}
                initial={editTarget}
                onClose={() => setDialogOpen(false)}
                onSaved={load}
            />
        </div>
    )
}

// ── Settings tab ───────────────────────────────────────────────────────────

interface SiteConfigData {
    config: AiSiteConfig
    providerStatus: { anthropic: boolean; openai: boolean }
}

function SettingsTab() {
    const [data, setData] = useState<SiteConfigData | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)

    useEffect(() => {
        fetch('/api/ai/config')
            .then(r => r.json())
            .then(setData)
            .catch(console.error)
            .finally(() => setLoading(false))
    }, [])

    async function save() {
        if (!data) return
        setSaving(true)
        setError(null)
        setSaved(false)
        try {
            const res = await fetch('/api/ai/config', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data.config),
            })
            const resp = await res.json()
            if (!res.ok) {
                setError(resp.error ?? 'Save failed')
            } else {
                setSaved(true)
                setTimeout(() => setSaved(false), 3000)
            }
        } catch {
            setError('Network error')
        } finally {
            setSaving(false)
        }
    }

    if (loading) return <div style={{ padding: 24 }}><CircularProgress size={20} style={{ color: 'var(--red)' }} /></div>
    if (!data) return null

    const { config, providerStatus } = data

    return (
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 680 }}>
            {/* Global toggle */}
            <div style={card()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <div style={labelStyle}>AI Features</div>
                        <div style={{ fontSize: '0.82rem', color: 'rgba(237,237,237,0.6)', marginTop: 2 }}>
                            Globally enable or disable all AI features site-wide.
                        </div>
                    </div>
                    <Switch
                        checked={config.globalEnabled}
                        onChange={e => setData(d => d && ({ ...d, config: { ...d.config, globalEnabled: e.target.checked } }))}
                        sx={{ '& .MuiSwitch-thumb': { background: 'var(--red)' }, '& .Mui-checked + .MuiSwitch-track': { background: 'rgba(219,0,29,0.5)' } }}
                    />
                </div>
            </div>

            {/* Provider status */}
            <div style={card()}>
                <div style={labelStyle}>Provider Status</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
                    {/* Anthropic */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <SmartToy sx={{ fontSize: 18, color: 'rgba(237,237,237,0.4)' }} />
                            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Anthropic Claude</span>
                            <ProviderDot active={providerStatus.anthropic} />
                        </div>
                        <Switch
                            checked={config.providers.anthropic.enabled}
                            onChange={e => setData(d => d && ({
                                ...d,
                                config: { ...d.config, providers: { ...d.config.providers, anthropic: { ...d.config.providers.anthropic, enabled: e.target.checked } } }
                            }))}
                            sx={{ '& .MuiSwitch-thumb': { background: 'var(--red)' }, '& .Mui-checked + .MuiSwitch-track': { background: 'rgba(219,0,29,0.5)' } }}
                        />
                    </div>
                    <TextField
                        label='Default Claude model'
                        value={config.providers.anthropic.defaultModel}
                        onChange={e => setData(d => d && ({
                            ...d,
                            config: { ...d.config, providers: { ...d.config.providers, anthropic: { ...d.config.providers.anthropic, defaultModel: e.target.value } } }
                        }))}
                        sx={inputSx}
                        size='small'
                        fullWidth
                        helperText='e.g. claude-sonnet-4-6, claude-haiku-4-5-20251001, claude-opus-4-7'
                        FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                    />

                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <SmartToy sx={{ fontSize: 18, color: 'rgba(237,237,237,0.4)' }} />
                            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>OpenAI</span>
                            <ProviderDot active={providerStatus.openai} />
                        </div>
                        <Switch
                            checked={config.providers.openai.enabled}
                            onChange={e => setData(d => d && ({
                                ...d,
                                config: { ...d.config, providers: { ...d.config.providers, openai: { ...d.config.providers.openai, enabled: e.target.checked } } }
                            }))}
                            sx={{ '& .MuiSwitch-thumb': { background: 'var(--red)' }, '& .Mui-checked + .MuiSwitch-track': { background: 'rgba(219,0,29,0.5)' } }}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <TextField
                            label='Default OpenAI text model'
                            value={config.providers.openai.defaultModel}
                            onChange={e => setData(d => d && ({
                                ...d,
                                config: { ...d.config, providers: { ...d.config.providers, openai: { ...d.config.providers.openai, defaultModel: e.target.value } } }
                            }))}
                            sx={inputSx}
                            size='small'
                            style={{ flex: 1 }}
                            helperText='e.g. gpt-4o-mini, gpt-4o'
                            FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                        />
                        <TextField
                            label='Default image model'
                            value={config.providers.openai.defaultImageModel}
                            onChange={e => setData(d => d && ({
                                ...d,
                                config: { ...d.config, providers: { ...d.config.providers, openai: { ...d.config.providers.openai, defaultImageModel: e.target.value } } }
                            }))}
                            sx={inputSx}
                            size='small'
                            style={{ flex: 1 }}
                            helperText='e.g. gpt-image-1'
                            FormHelperTextProps={{ style: { color: 'rgba(237,237,237,0.3)', fontSize: '0.65rem' } }}
                        />
                    </div>
                </div>
            </div>

            {error && <Typography fontSize='0.75rem' style={{ color: '#ff4444' }}>{error}</Typography>}
            {saved && <Typography fontSize='0.75rem' style={{ color: 'rgb(0,195,100)' }}>Settings saved.</Typography>}

            <button
                onClick={save}
                disabled={saving}
                style={{
                    alignSelf: 'flex-start',
                    background: 'rgba(219,0,29,0.3)',
                    border: '1px solid rgba(219,0,29,0.5)',
                    color: saving ? 'rgba(237,237,237,0.4)' : '#ededed',
                    padding: '8px 24px',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    letterSpacing: 2,
                }}
            >
                {saving ? 'SAVING…' : 'SAVE SETTINGS'}
            </button>
        </div>
    )
}

// ── Main component ─────────────────────────────────────────────────────────

export default function AIAdminTab() {
    const [tab, setTab] = useState(0)

    return (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ borderBottom: '1px solid var(--line-2)', padding: '0 24px' }}>
                <Tabs
                    value={tab}
                    onChange={(_, v) => setTab(v)}
                    TabIndicatorProps={{ style: { background: 'var(--red)', height: 2 } }}
                    sx={{ minHeight: 36 }}
                >
                    <Tab icon={<BarChart sx={{ fontSize: 14 }} />} iconPosition='start' label='Overview'  sx={tabSx} />
                    <Tab icon={<AttachMoney sx={{ fontSize: 14 }} />} iconPosition='start' label='Budgets' sx={tabSx} />
                    <Tab icon={<Settings sx={{ fontSize: 14 }} />} iconPosition='start' label='Settings'  sx={tabSx} />
                </Tabs>
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                {tab === 0 && <OverviewTab />}
                {tab === 1 && <BudgetsTab />}
                {tab === 2 && <SettingsTab />}
            </div>
        </div>
    )
}
