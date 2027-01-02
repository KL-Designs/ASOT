import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import type { MapWorld } from '@/components/operations/map/types'
import { previewAvailable } from '@/lib/maps-preview'

function countSatTiles(worldDir: string): number {
    const satDir = join(worldDir, 'sat')
    if (!existsSync(satDir)) return 0
    return readdirSync(satDir, { withFileTypes: true }).filter(e => e.isDirectory()).length
}

/** Detect whether satellite tiles are stored as .png or .jpg.
 * Checks the first tile in the first column directory. Defaults to 'png'. */
function detectSatFormat(worldDir: string): 'png' | 'jpg' {
    const satDir = join(worldDir, 'sat')
    if (!existsSync(satDir)) return 'png'
    const cols = readdirSync(satDir, { withFileTypes: true }).filter(e => e.isDirectory())
    if (cols.length === 0) return 'png'
    const col0 = join(satDir, cols[0].name)
    const files = readdirSync(col0).filter(f => f.endsWith('.jpg') || f.endsWith('.png'))
    if (files.length === 0) return 'png'
    return files[0].endsWith('.jpg') ? 'jpg' : 'png'
}

export function getAvailableWorlds(): MapWorld[] {
    const mapsDir = join(process.cwd(), '..', '..', 'storage', 'maps')
    if (!existsSync(mapsDir)) return []

    const worlds: MapWorld[] = []
    for (const entry of readdirSync(mapsDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const worldDir = join(mapsDir, entry.name)
        const satTiles = countSatTiles(worldDir)
        if (satTiles === 0) continue
        const satFormat = detectSatFormat(worldDir)

        const hasGeoJSON    = existsSync(join(worldDir, 'geojson'))
        const hasTerrain    = existsSync(join(worldDir, 'terrain.png'))
        const hasCoastline  = existsSync(join(worldDir, 'coastline.png'))
        const hasContours   = existsSync(join(worldDir, 'contours.geojson.gz'))
        // True when the file exists *or* can be built from the satellite tiles —
        // the assets route builds it on first request (lib/maps-preview.ts).
        const hasPreview    = previewAvailable(worldDir)

        const metaPath = join(worldDir, 'meta.json')
        let displayName = entry.name
        let worldSize = 10240
        let colorOutside: [number, number, number, number] | undefined
        if (existsSync(metaPath)) {
            try {
                const meta = JSON.parse(readFileSync(metaPath, 'utf8'))
                displayName = meta.displayName || entry.name
                worldSize = meta.worldSize || 10240
                if (Array.isArray(meta.colorOutside) && meta.colorOutside.length === 4) {
                    colorOutside = meta.colorOutside as [number, number, number, number]
                }
            } catch {}
        }
        worlds.push({ name: entry.name, displayName, worldSize, satTiles, satFormat, hasGeoJSON, hasTerrain, hasCoastline, hasContours, hasPreview, colorOutside })
    }
    return worlds
}
