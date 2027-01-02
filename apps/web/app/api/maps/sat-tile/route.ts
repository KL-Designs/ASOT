import { NextRequest, NextResponse } from 'next/server'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync } from 'fs'
import { randomBytes } from 'crypto'
import { join, resolve } from 'path'
import sharp from 'sharp'

/**
 * Downscaled satellite tile for the operations map.
 *
 * Full-resolution satellite tiles are large — 512–2048 px per side per tile,
 * and a world may have up to 256 of them. At full resolution the initial
 * satellite view load is noticeably slower than the map/terrain views, which
 * load GeoJSON vectors (small) rather than images (large).
 *
 * This route serves each tile resized to at most SAT_THUMB_SIZE px on its
 * longest side, cached beside the originals as `<col>/<row>.thumb.webp`.
 * The first request generates it; subsequent requests are a cheap disk read.
 * Cache entries are invalidated against the source tile's mtime.
 *
 * Query params:
 *   world — world folder name  (e.g. "altis")
 *   col   — column index       (integer >= 0)
 *   row   — row index          (integer >= 0)
 *
 * `sharp` is already used in lib/maps-preview.ts and the gallery thumb route;
 * it does not need to be added to serverExternalPackages — Next handles it.
 */

const MAPS_DIR = join(process.cwd(), '..', '..', 'storage', 'maps')

/** Longest side of a downscaled tile — enough for clear satellite detail at
 *  all the zoom levels the map uses, without the bandwidth of the original. */
const SAT_THUMB_SIZE = 512

/** World name: lowercase letters, digits, hyphens and underscores only.
 *  Prevents path-traversal via the world parameter. */
const SAFE_NAME = /^[a-z0-9_-]+$/i

function bad(msg: string, status = 400): NextResponse {
    return new NextResponse(msg, { status })
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const world = searchParams.get('world') ?? ''
    const colStr = searchParams.get('col') ?? ''
    const rowStr = searchParams.get('row') ?? ''

    if (!SAFE_NAME.test(world)) return bad('Invalid world')
    const col = parseInt(colStr, 10)
    const row = parseInt(rowStr, 10)
    if (!Number.isFinite(col) || col < 0 || !Number.isFinite(row) || row < 0) return bad('Invalid tile coords')

    // Locate the source tile — try both extensions
    const satDir = resolve(join(MAPS_DIR, world, 'sat'))
    if (!satDir.startsWith(MAPS_DIR)) return bad('Forbidden', 403)

    let sourcePath: string | null = null
    for (const ext of ['jpg', 'png']) {
        const candidate = resolve(join(satDir, String(col), `${row}.${ext}`))
        if (candidate.startsWith(satDir) && existsSync(candidate)) {
            sourcePath = candidate
            break
        }
    }
    if (!sourcePath) return new NextResponse('Not Found', { status: 404 })

    let sourceStat: ReturnType<typeof statSync>
    try {
        sourceStat = statSync(sourcePath)
    } catch {
        return new NextResponse('Not Found', { status: 404 })
    }

    // Cache file sits next to the original: sat/<col>/<row>.thumb.webp
    const cacheDir = resolve(join(satDir, String(col)))
    const cachePath = resolve(join(cacheDir, `${row}.thumb.webp`))
    // Belt-and-braces containment check
    if (!cacheDir.startsWith(satDir) || !cachePath.startsWith(cacheDir)) {
        return bad('Forbidden', 403)
    }

    const etag = `W/"sat-thumb-${world}-${col}-${row}-${sourceStat.size.toString(36)}-${Math.floor(sourceStat.mtimeMs).toString(36)}"`
    if (request.headers.get('if-none-match') === etag) {
        return new NextResponse(null, {
            status: 304,
            headers: { ETag: etag, 'Cache-Control': 'public, max-age=31536000, immutable' },
        })
    }

    // Serve the cached thumbnail if it is current
    let bytes: Buffer | null = null
    try {
        if (existsSync(cachePath) && statSync(cachePath).mtimeMs >= sourceStat.mtimeMs) {
            bytes = readFileSync(cachePath)
        }
    } catch { /* cache miss — will generate below */ }

    if (!bytes) {
        try {
            mkdirSync(cacheDir, { recursive: true })
            const temp = `${cachePath}.${process.pid.toString(36)}${randomBytes(4).toString('hex')}.tmp`
            try {
                await sharp(sourcePath)
                    .resize(SAT_THUMB_SIZE, SAT_THUMB_SIZE, { fit: 'inside', withoutEnlargement: true })
                    .webp({ quality: 75 })
                    .toFile(temp)
                renameSync(temp, cachePath)
            } catch (err) {
                try { unlinkSync(temp) } catch { /* never written */ }
                throw err
            }
            bytes = readFileSync(cachePath)
        } catch (err) {
            // Fall back to the original rather than serving nothing.
            console.error('[maps/sat-tile] resize failed', world, col, row, err)
            try {
                const raw = readFileSync(sourcePath)
                const ext = sourcePath.endsWith('.png') ? 'png' : 'jpeg'
                return new NextResponse(new Uint8Array(raw), {
                    status: 200,
                    headers: {
                        'Content-Type': `image/${ext}`,
                        'Cache-Control': 'public, max-age=3600',
                    },
                })
            } catch {
                return new NextResponse('Not Found', { status: 404 })
            }
        }
    }

    return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
            'Content-Type': 'image/webp',
            'Content-Length': String(bytes.byteLength),
            'Cache-Control': 'public, max-age=31536000, immutable',
            ETag: etag,
        },
    })
}
