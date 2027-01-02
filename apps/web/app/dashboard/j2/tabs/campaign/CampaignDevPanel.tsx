'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { CircularProgress } from '@mui/material'
import { ArrowBack, Add, ExpandMore, ExpandLess } from '@mui/icons-material'
import ChecklistPanel from './ChecklistPanel'
import IntelPanel from './IntelPanel'
import OrbatChart from './OrbatChart'

// â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

const STATUS_COLORS: Record<J2Campaign['status'], string> = {
    planning: 'rgba(219,160,0,0.9)',
    active: 'rgba(0,200,80,0.9)',
    completed: 'rgba(100,150,237,0.9)',
    archived: 'rgba(180,180,180,0.5)',
}

// â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function formatDate(iso: string | Date) {
    return new Date(iso).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' })
}

// â”€â”€ Styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const lbl: React.CSSProperties = {
    fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.18em',
    textTransform: 'uppercase', color: 'rgba(219,0,29,0.6)',
}

const inputStyle: React.CSSProperties = {
    padding: '7px 10px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)',
    color: 'rgba(237,237,237,0.85)',
    fontSize: '0.82rem',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
}

// â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CampaignWithId extends Omit<J2Campaign, '_id'> {
    _id: string
}

interface WizardMsg {
    _id: string
    role: 'user' | 'assistant'
    content: string
    stage: number
    createdAt: string
}

// â”€â”€ Props â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface Props {
    userId: string
    isLead: boolean
}

// â”€â”€ Main Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function CampaignDevPanel({ userId, isLead }: Props) {
    const [campaigns, setCampaigns] = useState<CampaignWithId[]>([])
    const [loading, setLoading] = useState(true)
    const [selected, setSelected] = useState<CampaignWithId | null>(null)

    const fetchCampaigns = useCallback(async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/j2/campaigns')
            const data = await res.json()
            setCampaigns(data.campaigns ?? [])
        } catch { /* silently fail */ } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { fetchCampaigns() }, [fetchCampaigns])

    function handleCampaignUpdated(updated: CampaignWithId) {
        setSelected(updated)
        setCampaigns(prev => prev.map(c => c._id === updated._id ? updated : c))
    }

    if (selected) {
        return (
            <CampaignDetail
                campaign={selected}
                isLead={isLead}
                userId={userId}
                onBack={() => setSelected(null)}
                onUpdated={handleCampaignUpdated}
            />
        )
    }

    return (
        <CampaignList
            campaigns={campaigns}
            loading={loading}
            onSelect={setSelected}
            onCreated={(c) => {
                setCampaigns(prev => [c, ...prev])
                setSelected(c)
            }}
        />
    )
}

// â”€â”€ Campaign List â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CampaignListProps {
    campaigns: CampaignWithId[]
    loading: boolean
    onSelect: (c: CampaignWithId) => void
    onCreated: (c: CampaignWithId) => void
}

