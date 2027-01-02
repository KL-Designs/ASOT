'use client'

import { useState, useEffect, useCallback } from 'react'
import { CircularProgress } from '@mui/material'
import { Add } from '@mui/icons-material'

// ── Types ─────────────────────────────────────────────────────────────────────

interface CampaignWithId extends Omit<J2Campaign, '_id'> {
    _id: string
}

interface IntelEntry extends Omit<J2CampaignIntel, '_id'> {
    _id: string
}

interface Props {
    campaign: CampaignWithId
    isLead: boolean
}

// ── Constants ─────────────────────────────────────────────────────────────────

const CLASSIFICATION_COLORS: Record<J2CampaignIntel['classification'], string> = {
    top_secret: 'rgba(219,0,29,0.9)',
    secret: 'rgba(219,120,0,0.9)',
    confidential: 'rgba(200,190,0,0.9)',
    unclassified: 'rgba(160,160,160,0.7)',
}

const CLASSIFICATION_LABELS: Record<J2CampaignIntel['classification'], string> = {
    top_secret: 'TOP SECRET',
    secret: 'SECRET',
    confidential: 'CONFIDENTIAL',
    unclassified: 'UNCLASSIFIED',
}

const CONFIDENCE_COLORS: Record<J2CampaignIntel['confidence'], string> = {
    confirmed: 'rgba(0,200,80,0.85)',
    probable: 'rgba(60,160,255,0.85)',
    possible: 'rgba(200,190,0,0.8)',
    speculative: 'rgba(160,160,160,0.6)',
}

const STATUS_COLORS: Record<J2CampaignIntel['status'], string> = {
    draft: 'rgba(160,160,160,0.6)',
    submitted: 'rgba(60,160,255,0.85)',
    approved: 'rgba(0,200,80,0.85)',
    rejected: 'rgba(219,0,29,0.85)',
}

const ENTRY_TYPE_LABELS: Record<J2CampaignIntel['entryType'], string> = {
    unit: 'Unit',
    location: 'Location',
    document: 'Document',
    npc: 'NPC',
    event: 'Event',
    other: 'Other',
}

// ── Shared Styles ─────────────────────────────────────────────────────────────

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

