import { supabase } from '../lib/supabaseClient'

// Load the signed-in user's profile (RLS only returns their own row,
// or every row for managers, so we filter by id explicitly).
export async function getMyProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, department_id, department:departments(name)')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw new Error(`Could not load your profile: ${error.message}`)
  return data
}
