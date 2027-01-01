/** Metadata for every notification type — drives the Preferences UI. */

export interface NotifTypeMeta {
    type: NotificationType
    label: string
    description: string
    category: string
    /** Roles/features that must be present for this pref to show. Empty = show to all. */
    requiresAny?: string[]
    /** Cannot be disabled by the user (always on) */
    alwaysOn?: boolean
}

export const NOTIFICATION_TYPES: NotifTypeMeta[] = [
    // ── Tickets ──────────────────────────────────────────────────────────────
    {
        type: 'ticket_assigned',
        label: 'Ticket assigned to your department',
        description: 'When a new ticket is routed or transferred to your department.',
        category: 'Tickets',
        requiresAny: ['J1-Staff','J1-Recruiting','J2-Team Lead','J2-Mission Making','J3-Team Lead','J3-Training','J4-Administration','J5-Media','J6-Department Lead','J6-Game Master','J7 Staff','J7 Community Development'],
    },
    {
        type: 'ticket_transferred',
        label: 'Ticket transferred',
        description: 'When a ticket is transferred between departments.',
        category: 'Tickets',
        requiresAny: ['J1-Staff','J2-Team Lead','J3-Team Lead','J4-Administration','J5-Media','J6-Department Lead','J7 Staff'],
    },
    {
        type: 'ticket_status_changed',
        label: 'Ticket status changed',
        description: 'When a ticket you submitted changes status.',
        category: 'Tickets',
    },
    {
        type: 'ticket_reopened',
        label: 'Ticket reopened',
        description: 'When a closed ticket is reopened.',
        category: 'Tickets',
        requiresAny: ['J1-Staff','J2-Team Lead','J3-Team Lead','J4-Administration','J5-Media','J6-Department Lead','J7 Staff'],
    },
    {
        type: 'ticket_task_assigned',
        label: 'Ticket task assigned to you',
        description: 'When a task on a ticket is assigned to you.',
        category: 'Tickets',
    },
    {
        type: 'ticket_comment',
        label: 'Ticket comment activity',
        description: 'When someone comments on a ticket you submitted or are following.',
        category: 'Tickets',
    },

    // ── Meetings ─────────────────────────────────────────────────────────────
    {
        type: 'meeting_created',
        label: 'Meeting invitation',
        description: 'When you are invited to or notified about a new meeting.',
        category: 'Meetings',
    },
    {
        type: 'meeting_reminder',
        label: 'Meeting reminder',
        description: 'Reminder notification before a meeting starts.',
        category: 'Meetings',
    },
    {
        type: 'meeting_started',
        label: 'Meeting starting now',
        description: 'When a meeting you are invited to is starting.',
        category: 'Meetings',
    },
    {
        type: 'meeting_task_assigned',
        label: 'Meeting task assigned to you',
        description: 'When a meeting task is assigned to you.',
        category: 'Meetings',
    },
    {
        type: 'meeting_attendance_overdue',
        label: 'Attendance confirmation overdue',
        description: 'Reminder to confirm attendance after a meeting.',
        category: 'Meetings',
        requiresAny: ['J1-Staff','J2-Team Lead','J3-Team Lead','J4-Administration','J5-Media','J6-Department Lead','J7 Staff'],
    },
    {
        type: 'meeting_task_chaseup',
        label: 'Meeting task chase-up',
        description: 'Chase-up reminder for an incomplete meeting task assigned to you.',
        category: 'Meetings',
    },

    // ── Tasks ─────────────────────────────────────────────────────────────────
    {
        type: 'task_assigned',
        label: 'Task assigned to you',
        description: 'When a unit task is assigned to you.',
        category: 'Tasks',
    },
    {
        type: 'task_extended',
        label: 'Task due date extended',
        description: 'When the due date on one of your tasks is extended.',
        category: 'Tasks',
    },
    {
        type: 'task_completed',
        label: 'Task completed',
        description: 'When a task you assigned is marked complete.',
        category: 'Tasks',
    },
    {
        type: 'task_reminder',
        label: 'Task reminder (chase-up)',
        description: 'Reminder notification when a task chase-up date is reached.',
        category: 'Tasks',
    },
    {
        type: 'task_overdue',
        label: 'Task overdue',
        description: 'When a task assigned to you becomes overdue.',
        category: 'Tasks',
        alwaysOn: true,
    },
    {
        type: 'task_extension_requested',
        label: 'Extension request received',
        description: 'When an assignee requests a due date extension on your task.',
        category: 'Tasks',
    },
    {
        type: 'task_extension_approved',
        label: 'Extension approved',
        description: 'When your extension request is approved.',
        category: 'Tasks',
    },
    {
        type: 'task_extension_denied',
        label: 'Extension denied',
        description: 'When your extension request is denied.',
        category: 'Tasks',
    },
    {
        type: 'task_extension_alternative',
        label: 'Alternative due date suggested',
        description: 'When the approver suggests a different due date for your extension request.',
        category: 'Tasks',
    },
    {
        type: 'task_reassignment_requested',
        label: 'Reassignment request received',
        description: 'When an assignee requests that your task be reassigned.',
        category: 'Tasks',
    },
    {
        type: 'task_reassignment_approved',
        label: 'Task reassigned',
        description: 'When a task you were assigned is successfully reassigned.',
        category: 'Tasks',
    },
    {
        type: 'task_reassignment_denied',
        label: 'Reassignment denied',
        description: 'When your reassignment request is denied.',
        category: 'Tasks',
    },

    // ── Calendar ──────────────────────────────────────────────────────────────
    {
        type: 'calendar_reminder',
        label: 'Calendar event reminder',
        description: 'Reminder before a calendar event you are attending.',
        category: 'Calendar',
    },

    // ── Training ─────────────────────────────────────────────────────────────
    {
        type: 'training_reminder',
        label: 'Training event reminder',
        description: 'Reminder before a training event you are attending.',
        category: 'Training',
    },
    {
        type: 'training_ticket_pending',
        label: 'Training ticket pending review',
        description: 'When a completed training session needs J3 review.',
        category: 'Training',
        requiresAny: ['J3-Team Lead', 'J3-Head Trainer', 'J3-Assistant Head Trainer'],
    },
    {
        type: 'training_ticket_approved',
        label: 'Training ticket approved',
        description: 'When a training ticket you submitted is approved and billet points awarded.',
        category: 'Training',
    },
    {
        type: 'training_ticket_rejected',
        label: 'Training ticket rejected',
        description: 'When a training ticket you submitted is rejected.',
        category: 'Training',
    },
    {
        type: 'training_ticket_amendments',
        label: 'Training ticket amendments requested',
        description: 'When J3 requests changes to a training ticket you submitted.',
        category: 'Training',
    },
    {
        type: 'training_request_submitted',
        label: 'Training request submitted',
        description: 'When a member submits a training request.',
        category: 'Training',
        requiresAny: ['J3-Team Lead', 'J3-Head Trainer', 'J3-Assistant Head Trainer'],
    },
    {
        type: 'selection_interest',
        label: 'Selection interest registered',
        description: 'When a new member registers interest in the next Selection from their induction.',
        category: 'Training',
        requiresAny: ['J3-Team Lead', 'J3-Head Trainer', 'J3-Assistant Head Trainer'],
    },
    {
        type: 'orders_assessment',
        label: 'Orders assessments',
        description: 'When an orders-writing assessment is assigned to you or reviewed, or a trainee you assigned submits one.',
        category: 'Training',
    },
    {
        type: 'training_request_approved',
        label: 'Training request approved',
        description: 'When your training request is approved and scheduled.',
        category: 'Training',
    },
    {
        type: 'training_request_rejected',
        label: 'Training request rejected',
        description: 'When your training request is declined.',
        category: 'Training',
    },

    // ── Board ─────────────────────────────────────────────────────────────────
    {
        type: 'board_card_assigned',
        label: 'Board card assigned to you',
        description: 'When a department board card is assigned to you.',
        category: 'Board',
    },

    // ── Help wiki ─────────────────────────────────────────────────────────────
    {
        type: 'help_suggestion_submitted',
        label: 'Help wiki suggestion sent in',
        description: 'When someone suggests an edit, reports a bug or asks a question from the help wiki (J7).',
        category: 'Help wiki',
        requiresAny: ['J7 - Community Development'],
    },
    {
        type: 'help_suggestion_reviewed',
        label: 'Your help wiki suggestion was reviewed',
        description: 'When J7 approves or rejects something you sent in from the help wiki.',
        category: 'Help wiki',
    },

    // ── Forms (Row 45) ────────────────────────────────────────────────────────
    {
        type: 'form_assigned',
        label: 'Form assigned to you',
        description: 'When J4 sends you a form to complete.',
        category: 'Forms',
    },
    {
        type: 'form_reminder',
        label: 'Form completion reminder',
        description: 'Reminder to complete a form that has been sent to you.',
        category: 'Forms',
    },

    // ── General ───────────────────────────────────────────────────────────────
    {
        type: 'system',
        label: 'System notifications',
        description: 'Important system-level alerts. These cannot be disabled.',
        category: 'General',
        alwaysOn: true,
    },
]

export const NOTIF_CATEGORIES = [...new Set(NOTIFICATION_TYPES.map(t => t.category))]