const fieldLabel: React.CSSProperties = {
    fontSize: '0.6rem', color: 'rgba(237,237,237,0.4)', marginBottom: 3,
    fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(d: string | Date) {
    return new Date(d).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Badge({ label, color }: { label: string; color: string }) {
    return (
        <span style={{
            fontSize: '0.52rem', fontWeight: 700, letterSpacing: '0.12em',
            padding: '2px 6px',
            background: `${color}22`,
            border: `1px solid ${color}55`,
            color,
        }}>
            {label}
        </span>
    )
}

// ── Main Panel ────────────────────────────────────────────────────────────────

export default function IntelPanel({ campaign, isLead }: Props) {
    const [entries, setEntries] = useState<IntelEntry[]>([])
    const [loading, setLoading] = useState(true)
    const [selected, setSelected] = useState<IntelEntry | null>(null)
    const [isEditing, setIsEditing] = useState(false)
    const [searchText, setSearchText] = useState('')
    const [filterTruth, setFilterTruth] = useState<'all' | 'staff' | 'player'>('all')
    const [filterType, setFilterType] = useState<J2CampaignIntel['entryType'] | 'all'>('all')
    const [filterStatus, setFilterStatus] = useState<J2CampaignIntel['status'] | 'all'>('all')
    const [showGenerateModal, setShowGenerateModal] = useState(false)

    const fetchEntries = useCallback(async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}/intel`)
            const data = await res.json()
            setEntries(data.entries ?? [])
        } catch { /* silently fail */ } finally {
            setLoading(false)
        }
    }, [campaign._id])

    useEffect(() => { fetchEntries() }, [fetchEntries])

    function handleSelect(entry: IntelEntry) {
        setSelected(entry)
        setIsEditing(false)
    }

    function handleNewEntry() {
        setSelected(null)
        setIsEditing(true)
    }

    function handleSaved(entry: IntelEntry) {
        setEntries(prev => {
            const idx = prev.findIndex(e => e._id === entry._id)
            return idx >= 0 ? prev.map(e => e._id === entry._id ? entry : e) : [entry, ...prev]
        })
        setSelected(entry)
        setIsEditing(false)
    }

    function handleCreated(entry: IntelEntry) {
        setEntries(prev => [entry, ...prev])
        setSelected(entry)
        setIsEditing(false)
    }

    function handleDeleted(id: string) {
        setEntries(prev => prev.filter(e => e._id !== id))
        if (selected?._id === id) { setSelected(null); setIsEditing(false) }
    }

    function handleGenerated(newEntries: IntelEntry[]) {
        setEntries(prev => [...newEntries, ...prev])
        setShowGenerateModal(false)
    }

    function handleReviewed(updated: IntelEntry) {
        setEntries(prev => prev.map(e => e._id === updated._id ? updated : e))
        setSelected(updated)
    }

    const filtered = entries.filter(e => {
        if (searchText && !e.title.toLowerCase().includes(searchText.toLowerCase())) return false
        if (filterTruth === 'staff' && !e.isStaffTruth) return false
        if (filterTruth === 'player' && e.isStaffTruth) return false
        if (filterType !== 'all' && e.entryType !== filterType) return false
        if (filterStatus !== 'all' && e.status !== filterStatus) return false
        return true
    })

    return (
        <div style={{ display: 'flex', height: '100%' }}>
            {/* Left pane — list */}
            <div style={{ flex: '0 0 60%', borderRight: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column' }}>
                {/* Toolbar */}
                <div style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                            value={searchText}
                            onChange={e => setSearchText(e.target.value)}
                            placeholder='Search by title…'
                            style={{ ...inputStyle, flex: 1 }}
                        />
                        <button
                            type='button'
                            onClick={handleNewEntry}
                            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', fontSize: '0.62rem', fontWeight: 700, background: 'rgba(219,0,29,0.1)', border: '1px solid rgba(219,0,29,0.3)', color: 'rgba(219,0,29,0.75)', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
                        >
                            <Add sx={{ fontSize: 12 }} /> New Entry
                        </button>
                        <button
                            type='button'
                            onClick={() => setShowGenerateModal(true)}
                            style={{ padding: '6px 12px', fontSize: '0.62rem', fontWeight: 700, background: 'rgba(60,100,237,0.1)', border: '1px solid rgba(60,100,237,0.3)', color: 'rgba(100,150,237,0.85)', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
                        >
                            AI Generate
                        </button>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(['all', 'staff', 'player'] as const).map(v => (
                            <button key={v} onClick={() => setFilterTruth(v)}
                                style={{ padding: '3px 8px', fontSize: '0.58rem', fontWeight: 700, cursor: 'pointer', background: filterTruth === v ? 'rgba(219,0,29,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${filterTruth === v ? 'rgba(219,0,29,0.4)' : 'rgba(255,255,255,0.08)'}`, color: filterTruth === v ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.35)' }}>
                                {v === 'all' ? 'All' : v === 'staff' ? 'Staff Truth' : 'Player Intel'}
                            </button>
                        ))}
                        <div style={{ width: 1, background: 'rgba(255,255,255,0.08)', margin: '0 2px' }} />
                        {(['all', 'unit', 'location', 'document', 'npc', 'event', 'other'] as const).map(v => (
                            <button key={v} onClick={() => setFilterType(v)}
                                style={{ padding: '3px 8px', fontSize: '0.58rem', fontWeight: 700, cursor: 'pointer', background: filterType === v ? 'rgba(219,0,29,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${filterType === v ? 'rgba(219,0,29,0.4)' : 'rgba(255,255,255,0.08)'}`, color: filterType === v ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.35)' }}>
                                {v === 'all' ? 'All Types' : ENTRY_TYPE_LABELS[v]}
                            </button>
                        ))}
                        <div style={{ width: 1, background: 'rgba(255,255,255,0.08)', margin: '0 2px' }} />
                        {(['all', 'draft', 'submitted', 'approved', 'rejected'] as const).map(v => (
                            <button key={v} onClick={() => setFilterStatus(v)}
                                style={{ padding: '3px 8px', fontSize: '0.58rem', fontWeight: 700, cursor: 'pointer', background: filterStatus === v ? 'rgba(219,0,29,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${filterStatus === v ? 'rgba(219,0,29,0.4)' : 'rgba(255,255,255,0.08)'}`, color: filterStatus === v ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.35)' }}>
                                {v === 'all' ? 'All Status' : v.charAt(0).toUpperCase() + v.slice(1)}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Entry list */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {loading ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
                            <CircularProgress size={18} sx={{ color: 'var(--red)' }} />
                        </div>
                    ) : filtered.length === 0 ? (
                        <div style={{ padding: '24px 0', textAlign: 'center', fontSize: '0.75rem', color: 'rgba(237,237,237,0.2)', fontStyle: 'italic' }}>
                            No intel entries match your filters.
                        </div>
                    ) : (
                        filtered.map(entry => (
                            <button
                                key={entry._id}
                                type='button'
                                onClick={() => handleSelect(entry)}
                                style={{
                                    display: 'flex', flexDirection: 'column', gap: 5,
                                    padding: '10px 12px', textAlign: 'left',
                                    background: selected?._id === entry._id ? 'rgba(219,0,29,0.07)' : 'rgba(255,255,255,0.02)',
                                    border: `1px solid ${selected?._id === entry._id ? 'rgba(219,0,29,0.3)' : 'rgba(255,255,255,0.05)'}`,
                                    cursor: 'pointer',
                                }}
                                onMouseEnter={e => { if (selected?._id !== entry._id) e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}
                                onMouseLeave={e => { if (selected?._id !== entry._id) e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                            >
                                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                                    <Badge label={CLASSIFICATION_LABELS[entry.classification]} color={CLASSIFICATION_COLORS[entry.classification]} />
                                    <Badge label={ENTRY_TYPE_LABELS[entry.entryType]} color='rgba(160,160,180,0.7)' />
                                    <Badge label={entry.confidence.toUpperCase()} color={CONFIDENCE_COLORS[entry.confidence]} />
                                    <Badge label={entry.status.toUpperCase()} color={STATUS_COLORS[entry.status]} />
                                    {entry.isStaffTruth ? (
                                        <span style={{ fontSize: '0.5rem', padding: '2px 5px', background: 'rgba(219,0,29,0.08)', border: '1px solid rgba(219,0,29,0.25)', color: 'rgba(219,0,29,0.6)', fontWeight: 700, letterSpacing: '0.1em' }}>STAFF TRUTH</span>
                                    ) : (
                                        <span style={{ fontSize: '0.5rem', padding: '2px 5px', background: 'rgba(60,160,255,0.06)', border: '1px solid rgba(60,160,255,0.2)', color: 'rgba(60,160,255,0.6)', fontWeight: 700, letterSpacing: '0.1em' }}>PLAYER INTEL</span>
                                    )}
                                    {entry.aiGenerated && (
                                        <span style={{ fontSize: '0.5rem', padding: '2px 5px', background: 'rgba(100,60,200,0.08)', border: '1px solid rgba(100,60,200,0.25)', color: 'rgba(140,100,237,0.7)', fontWeight: 700, letterSpacing: '0.1em' }}>AI</span>
                                    )}
                                </div>
                                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(237,237,237,0.88)' }}>{entry.title}</div>
                                <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.3)' }}>{formatDate(entry.createdAt)} · {entry.submittedByName}</div>
                            </button>
                        ))
                    )}
                </div>
            </div>

            {/* Right pane — detail / edit */}
            <div style={{ flex: '0 0 40%', overflowY: 'auto', padding: '14px 16px' }}>
                {isEditing ? (
                    <EditForm
                        campaign={campaign}
                        entry={selected ?? undefined}
                        onSaved={handleSaved}
                        onCreated={handleCreated}
                        onCancel={() => { setIsEditing(false); if (!selected) setIsEditing(false) }}
                    />
                ) : selected ? (
                    <EntryDetail
                        campaign={campaign}
                        entry={selected}
                        isLead={isLead}
                        onEdit={() => setIsEditing(true)}
                        onDeleted={handleDeleted}
                        onReviewed={handleReviewed}
                    />
                ) : (
                    <div style={{ padding: '24px 0', textAlign: 'center', fontSize: '0.75rem', color: 'rgba(237,237,237,0.2)', fontStyle: 'italic' }}>
                        Select an entry or create a new one.
                    </div>
                )}
            </div>

            {showGenerateModal && (
                <GenerateModal
                    campaign={campaign}
                    onGenerated={handleGenerated}
                    onClose={() => setShowGenerateModal(false)}
                />
            )}
        </div>
    )
}

// ── Entry Detail ──────────────────────────────────────────────────────────────

interface EntryDetailProps {
    campaign: CampaignWithId
    entry: IntelEntry
    isLead: boolean
    onEdit: () => void
    onDeleted: (id: string) => void
    onReviewed: (updated: IntelEntry) => void
}

function EntryDetail({ campaign, entry, isLead, onEdit, onDeleted, onReviewed }: EntryDetailProps) {
    const [deleteConfirm, setDeleteConfirm] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [reviewNotes, setReviewNotes] = useState('')
    const [reviewing, setReviewing] = useState(false)
    const [reviewError, setReviewError] = useState('')
    const [submitting, setSubmitting] = useState(false)

    async function handleDelete() {
        setDeleting(true)
        try {
            await fetch(`/api/j2/campaigns/${campaign._id}/intel?id=${entry._id}`, { method: 'DELETE' })
            onDeleted(entry._id)
        } catch { /* silently fail */ } finally {
            setDeleting(false)
        }
    }

    async function handleSubmit() {
        setSubmitting(true)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}/intel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ _id: entry._id, status: 'submitted' }),
            })
            if (res.ok) {
                onReviewed({ ...entry, status: 'submitted' })
            }
        } catch { /* silently fail */ } finally {
            setSubmitting(false)
        }
    }

    async function handleReview(action: 'approve' | 'reject') {
        setReviewing(true)
        setReviewError('')
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}/intel/review`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: entry._id, action, notes: reviewNotes }),
            })
            const data = await res.json()
            if (!data.ok) { setReviewError(data.error ?? 'Failed'); return }
            onReviewed({
                ...entry,
                status: action === 'approve' ? 'approved' : 'rejected',
                reviewNotes,
            })
        } catch (e) {
            setReviewError(e instanceof Error ? e.message : 'Error')
        } finally {
            setReviewing(false)
        }
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ flex: 1, fontSize: '0.92rem', fontWeight: 700, color: 'rgba(237,237,237,0.92)', lineHeight: 1.4 }}>{entry.title}</div>
                <button onClick={onEdit}
                    style={{ padding: '4px 12px', fontSize: '0.6rem', fontWeight: 700, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(237,237,237,0.5)', cursor: 'pointer', flexShrink: 0 }}>
                    EDIT
                </button>
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <Badge label={CLASSIFICATION_LABELS[entry.classification]} color={CLASSIFICATION_COLORS[entry.classification]} />
                <Badge label={ENTRY_TYPE_LABELS[entry.entryType]} color='rgba(160,160,180,0.7)' />
                <Badge label={entry.confidence.toUpperCase()} color={CONFIDENCE_COLORS[entry.confidence]} />
                <Badge label={entry.status.toUpperCase()} color={STATUS_COLORS[entry.status]} />
                {entry.isStaffTruth ? (
                    <span style={{ fontSize: '0.5rem', padding: '2px 5px', background: 'rgba(219,0,29,0.08)', border: '1px solid rgba(219,0,29,0.25)', color: 'rgba(219,0,29,0.6)', fontWeight: 700, letterSpacing: '0.1em' }}>STAFF TRUTH</span>
                ) : (
                    <span style={{ fontSize: '0.5rem', padding: '2px 5px', background: 'rgba(60,160,255,0.06)', border: '1px solid rgba(60,160,255,0.2)', color: 'rgba(60,160,255,0.6)', fontWeight: 700, letterSpacing: '0.1em' }}>PLAYER INTEL</span>
                )}
            </div>

            <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.75)', lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', padding: '10px 12px' }}>
                {entry.content}
            </div>

            {entry.playerContent && (
                <div>
                    <div style={{ ...lbl, marginBottom: 6 }}>Player-Visible Content</div>
                    <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.6)', lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'rgba(60,160,255,0.03)', border: '1px solid rgba(60,160,255,0.12)', padding: '10px 12px' }}>
                        {entry.playerContent}
                    </div>
                </div>
            )}

            {entry.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {entry.tags.map(t => (
                        <span key={t} style={{ fontSize: '0.6rem', padding: '2px 7px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)' }}>{t}</span>
                    ))}
                </div>
            )}

            <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.3)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div>Submitted by {entry.submittedByName} · {formatDate(entry.createdAt)}</div>
                {entry.reviewedByName && (
                    <div>Reviewed by {entry.reviewedByName} · {entry.reviewNotes ? `"${entry.reviewNotes}"` : ''}</div>
                )}
                {entry.aiGenerated && <div style={{ color: 'rgba(140,100,237,0.6)' }}>AI-generated entry</div>}
            </div>

            {entry.status === 'draft' && (
                <button onClick={handleSubmit} disabled={submitting}
                    style={{ padding: '7px 14px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(60,160,255,0.12)', border: '1px solid rgba(60,160,255,0.35)', color: 'rgba(60,160,255,0.85)', cursor: submitting ? 'default' : 'pointer', opacity: submitting ? 0.6 : 1 }}>
                    {submitting ? 'SUBMITTING…' : 'SUBMIT FOR REVIEW'}
                </button>
            )}

            {isLead && entry.status === 'submitted' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.08)', padding: '12px 14px' }}>
                    <div style={lbl}>Review</div>
                    <div>
                        <div style={fieldLabel}>Notes (optional)</div>
                        <textarea
                            value={reviewNotes}
                            onChange={e => setReviewNotes(e.target.value)}
                            rows={2}
                            style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
                        />
                    </div>
                    {reviewError && <div style={{ fontSize: '0.72rem', color: 'rgba(219,0,29,0.85)' }}>{reviewError}</div>}
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => handleReview('approve')} disabled={reviewing}
                            style={{ flex: 1, padding: '7px 12px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(0,200,80,0.12)', border: '1px solid rgba(0,200,80,0.4)', color: 'rgba(0,200,80,0.85)', cursor: reviewing ? 'default' : 'pointer', opacity: reviewing ? 0.6 : 1 }}>
                            APPROVE
                        </button>
                        <button onClick={() => handleReview('reject')} disabled={reviewing}
                            style={{ flex: 1, padding: '7px 12px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(219,0,29,0.12)', border: '1px solid rgba(219,0,29,0.4)', color: 'rgba(219,0,29,0.85)', cursor: reviewing ? 'default' : 'pointer', opacity: reviewing ? 0.6 : 1 }}>
                            REJECT
                        </button>
                    </div>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                {deleteConfirm ? (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)' }}>Are you sure?</span>
                        <button onClick={() => setDeleteConfirm(false)} style={{ padding: '4px 10px', fontSize: '0.62rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>CANCEL</button>
                        <button onClick={handleDelete} disabled={deleting} style={{ padding: '4px 10px', fontSize: '0.62rem', fontWeight: 700, background: 'rgba(219,0,29,0.18)', border: '1px solid rgba(219,0,29,0.45)', color: 'rgba(219,0,29,0.85)', cursor: deleting ? 'default' : 'pointer', opacity: deleting ? 0.6 : 1 }}>
                            {deleting ? 'DELETING…' : 'DELETE'}
                        </button>
                    </div>
                ) : (
                    <button onClick={() => setDeleteConfirm(true)} style={{ padding: '4px 10px', fontSize: '0.62rem', fontWeight: 700, background: 'none', border: '1px solid rgba(219,0,29,0.2)', color: 'rgba(219,0,29,0.45)', cursor: 'pointer' }}>
                        Delete Entry
                    </button>
                )}
            </div>
        </div>
    )
}

// ── Edit Form ─────────────────────────────────────────────────────────────────

interface EditFormProps {
    campaign: CampaignWithId
    entry?: IntelEntry
    onSaved: (entry: IntelEntry) => void
    onCreated: (entry: IntelEntry) => void
    onCancel: () => void
}

function EditForm({ campaign, entry, onSaved, onCreated, onCancel }: EditFormProps) {
    const [title, setTitle] = useState(entry?.title ?? '')
    const [entryType, setEntryType] = useState<J2CampaignIntel['entryType']>(entry?.entryType ?? 'other')
    const [classification, setClassification] = useState<J2CampaignIntel['classification']>(entry?.classification ?? 'confidential')
    const [confidence, setConfidence] = useState<J2CampaignIntel['confidence']>(entry?.confidence ?? 'possible')
    const [isStaffTruth, setIsStaffTruth] = useState(entry?.isStaffTruth ?? true)
    const [content, setContent] = useState(entry?.content ?? '')
    const [playerContent, setPlayerContent] = useState(entry?.playerContent ?? '')
    const [tagsStr, setTagsStr] = useState(entry?.tags.join(', ') ?? '')
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    async function handleSave() {
        if (!title.trim()) { setError('Title is required'); return }
        if (!content.trim()) { setError('Content is required'); return }
        setSaving(true)
        setError('')
        try {
            const payload: Record<string, unknown> = {
                entryType, title: title.trim(), content: content.trim(),
                classification, isStaffTruth, confidence,
                playerContent: playerContent.trim() || undefined,
                tags: tagsStr.split(',').map(t => t.trim()).filter(Boolean),
            }
            if (entry) payload._id = entry._id

            const res = await fetch(`/api/j2/campaigns/${campaign._id}/intel`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })
            const data = await res.json()
            if (!data.ok) { setError(data.error ?? 'Failed to save'); return }

            if (entry) {
                onSaved({ ...entry, ...payload, tags: payload.tags as string[], playerContent: payload.playerContent as string | undefined, updatedAt: new Date().toISOString() as unknown as Date })
            } else {
                const newEntry: IntelEntry = {
                    _id: data.id,
                    campaignId: campaign._id,
                    entryType, title: title.trim(), content: content.trim(),
                    playerContent: playerContent.trim() || undefined,
                    classification, isStaffTruth, confidence,
                    status: 'draft', aiGenerated: false,
                    tags: tagsStr.split(',').map(t => t.trim()).filter(Boolean),
                    submittedById: '', submittedByName: '',
                    createdAt: new Date().toISOString() as unknown as Date,
                    updatedAt: new Date().toISOString() as unknown as Date,
                }
                onCreated(newEntry)
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ ...lbl, marginBottom: 4 }}>{entry ? 'Edit Entry' : 'New Intel Entry'}</div>

            <div>
                <div style={fieldLabel}>Title *</div>
                <input value={title} onChange={e => setTitle(e.target.value)} style={inputStyle} placeholder='Intel entry title…' />
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                    <div style={fieldLabel}>Entry Type</div>
                    <select value={entryType} onChange={e => setEntryType(e.target.value as J2CampaignIntel['entryType'])} style={{ ...inputStyle, cursor: 'pointer' }}>
                        {(['unit', 'location', 'document', 'npc', 'event', 'other'] as const).map(t => (
                            <option key={t} value={t}>{ENTRY_TYPE_LABELS[t]}</option>
                        ))}
                    </select>
                </div>
                <div style={{ flex: 1 }}>
                    <div style={fieldLabel}>Classification</div>
                    <select value={classification} onChange={e => setClassification(e.target.value as J2CampaignIntel['classification'])} style={{ ...inputStyle, cursor: 'pointer' }}>
                        <option value='top_secret'>Top Secret</option>
                        <option value='secret'>Secret</option>
                        <option value='confidential'>Confidential</option>
                        <option value='unclassified'>Unclassified</option>
                    </select>
                </div>
            </div>

            <div style={{ flex: 1 }}>
                <div style={fieldLabel}>Confidence</div>
                <select value={confidence} onChange={e => setConfidence(e.target.value as J2CampaignIntel['confidence'])} style={{ ...inputStyle, cursor: 'pointer' }}>
                    <option value='confirmed'>Confirmed</option>
                    <option value='probable'>Probable</option>
                    <option value='possible'>Possible</option>
                    <option value='speculative'>Speculative</option>
                </select>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type='checkbox' checked={isStaffTruth} onChange={e => setIsStaffTruth(e.target.checked)} style={{ accentColor: 'rgba(219,0,29,0.8)' }} />
                <span style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.7)' }}>Staff Truth</span>
            </label>
            {isStaffTruth && (
                <div style={{ fontSize: '0.62rem', color: 'rgba(219,0,29,0.55)', marginTop: -6 }}>
                    Staff Truth entries are not visible to players even when approved.
                </div>
            )}

            <div>
                <div style={fieldLabel}>Content (markdown) *</div>
                <textarea value={content} onChange={e => setContent(e.target.value)} rows={8} style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6 }} placeholder='Full intel content…' />
            </div>

            <div>
                <div style={fieldLabel}>Player Content (optional — redacted version shown on discovery)</div>
                <textarea value={playerContent} onChange={e => setPlayerContent(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6 }} placeholder='What players see when they discover this intel…' />
            </div>

            <div>
                <div style={fieldLabel}>Tags (comma-separated)</div>
                <input value={tagsStr} onChange={e => setTagsStr(e.target.value)} style={inputStyle} placeholder='e.g. enemy, armour, t-72, northern…' />
            </div>

            {error && <div style={{ fontSize: '0.72rem', color: 'rgba(219,0,29,0.85)' }}>{error}</div>}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                <button onClick={onCancel} style={{ padding: '7px 14px', fontSize: '0.68rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>CANCEL</button>
                <button onClick={handleSave} disabled={saving} style={{ padding: '7px 16px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(219,0,29,0.18)', border: '1px solid rgba(219,0,29,0.45)', color: 'rgba(237,237,237,0.85)', cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.6 : 1 }}>
                    {saving ? 'SAVING…' : 'SAVE'}
                </button>
            </div>
        </div>
    )
}

// ── Generate Modal ────────────────────────────────────────────────────────────

interface GenerateModalProps {
    campaign: CampaignWithId
    onGenerated: (entries: IntelEntry[]) => void
    onClose: () => void
}

function GenerateModal({ campaign, onGenerated, onClose }: GenerateModalProps) {
    const [prompt, setPrompt] = useState('')
    const [count, setCount] = useState(3)
    const [entryType, setEntryType] = useState<J2CampaignIntel['entryType'] | 'any'>('any')
    const [generating, setGenerating] = useState(false)
    const [error, setError] = useState('')

    async function handleGenerate() {
        if (!prompt.trim()) { setError('Prompt is required'); return }
        setGenerating(true)
        setError('')
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}/intel/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: prompt.trim(),
                    count,
                    entryType: entryType === 'any' ? undefined : entryType,
                }),
            })
            const data = await res.json()
            if (!data.entries) { setError(data.error ?? 'Generation failed'); return }
            onGenerated(data.entries as IntelEntry[])
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Error')
        } finally {
            setGenerating(false)
        }
    }

    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: '#0f0f10', border: '1px solid rgba(60,100,237,0.3)', borderTop: '2px solid rgba(60,100,237,0.6)', padding: '24px 28px', maxWidth: 480, width: '92%', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, textTransform: 'uppercase', color: 'rgba(237,237,237,0.9)', letterSpacing: '0.08em' }}>AI Intel Generator</div>
                <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.4)', lineHeight: 1.6 }}>
                    Describe the intel you want generated. The AI will produce realistic mil-int style entries as drafts.
                </div>

                <div>
                    <div style={fieldLabel}>Prompt *</div>
                    <textarea
                        autoFocus
                        value={prompt}
                        onChange={e => setPrompt(e.target.value)}
                        rows={4}
                        style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6 }}
                        placeholder='e.g. Enemy armoured elements observed north of the river with T-72s and BMP-2s; include suspected command post locations…'
                    />
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                    <div style={{ flex: 1 }}>
                        <div style={fieldLabel}>Entry Type</div>
                        <select value={entryType} onChange={e => setEntryType(e.target.value as J2CampaignIntel['entryType'] | 'any')} style={{ ...inputStyle, cursor: 'pointer' }}>
                            <option value='any'>Any</option>
                            {(['unit', 'location', 'document', 'npc', 'event', 'other'] as const).map(t => (
                                <option key={t} value={t}>{ENTRY_TYPE_LABELS[t]}</option>
                            ))}
                        </select>
                    </div>
                    <div style={{ flex: 1 }}>
                        <div style={{ ...fieldLabel, marginBottom: 6 }}>Count: {count}</div>
                        <input
                            type='range' min={1} max={10} value={count}
                            onChange={e => setCount(parseInt(e.target.value, 10))}
                            style={{ width: '100%', accentColor: 'rgba(60,100,237,0.85)', cursor: 'pointer' }}
                        />
                    </div>
                </div>

                {error && <div style={{ fontSize: '0.72rem', color: 'rgba(219,0,29,0.85)' }}>{error}</div>}

                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button onClick={onClose} disabled={generating} style={{ padding: '7px 16px', fontSize: '0.68rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', cursor: generating ? 'default' : 'pointer', opacity: generating ? 0.5 : 1 }}>CANCEL</button>
                    <button onClick={handleGenerate} disabled={generating || !prompt.trim()} style={{ padding: '7px 18px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(60,100,237,0.18)', border: '1px solid rgba(60,100,237,0.45)', color: 'rgba(160,190,237,0.9)', cursor: generating || !prompt.trim() ? 'default' : 'pointer', opacity: generating || !prompt.trim() ? 0.6 : 1 }}>
                        {generating ? 'GENERATING…' : `GENERATE ${count}`}
                    </button>
                </div>
            </div>
        </div>
    )
}
