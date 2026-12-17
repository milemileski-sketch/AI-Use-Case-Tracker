// Keep these lists in sync with the CHECK constraints in supabase/migrations.

export const ROLES = {
  EMPLOYEE: 'employee',
  MANAGER: 'manager',
}

export const STATUSES = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
}

export const AI_TOOLS = [
  'ChatGPT',
  'Claude',
  'Microsoft Copilot',
  'GitHub Copilot',
  'Gemini',
  'Other',
]

export const CATEGORIES = [
  'Writing',
  'Coding',
  'Research',
  'Data Analysis',
  'Customer Support',
  'Admin/Meetings',
  'Other',
]

export const MAX_WEEKLY_HOURS = 40
