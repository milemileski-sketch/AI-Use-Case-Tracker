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

// Field limits (match the CHECK constraints on public.use_cases).
export const LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 2000,
  HOURS_MAX: 40,
}
