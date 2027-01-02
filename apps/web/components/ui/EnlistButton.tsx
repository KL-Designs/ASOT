'use client'

import React, { useEffect, useState } from 'react'
import Button, { type ButtonVariant } from './Button'
import { ENLIST_HREF, JOIN_VIDEO_HREF } from '@/components/enlist-transition'

/**
 * "Enlist now".
 *
 * Fetches `enlistMode` from the site settings on mount.
 * - 'discord' (default): links to discord.gg/asot.
 * - 'website': starts the website recruitment flow at /join/video.
 *
 * J4 can toggle this from /dashboard/j4/website-settings (Recruitment Settings tab).
 */
export default function EnlistButton({
    variant = 'red',
    size = 'md',
    className,
    children = 'Enlist now',
}: {
    variant?: ButtonVariant
    size?: 'md' | 'sm'
    className?: string
    children?: React.ReactNode
}) {
    const [mode, setMode] = useState<'discord' | 'website'>('discord')

    useEffect(() => {
        fetch('/api/enlist-mode')
            .then(r => r.json())
            .then(d => { if (d.mode === 'website' || d.mode === 'discord') setMode(d.mode) })
            .catch(() => { /* fall back to discord */ })
    }, [])

    const href = mode === 'website' ? JOIN_VIDEO_HREF : ENLIST_HREF
    const isExternal = mode !== 'website'

    return (
        <Button variant={variant} size={size} className={className} href={href} external={isExternal}>
            {children}
        </Button>
    )
}
