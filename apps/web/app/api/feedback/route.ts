/**
 * /api/feedback — alias for /api/tickets (GET only).
 *
 * Legacy name used by CommunityTicketsTab and DeptTicketsTab. Forwards the
 * full query string to the canonical handler so all filtering, permission
 * checks, and field projection happen in one place.
 */
export { GET } from '../tickets/route'
