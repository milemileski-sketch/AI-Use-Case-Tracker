import { supabase } from '../lib/supabaseClient'

const USE_CASE_COLUMNS =
  'id, user_id, title, description, ai_tool, category, weekly_hours_saved, status, manager_comment, reviewed_at, created_at, updated_at'

// Turn database errors into messages a user can act on. Guard-trigger messages
// (e.g. "Only pending use cases can be edited") are already readable.
function friendlyError(error, fallback) {
  const message = error?.message ?? ''
  if (/use_cases_hours_range/.test(message)) return 'Hours saved must be greater than 0 and at most 40.'
  if (/use_cases_title_length/.test(message)) return 'Title must be 3–120 characters.'
  if (/use_cases_description_length/.test(message)) return 'Description must be 10–2000 characters.'
  if (/use_cases_(ai_tool|category)_valid/.test(message)) return 'Please choose a valid AI tool and category.'
  if (/use_cases_rejection_comment/.test(message)) return 'A comment is required when rejecting a use case.'
  if (/use_cases_comment_length/.test(message)) return 'The comment must be 1000 characters or fewer.'
  if (/permission denied/i.test(message)) return 'You are not allowed to do that.'
  if (/failed to fetch|network/i.test(message)) return 'Cannot reach the server. Check your connection and try again.'
  return message || fallback
}

// Only these fields are ever sent by employees. user_id, status,
// manager_comment and review fields are set by the database.
function toRow(values) {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    ai_tool: values.aiTool,
    category: values.category,
    weekly_hours_saved: Number(values.weeklyHoursSaved),
  }
}

export async function listMyUseCases(userId) {
  const { data, error } = await supabase
    .from('use_cases')
    .select(USE_CASE_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw new Error(friendlyError(error, 'Could not load your use cases.'))
  return data
}

// Returns null if the use case does not exist or the user may not see it.
export async function getUseCase(id) {
  const { data, error } = await supabase.from('use_cases').select(USE_CASE_COLUMNS).eq('id', id).maybeSingle()

  if (error) throw new Error(friendlyError(error, 'Could not load the use case.'))
  return data
}

export async function createUseCase(values) {
  const { data, error } = await supabase.from('use_cases').insert(toRow(values)).select(USE_CASE_COLUMNS).single()

  if (error) throw new Error(friendlyError(error, 'Could not save the use case.'))
  return data
}

export async function updateUseCase(id, values) {
  const { data, error } = await supabase
    .from('use_cases')
    .update(toRow(values))
    .eq('id', id)
    .select(USE_CASE_COLUMNS)

  if (error) throw new Error(friendlyError(error, 'Could not save the use case.'))
  // RLS silently skips rows the user may not change (e.g. already reviewed).
  if (data.length === 0) throw new Error('This use case can no longer be edited. Only pending use cases can be changed.')
  return data[0]
}

// ---------------------------------------------------------------------------
// Manager review
// ---------------------------------------------------------------------------

// use_cases has two links to profiles (submitter and reviewer), so each embed
// names its foreign key.
const REVIEW_COLUMNS = `${USE_CASE_COLUMNS},
  submitter:profiles!use_cases_user_id_fkey(full_name, email, department:departments(name)),
  reviewer:profiles!use_cases_reviewed_by_fkey(full_name)`

// Every use case the caller may read: all of them for a manager (RLS).
export async function listAllUseCases() {
  const { data, error } = await supabase
    .from('use_cases')
    .select(REVIEW_COLUMNS)
    .order('created_at', { ascending: false })

  if (error) throw new Error(friendlyError(error, 'Could not load use cases.'))
  return data
}

// Approve or reject. Only status and manager_comment are sent; the database
// records who reviewed it and when, and refuses self-review and non-managers.
export async function reviewUseCase(id, { status, comment }) {
  const { data, error } = await supabase
    .from('use_cases')
    .update({ status, manager_comment: comment.trim() || null })
    .eq('id', id)
    .select(REVIEW_COLUMNS)

  if (error) throw new Error(friendlyError(error, 'Could not save the review.'))
  if (data.length === 0) throw new Error('You cannot review this use case. Managers cannot review their own use cases.')
  return data[0]
}

export async function deleteUseCase(id) {
  const { data, error } = await supabase.from('use_cases').delete().eq('id', id).select('id')

  if (error) throw new Error(friendlyError(error, 'Could not delete the use case.'))
  if (data.length === 0) throw new Error('This use case can no longer be deleted. Only pending use cases can be deleted.')
}
