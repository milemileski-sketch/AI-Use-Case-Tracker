import { supabase } from '../lib/supabaseClient'

// Departments are public reference data (readable before login, for signup).
export async function getDepartments() {
  const { data, error } = await supabase.from('departments').select('id, name').order('name')

  if (error) throw new Error(`Could not load departments: ${error.message}`)
  return data
}
