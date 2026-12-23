/**
 * Innings summary generator (computed facts + highlights, optional LLM wording).
 */
export async function generateInningsSummary({ innings, facts = [], highlights = [] }) {
  return {
    innings,
    summary: facts.join(' '),
    highlights,
  };
}
