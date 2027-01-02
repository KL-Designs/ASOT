'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'

interface SnapshotRow {
    _id: string
    operationId: string
    pageId: string
    createdAt: string
    createdBy: string
    createdByName: string
    label: string | null
    autoSave: boolean
}

interface Props {
    operationId: string
    pageId?: string
    ydoc: Y.Doc | null
    onClose: () => void
}

function formatDate(iso: string): string {
    const d = new Date(iso)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffDays = Math.floor(diffMs / 86_400_000)

    const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    if (diffDays === 0) return `Today at ${time}`
    if (diffDays === 1) return `Yesterday at ${time}`
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ` at ${time}`
}

function groupByDate(snapshots: SnapshotRow[]): { label: string; items: SnapshotRow[] }[] {
    const groups: Map<string, SnapshotRow[]> = new Map()
    for (const s of snapshots) {
        const d = new Date(s.createdAt)
        const key = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key)!.push(s)
    }
    return Array.from(groups.entries()).map(([label, items]) => ({ label, items }))
}

export default function VersionHistoryPanel({ operationId, pageId = 'main', ydoc, onClose }: Props) {
    const [snapshots, setSnapshots] = useState<SnapshotRow[]>([])
    const [loading, setLoading] = useState(true)
    const [restoring, setRestoring] = useState<string | null>(null)
    const [confirmTarget, setConfirmTarget] = useState<SnapshotRow | null>(null)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(() => {
        setLoading(true)
        fetch(`/api/operations/${operationId}/snapshots?pageId=${encodeURIComponent(pageId)}`)
            .then(r => r.json())
            .then(data => {
                setSnapshots(data.snapshots ?? [])
                setLoading(false)
            })
            .catch(() => {
                setError('Failed to load version history')
                setLoading(false)
            })
    }, [operationId, pageId])

    useEffect(() => { load() }, [load])

    async function handleRestore(snapshot: SnapshotRow) {
        if (!ydoc) { setError('Editor not connected'); return }
        setRestoring(snapshot._id)
        setError(null)
        try {
            const res = await fetch(
                `/api/operations/${operationId}/snapshots/${snapshot._id}/restore`,
                { method: 'POST' }
            )
            if (!res.ok) {
                const d = await res.json().catch(() => ({}))
                throw new Error(d.error ?? `HTTP ${res.status}`)
            }
            const data = await res.json()
            const stateBuffer = Uint8Array.from(atob(data.state), c => c.charCodeAt(0))
            Y.applyUpdateV2(ydoc, stateBuffer)
            setConfirmTarget(null)
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Restore failed')
        } finally {
            setRestoring(null)
        }
    }

    const groups = groupByDate(snapshots)

    return (
        <div style={{
            display: 'flex', flexDirection: 'column', height: '100%',
            background: 'var(--s1)', color: 'var(--ink)',
            position: 'relative', overflow: 'hidden',
        }}>
            {/* Header */}
            <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 16px', borderBottom: '1px solid var(--line)',
                flexShrink: 0,
            }}>
                <div>
                    <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--ink-3)', fontFamily: 'monospace' }}>{'// VERSION HISTORY'}</div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--ink)', marginTop: 2 }}>Document Snapshots</div>
                </div>
                <button
                    type='button'
                    onClick={onClose}
                    style={{
                        width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', border: '1px solid var(--line)', color: 'var(--ink-3)',
                        cursor: 'pointer', borderRadius: 'var(--r)', fontSize: '0.9rem',
                    }}
                    title='Close version history'
                >×</button>
            </div>

            {/* Error banner */}
            {error && (
                <div style={{
                    padding: '8px 16px', fontSize: '0.72rem', color: 'var(--crit)',
                    background: 'color-mix(in srgb, var(--crit) 8%, transparent)',
                    borderBottom: '1px solid color-mix(in srgb, var(--crit) 25%, transparent)',
                    flexShrink: 0,
                }}>
                    {error}
                </div>
            )}

            {/* Confirm restore dialog */}
            {confirmTarget && (
                <div style={{
                    position: 'absolute', inset: 0, zIndex: 10,
                    background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <div style={{
                        background: 'var(--s2)', border: '1px solid var(--line-2)', padding: '20px 24px',
                        maxWidth: 340, width: '90%', display: 'flex', flexDirection: 'column', gap: 12,
                        borderTop: '2px solid var(--crit)',
                    }}>
                        <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--crit)', fontFamily: 'monospace' }}>{'// RESTORE VERSION'}</div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink)' }}>
                            Restore this version?
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
                            The current document will be replaced with the version from{' '}
                            <strong>{formatDate(confirmTarget.createdAt)}</strong>{confirmTarget.label ? ` "${confirmTarget.label}"` : ''}.
                            This cannot be undone.
                        </div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                            <button
                                type='button'
                                onClick={() => setConfirmTarget(null)}
                                style={{
                                    padding: '6px 14px', fontSize: '0.7rem', fontWeight: 700,
                                    background: 'none', border: '1px solid var(--line-2)',
                                    color: 'var(--ink-3)', cursor: 'pointer',
                                }}
                            >Cancel</button>
                            <button
                                type='button'
                                disabled={restoring === confirmTarget._id}
                                onClick={() => handleRestore(confirmTarget)}
                                style={{
                                    padding: '6px 14px', fontSize: '0.7rem', fontWeight: 700,
                                    background: 'color-mix(in srgb, var(--crit) 12%, transparent)',
                                    border: '1px solid var(--crit)', color: 'var(--crit)',
                                    cursor: restoring === confirmTarget._id ? 'not-allowed' : 'pointer',
                                    opacity: restoring === confirmTarget._id ? 0.6 : 1,
                                }}
                            >
                                {restoring === confirmTarget._id ? 'Restoring…' : 'Restore'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
                {loading ? (
                    <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--ink-3)', fontSize: '0.72rem' }}>
                        Loading…
                    </div>
                ) : snapshots.length === 0 ? (
                    <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--ink-3)' }}>No snapshots yet</div>
                        <div style={{ fontSize: '0.65rem', color: 'var(--ink-3)', marginTop: 6, opacity: 0.6 }}>
                            Snapshots are auto-saved when changes are stored, or you can save one manually.
                        </div>
                    </div>
                ) : (
                    groups.map(group => (
                        <div key={group.label}>
                            <div style={{
                                padding: '8px 16px 4px',
                                fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.16em',
                                textTransform: 'uppercase', color: 'var(--ink-3)',
                                fontFamily: 'monospace',
                            }}>
                                {group.label}
                            </div>
                            {group.items.map(snapshot => (
                                <div
                                    key={snapshot._id}
                                    style={{
                                        padding: '10px 16px',
                                        borderBottom: '1px solid var(--line)',
                                        display: 'flex', alignItems: 'center', gap: 10,
                                    }}
                                >
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{
                                            fontSize: '0.72rem', fontWeight: 600,
                                            color: 'var(--ink)', marginBottom: 2,
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                        }}>
                                            {snapshot.label
                                                ? <><span style={{ color: 'var(--acc)' }}>{snapshot.label}</span></>
                                                : <span style={{ color: 'var(--ink-2)' }}>{snapshot.autoSave ? 'Auto-save' : 'Manual save'}</span>
                                            }
                                        </div>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '0.62rem', color: 'var(--ink-3)' }}>
                                                {new Date(snapshot.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                            <span style={{ fontSize: '0.62rem', color: 'var(--ink-3)' }}>·</span>
                                            <span style={{ fontSize: '0.62rem', color: 'var(--ink-3)' }}>
                                                {snapshot.createdByName}
                                            </span>
                                            <span style={{
                                                fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.12em',
                                                textTransform: 'uppercase', padding: '1px 5px',
                                                border: '1px solid',
                                                borderColor: snapshot.autoSave ? 'var(--line-2)' : 'color-mix(in srgb, var(--acc) 40%, transparent)',
                                                color: snapshot.autoSave ? 'var(--ink-3)' : 'var(--acc)',
                                                borderRadius: 'var(--r)',
                                            }}>
                                                {snapshot.autoSave ? 'Auto' : 'Manual'}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type='button'
                                        disabled={restoring !== null}
                                        onClick={() => setConfirmTarget(snapshot)}
                                        style={{
                                            padding: '4px 10px', fontSize: '0.65rem', fontWeight: 700,
                                            letterSpacing: '0.08em', textTransform: 'uppercase',
                                            background: 'transparent',
                                            border: '1px solid var(--line-2)',
                                            color: 'var(--ink-2)',
                                            cursor: restoring !== null ? 'not-allowed' : 'pointer',
                                            opacity: restoring !== null ? 0.5 : 1,
                                            flexShrink: 0,
                                            borderRadius: 'var(--r)',
                                        }}
                                    >
                                        Restore
                                    </button>
                                </div>
                            ))}
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
