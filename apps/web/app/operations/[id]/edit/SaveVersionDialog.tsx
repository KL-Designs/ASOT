'use client'

import { useEffect, useRef, useState } from 'react'

interface Props {
    open: boolean
    saving: boolean
    onSave: (label: string | undefined) => void
    onCancel: () => void
}

export default function SaveVersionDialog({ open, saving, onSave, onCancel }: Props) {
    const [label, setLabel] = useState('')
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (open) {
            setLabel('')
            setTimeout(() => inputRef.current?.focus(), 50)
        }
    }, [open])

    if (!open) return null

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        onSave(label.trim() || undefined)
    }

    return (
        <div
            style={{
                position: 'fixed', inset: 0, zIndex: 99999,
                background: 'rgba(0,0,0,0.75)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            onClick={e => { if (e.target === e.currentTarget) onCancel() }}
        >
            <form
                onSubmit={handleSubmit}
                style={{
                    background: '#0f0f10',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderTop: '2px solid var(--acc)',
                    padding: '24px 28px',
                    maxWidth: 400, width: '90%',
                    display: 'flex', flexDirection: 'column', gap: 14,
                }}
            >
                <div style={{ fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--ink-3)', fontFamily: 'monospace' }}>
                    {'// SAVE VERSION'}
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, textTransform: 'uppercase', color: 'rgba(237,237,237,0.9)' }}>
                    Save current version
                </div>
                <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.4)', lineHeight: 1.5 }}>
                    Capture a named snapshot of the document as it is right now. You can restore it later from Version History.
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
                        Label <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
                    </label>
                    <input
                        ref={inputRef}
                        type='text'
                        value={label}
                        onChange={e => setLabel(e.target.value)}
                        placeholder='e.g. Before Zeus changes'
                        maxLength={80}
                        style={{
                            padding: '8px 10px',
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid rgba(255,255,255,0.12)',
                            color: 'rgba(237,237,237,0.85)',
                            fontSize: '0.78rem',
                            outline: 'none',
                            width: '100%',
                            boxSizing: 'border-box',
                        }}
                    />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
                    <button
                        type='button'
                        onClick={onCancel}
                        disabled={saving}
                        style={{
                            padding: '6px 14px', fontSize: '0.7rem', fontWeight: 700,
                            background: 'none', border: '1px solid rgba(255,255,255,0.12)',
                            color: 'rgba(237,237,237,0.4)', cursor: saving ? 'not-allowed' : 'pointer',
                        }}
                    >Cancel</button>
                    <button
                        type='submit'
                        disabled={saving}
                        style={{
                            padding: '6px 14px', fontSize: '0.7rem', fontWeight: 700,
                            background: 'color-mix(in srgb, var(--acc) 12%, transparent)',
                            border: '1px solid var(--acc)', color: 'var(--acc)',
                            cursor: saving ? 'not-allowed' : 'pointer',
                            opacity: saving ? 0.6 : 1,
                        }}
                    >
                        {saving ? 'Saving…' : 'Save Version'}
                    </button>
                </div>
            </form>
        </div>
    )
}
