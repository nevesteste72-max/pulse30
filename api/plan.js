// GET /api/plan?t=… — opens a "your plan" link from the e-mail and returns the quiz answers,
// which the app turns back into the same 30-day plan (lib/challengePlan.js buildChallenge).
import { json, route, httpError } from './_lib/core.js'
import { openPlan } from './_lib/plan-link.js'

export const GET = route(async request => {
  const answers = openPlan(new URL(request.url).searchParams.get('t'))
  if (!answers) throw httpError(400, 'invalid_link')
  return json(200, { quiz: answers })
})
