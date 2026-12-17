import { AI_TOOLS, CATEGORIES, LIMITS } from './constants'

// Client-side checks for a good UX. The database enforces the same rules.
export function validateUseCase(values) {
  const errors = {}
  const title = values.title.trim()
  const description = values.description.trim()
  const hours = Number(values.weeklyHoursSaved)

  if (title.length < LIMITS.TITLE_MIN || title.length > LIMITS.TITLE_MAX) {
    errors.title = `Title must be ${LIMITS.TITLE_MIN}–${LIMITS.TITLE_MAX} characters.`
  }

  if (description.length < LIMITS.DESCRIPTION_MIN || description.length > LIMITS.DESCRIPTION_MAX) {
    errors.description = `Description must be ${LIMITS.DESCRIPTION_MIN}–${LIMITS.DESCRIPTION_MAX} characters.`
  }

  if (!AI_TOOLS.includes(values.aiTool)) errors.aiTool = 'Please choose an AI tool.'
  if (!CATEGORIES.includes(values.category)) errors.category = 'Please choose a category.'

  if (values.weeklyHoursSaved === '' || Number.isNaN(hours)) {
    errors.weeklyHoursSaved = 'Please enter the hours saved per week.'
  } else if (hours <= 0 || hours > LIMITS.HOURS_MAX) {
    errors.weeklyHoursSaved = `Enter a number greater than 0 and at most ${LIMITS.HOURS_MAX}.`
  } else if (Math.round(hours * 100) !== hours * 100) {
    errors.weeklyHoursSaved = 'Use at most two decimal places.'
  }

  return errors
}