function CampaignList({ campaigns, loading, onSelect, onCreated }: CampaignListProps) {
    const [showForm, setShowForm] = useState(false)
    const [newTitle, setNewTitle] = useState('')
    const [newCodename, setNewCodename] = useState('')
    const [newSat, setNewSat] = useState(true)
    const [newSun, setNewSun] = useState(true)
    const [creating, setCreating] = useState(false)
    const [createError, setCreateError] = useState('')

    async function handleCreate() {
        if (!newTitle.trim()) { setCreateError('Title is required'); return }
        setCreating(true)
        setCreateError('')
        try {
            const branches: { id: string; name: string }[] = []
            if (newSat) branches.push({ id: 'sat', name: 'Saturday' })
            if (newSun) branches.push({ id: 'sun', name: 'Sunday' })

            const res = await fetch('/api/j2/campaigns', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: newTitle.trim(), codename: newCodename.trim() || undefined, branches }),
            })
            const data = await res.json()
            if (!data.ok) { setCreateError(data.error ?? 'Failed to create'); return }

            // Fetch the created campaign
            const cRes = await fetch(`/api/j2/campaigns/${data.id}`)
            const cData = await cRes.json()
            if (cData.campaign) {
                onCreated({ ...cData.campaign, _id: cData.campaign._id.toString?.() ?? cData.campaign._id })
            }
            setShowForm(false)
            setNewTitle('')
            setNewCodename('')
            setNewSat(true)
            setNewSun(true)
        } catch (e) {
            setCreateError(e instanceof Error ? e.message : 'Error')
        } finally {
            setCreating(false)
        }
    }

    return (
        <div style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <div style={lbl}>Campaign Development</div>
                <button
                    type='button'
                    onClick={() => setShowForm(v => !v)}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 14px', fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', background: 'rgba(219,0,29,0.12)', border: '1px solid rgba(219,0,29,0.3)', color: 'rgba(237,237,237,0.7)', cursor: 'pointer' }}
                >
                    <Add sx={{ fontSize: 13 }} /> New Campaign
                </button>
            </div>

            {showForm && (
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(219,0,29,0.25)', borderTop: '2px solid rgba(219,0,29,0.5)', padding: '16px 18px', marginBottom: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={lbl}>New Campaign</div>
                    <div>
                        <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.4)', marginBottom: 4 }}>Title *</div>
                        <input
                            autoFocus
                            value={newTitle}
                            onChange={e => setNewTitle(e.target.value)}
                            placeholder='Campaign titleâ€¦'
                            style={inputStyle}
                            onKeyDown={e => { if (e.key === 'Enter') handleCreate() }}
                        />
                    </div>
                    <div>
                        <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.4)', marginBottom: 4 }}>Codename (optional)</div>
                        <input
                            value={newCodename}
                            onChange={e => setNewCodename(e.target.value)}
                            placeholder='e.g. IRON WOLFâ€¦'
                            style={inputStyle}
                        />
                    </div>
                    <div>
                        <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.4)', marginBottom: 6 }}>Branches</div>
                        <div style={{ display: 'flex', gap: 16 }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'rgba(237,237,237,0.7)', cursor: 'pointer' }}>
                                <input type='checkbox' checked={newSat} onChange={e => setNewSat(e.target.checked)} style={{ accentColor: 'rgba(219,0,29,0.8)' }} />
                                Saturday
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'rgba(237,237,237,0.7)', cursor: 'pointer' }}>
                                <input type='checkbox' checked={newSun} onChange={e => setNewSun(e.target.checked)} style={{ accentColor: 'rgba(219,0,29,0.8)' }} />
                                Sunday
                            </label>
                        </div>
                    </div>
                    {createError && <div style={{ fontSize: '0.72rem', color: 'rgba(219,0,29,0.85)' }}>{createError}</div>}
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <button onClick={() => { setShowForm(false); setCreateError('') }} style={{ padding: '6px 14px', fontSize: '0.68rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>CANCEL</button>
                        <button onClick={handleCreate} disabled={creating} style={{ padding: '6px 14px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(219,0,29,0.18)', border: '1px solid rgba(219,0,29,0.45)', color: 'rgba(237,237,237,0.85)', cursor: creating ? 'default' : 'pointer', opacity: creating ? 0.6 : 1 }}>
                            {creating ? 'CREATINGâ€¦' : 'CREATE'}
                        </button>
                    </div>
                </div>
            )}

            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                    <CircularProgress size={22} sx={{ color: 'var(--red)' }} />
                </div>
            ) : campaigns.filter(c => c.status !== 'archived').length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', fontSize: '0.75rem', color: 'rgba(237,237,237,0.2)', fontStyle: 'italic' }}>
                    No campaigns yet. Create one to get started.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {campaigns.filter(c => c.status !== 'archived').map(c => (
                        <button
                            key={c._id}
                            type='button'
                            onClick={() => onSelect(c)}
                            style={{
                                display: 'flex', flexDirection: 'column', gap: 8,
                                padding: '14px 16px',
                                background: 'rgba(255,255,255,0.02)',
                                border: '1px solid rgba(255,255,255,0.06)',
                                borderLeft: '2px solid rgba(219,0,29,0.3)',
                                cursor: 'pointer', textAlign: 'left',
                                transition: 'background 0.12s',
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.04)')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)' }}>{c.title}</span>
                                {c.codename && (
                                    <span style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', padding: '2px 7px', background: 'rgba(219,0,29,0.1)', border: '1px solid rgba(219,0,29,0.3)', color: 'rgba(219,0,29,0.75)' }}>
                                        {c.codename}
                                    </span>
                                )}
                                <span style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.12em', padding: '2px 7px', background: `${STATUS_COLORS[c.status]}22`, border: `1px solid ${STATUS_COLORS[c.status]}55`, color: STATUS_COLORS[c.status] }}>
                                    {c.status.toUpperCase()}
                                </span>
                                {c.branches.map(b => (
                                    <span key={b.id} style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.08em', padding: '2px 6px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)' }}>
                                        {b.name}
                                    </span>
                                ))}
                            </div>
                            {/* Progress bar */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ flex: 1, height: 4, background: 'rgba(255,255,255,0.06)', position: 'relative' }}>
                                    <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(c.wizardStage / 10) * 100}%`, background: c.wizardComplete ? 'rgba(0,200,80,0.6)' : 'rgba(219,0,29,0.5)', transition: 'width 0.3s' }} />
                                </div>
                                <span style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.3)', whiteSpace: 'nowrap' }}>
                                    {c.wizardComplete ? 'Complete' : `Stage ${c.wizardStage}/10`}
                                </span>
                            </div>
                            <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.25)' }}>
                                Created {formatDate(c.createdAt)} Â· by {c.createdByName}
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

// â”€â”€ Campaign Detail â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CampaignDetailProps {
    campaign: CampaignWithId
    isLead: boolean
    userId: string
    onBack: () => void
    onUpdated: (c: CampaignWithId) => void
}

function CampaignDetail({ campaign, isLead, userId, onBack, onUpdated }: CampaignDetailProps) {
    const [activeDetailTab, setActiveDetailTab] = useState<'wizard' | 'orbat' | 'intel' | 'checklist'>('wizard')

    async function refreshCampaign() {
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}`)
            const data = await res.json()
            if (data.campaign) {
                onUpdated({ ...data.campaign, _id: data.campaign._id.toString?.() ?? data.campaign._id })
            }
        } catch { /* silently fail */ }
    }

    const tabSx = (active: boolean): React.CSSProperties => ({
        padding: '7px 18px', fontSize: '0.68rem', fontWeight: 700,
        letterSpacing: '0.1em', textTransform: 'uppercase',
        cursor: 'pointer', background: 'none', border: 'none',
        borderBottom: active ? '2px solid var(--red)' : '2px solid transparent',
        color: active ? 'rgba(237,237,237,0.9)' : 'rgba(237,237,237,0.4)',
        transition: 'color 0.12s',
    })

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
                <button type='button' onClick={onBack}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(237,237,237,0.4)', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em' }}
                >
                    <ArrowBack sx={{ fontSize: 14 }} /> Campaigns
                </button>
                <div style={{ width: 1, height: 18, background: 'rgba(255,255,255,0.1)' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)' }}>{campaign.title}</span>
                        {campaign.codename && (
                            <span style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', padding: '2px 7px', background: 'rgba(219,0,29,0.1)', border: '1px solid rgba(219,0,29,0.3)', color: 'rgba(219,0,29,0.75)' }}>
                                {campaign.codename}
                            </span>
                        )}
                        <span style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.12em', padding: '2px 7px', background: `${STATUS_COLORS[campaign.status]}22`, border: `1px solid ${STATUS_COLORS[campaign.status]}55`, color: STATUS_COLORS[campaign.status] }}>
                            {campaign.status.toUpperCase()}
                        </span>
                        {campaign.branches.map(b => (
                            <span key={b.id} style={{ fontSize: '0.58rem', padding: '2px 6px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)' }}>
                                {b.name}
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            {/* Sub-tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingLeft: 12, flexShrink: 0 }}>
                <button style={tabSx(activeDetailTab === 'wizard')} onClick={() => setActiveDetailTab('wizard')}>AI Wizard</button>
                <button style={tabSx(activeDetailTab === 'orbat')} onClick={() => setActiveDetailTab('orbat')}>ORBAT Editor</button>
                <button style={tabSx(activeDetailTab === 'intel')} onClick={() => setActiveDetailTab('intel')}>Intel</button>
                <button style={tabSx(activeDetailTab === 'checklist')} onClick={() => setActiveDetailTab('checklist')}>Checklist</button>
            </div>

            {/* Content */}
            <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                {activeDetailTab === 'wizard' && (
                    <WizardView campaign={campaign} isLead={isLead} onUpdated={onUpdated} onRefresh={refreshCampaign} />
                )}
                {activeDetailTab === 'orbat' && (
                    <OrbatChart
                        units={campaign.orbatUnits}
                        campaignId={String(campaign._id)}
                        isLead={isLead}
                        onSaved={(units) => onUpdated({ ...campaign, orbatUnits: units })}
                    />
                )}
                {activeDetailTab === 'intel' && (
                    <IntelPanel campaign={campaign} isLead={isLead} />
                )}
                {activeDetailTab === 'checklist' && (
                    <ChecklistPanel campaign={campaign} isLead={isLead} meId={userId} meName={userId} onUpdated={onUpdated} />
                )}
            </div>
        </div>
    )
}

// â”€â”€ Wizard View â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface WizardViewProps {
    campaign: CampaignWithId
    isLead: boolean
    onUpdated: (c: CampaignWithId) => void
    onRefresh: () => void
}

function WizardView({ campaign, onUpdated, onRefresh }: WizardViewProps) {
    const [messages, setMessages] = useState<WizardMsg[]>([])
    const [loadingMsgs, setLoadingMsgs] = useState(true)
    const [input, setInput] = useState('')
    const [sending, setSending] = useState(false)
    const [stageJumpModal, setStageJumpModal] = useState<number | null>(null)
    const [expandedDecision, setExpandedDecision] = useState<number | null>(null)
    const [completionBanner, setCompletionBanner] = useState<{ stage: number; stageName: string } | null>(null)

    const currentStage = campaign.wizardComplete ? 10 : Math.max(campaign.wizardStage, 1)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    const fetchMessages = useCallback(async () => {
        setLoadingMsgs(true)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}/messages`)
            const data = await res.json()
            setMessages(data.messages ?? [])
        } catch { /* silently fail */ } finally {
            setLoadingMsgs(false)
        }
    }, [campaign._id])

    useEffect(() => { fetchMessages() }, [fetchMessages])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    async function sendMessage() {
        if (!input.trim() || sending) return
        const text = input.trim()
        setInput('')
        setSending(true)

        // Optimistically add user message
        const tempId = `temp-${Date.now()}`
        setMessages(prev => [...prev, { _id: tempId, role: 'user', content: text, stage: currentStage, createdAt: new Date().toISOString() }])

        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}/wizard`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text, stage: currentStage }),
            })
            const data = await res.json()

            // Remove temp message and reload from server
            await fetchMessages()

            if (data.stageComplete && data.decision) {
                setCompletionBanner({ stage: data.decision.stage, stageName: data.decision.stageName })
                onRefresh()
            }
        } catch { /* silently fail */ } finally {
            setSending(false)
        }
    }

    async function skipStage() {
        // Advance stage without AI interaction
        const nextStage = Math.min(currentStage + 1, 10)
        await fetch(`/api/j2/campaigns/${campaign._id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ wizardStage: nextStage }),
        })
        onRefresh()
    }

    async function jumpToStage(stage: number) {
        setStageJumpModal(null)
        await fetch(`/api/j2/campaigns/${campaign._id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ wizardStage: stage }),
        })
        onRefresh()
        onUpdated({ ...campaign, wizardStage: stage })
    }

    const stageMessages = messages.filter(m => m.stage === currentStage)

    return (
        <div style={{ display: 'flex', height: '100%' }}>
            {/* Left: Conversation */}
            <div style={{ flex: '0 0 60%', display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(255,255,255,0.06)' }}>
                {/* Stage header */}
                <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, background: 'rgba(0,0,0,0.12)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', padding: '3px 8px', background: 'rgba(219,0,29,0.12)', border: '1px solid rgba(219,0,29,0.35)', color: 'rgba(219,0,29,0.85)' }}>
                            {campaign.wizardComplete ? 'COMPLETE' : `STAGE ${currentStage}/10`}
                        </span>
                        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'rgba(237,237,237,0.7)' }}>
                            {STAGE_NAMES[currentStage] ?? ''}
                        </span>
                    </div>
                    {/* 10-stage progress bar */}
                    <div style={{ display: 'flex', gap: 2 }}>
                        {Array.from({ length: 10 }, (_, i) => i + 1).map(s => {
                            const isComplete = campaign.decisions.some(d => d.stage === s)
                            const isCurrent = s === currentStage && !campaign.wizardComplete
                            return (
                                <div key={s} style={{
                                    flex: 1, height: 4,
                                    background: isComplete ? 'rgba(0,200,80,0.6)' : isCurrent ? 'rgba(219,0,29,0.6)' : 'rgba(255,255,255,0.08)',
                                    transition: 'background 0.2s',
                                }} />
                            )
                        })}
                    </div>
                </div>

                {/* Completion banner */}
                {completionBanner && (
                    <div style={{ padding: '10px 16px', background: 'rgba(0,200,80,0.08)', borderBottom: '1px solid rgba(0,200,80,0.25)', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                        <span style={{ flex: 1, fontSize: '0.78rem', color: 'rgba(0,200,80,0.9)', fontWeight: 600 }}>
                            Stage {completionBanner.stage} complete â€” {completionBanner.stageName}
                        </span>
                        <button
                            onClick={() => { setCompletionBanner(null) }}
                            style={{ padding: '4px 12px', fontSize: '0.65rem', fontWeight: 700, background: 'rgba(0,200,80,0.15)', border: '1px solid rgba(0,200,80,0.4)', color: 'rgba(0,200,80,0.9)', cursor: 'pointer' }}
                        >
                            Next Stage â†’
                        </button>
                    </div>
                )}

                {/* Messages */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {loadingMsgs ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
                            <CircularProgress size={18} sx={{ color: 'var(--red)' }} />
                        </div>
                    ) : stageMessages.length === 0 && !campaign.wizardComplete ? (
                        <div style={{ padding: '20px 0', textAlign: 'center', fontSize: '0.75rem', color: 'rgba(237,237,237,0.2)', fontStyle: 'italic' }}>
                            Send a message to start this stage, or describe what you have in mind.
                        </div>
                    ) : campaign.wizardComplete ? (
                        <div style={{ padding: '24px 0', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'rgba(0,200,80,0.85)', marginBottom: 6 }}>
                                All 10 stages complete.
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'rgba(237,237,237,0.4)' }}>
                                Campaign design document ready. Review decisions in the right panel.
                            </div>
                        </div>
                    ) : (
                        stageMessages.map(m => (
                            <div key={m._id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                                <div style={{
                                    maxWidth: '80%',
                                    padding: '10px 14px',
                                    background: m.role === 'user' ? 'rgba(219,0,29,0.12)' : 'rgba(255,255,255,0.04)',
                                    border: `1px solid ${m.role === 'user' ? 'rgba(219,0,29,0.3)' : 'rgba(255,255,255,0.08)'}`,
                                    fontSize: '0.82rem',
                                    color: 'rgba(237,237,237,0.85)',
                                    lineHeight: 1.6,
                                    whiteSpace: 'pre-wrap',
                                }}>
                                    {m.content}
                                </div>
                            </div>
                        ))
                    )}
                    {sending && (
                        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                            <div style={{ padding: '10px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', fontSize: '0.78rem', color: 'rgba(237,237,237,0.4)', fontStyle: 'italic' }}>
                                Thinkingâ€¦
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                {!campaign.wizardComplete && (
                    <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <textarea
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder='Type your responseâ€¦'
                            rows={3}
                            style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                        />
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                                type='button'
                                onClick={skipStage}
                                style={{ padding: '6px 14px', fontSize: '0.65rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.3)', cursor: 'pointer' }}
                            >
                                Skip Stage
                            </button>
                            <button
                                type='button'
                                onClick={sendMessage}
                                disabled={!input.trim() || sending}
                                style={{ padding: '6px 16px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(219,0,29,0.18)', border: '1px solid rgba(219,0,29,0.45)', color: 'rgba(237,237,237,0.85)', cursor: !input.trim() || sending ? 'default' : 'pointer', opacity: !input.trim() || sending ? 0.5 : 1 }}
                            >
                                {sending ? 'Sendingâ€¦' : 'Send'}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Right: Stage progress + Decisions */}
            <div style={{ flex: '0 0 40%', display: 'flex', flexDirection: 'column', overflowY: 'auto', padding: '14px 16px', gap: 4 }}>
                <div style={{ ...lbl, marginBottom: 8 }}>Stage Progress</div>
                {Array.from({ length: 10 }, (_, i) => i + 1).map(s => {
                    const isComplete = campaign.decisions.some(d => d.stage === s)
                    const isCurrent = s === currentStage && !campaign.wizardComplete
                    const decision = campaign.decisions.find(d => d.stage === s)
                    const expanded = expandedDecision === s

                    return (
                        <div key={s} style={{ border: '1px solid rgba(255,255,255,0.06)', marginBottom: 2 }}>
                            <div
                                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: isComplete ? 'rgba(0,200,80,0.04)' : isCurrent ? 'rgba(219,0,29,0.06)' : 'transparent', cursor: isComplete ? 'pointer' : 'default' }}
                                onClick={() => isComplete && setExpandedDecision(expanded ? null : s)}
                            >
                                <span style={{ fontSize: '0.88rem', color: isComplete ? 'rgba(0,200,80,0.8)' : isCurrent ? 'rgba(219,0,29,0.7)' : 'rgba(237,237,237,0.2)' }}>
                                    {isComplete ? 'âœ“' : isCurrent ? 'â—‰' : 'â—‹'}
                                </span>
                                <span style={{ flex: 1, fontSize: '0.75rem', fontWeight: isCurrent ? 700 : 400, color: isComplete ? 'rgba(237,237,237,0.7)' : isCurrent ? 'rgba(237,237,237,0.85)' : 'rgba(237,237,237,0.3)' }}>
                                    {s}. {STAGE_NAMES[s]}
                                </span>
                                {isComplete && (
                                    expanded ? <ExpandLess sx={{ fontSize: 14, color: 'rgba(237,237,237,0.3)' }} /> : <ExpandMore sx={{ fontSize: 14, color: 'rgba(237,237,237,0.3)' }} />
                                )}
                                {!isComplete && s !== currentStage && (
                                    <button
                                        type='button'
                                        onClick={e => { e.stopPropagation(); setStageJumpModal(s) }}
                                        style={{ fontSize: '0.58rem', padding: '2px 7px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.3)', cursor: 'pointer' }}
                                    >
                                        Jump
                                    </button>
                                )}
                            </div>
                            {isComplete && expanded && decision && (
                                <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '0.75rem', color: 'rgba(237,237,237,0.6)', lineHeight: 1.7, whiteSpace: 'pre-wrap', maxHeight: 300, overflowY: 'auto', background: 'rgba(0,0,0,0.1)' }}>
                                    {decision.summary}
                                </div>
                            )}
                        </div>
                    )
                })}
            </div>

            {/* Stage jump confirm modal */}
            {stageJumpModal !== null && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ background: '#0f0f10', border: '1px solid rgba(219,0,29,0.3)', borderTop: '2px solid rgba(219,0,29,0.7)', padding: '24px 28px', maxWidth: 400, width: '90%', display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, textTransform: 'uppercase', color: 'rgba(237,237,237,0.9)' }}>Jump to Stage {stageJumpModal}?</div>
                        <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.5)', lineHeight: 1.65 }}>
                            This will switch the active stage to <strong style={{ color: 'rgba(237,237,237,0.75)' }}>{STAGE_NAMES[stageJumpModal]}</strong>. Your current conversation will be preserved.
                        </div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button onClick={() => setStageJumpModal(null)} style={{ padding: '7px 16px', fontSize: '0.72rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>CANCEL</button>
                            <button onClick={() => jumpToStage(stageJumpModal!)} style={{ padding: '7px 16px', fontSize: '0.72rem', fontWeight: 700, background: 'rgba(219,0,29,0.2)', border: '1px solid rgba(219,0,29,0.5)', color: 'rgba(237,237,237,0.85)', cursor: 'pointer' }}>JUMP</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

