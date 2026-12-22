type Candidate = {
  category: string; suggested_category: string | null; approved_category: string | null;
  status: string; name: string; request_text: string; mentions: number; updated_at: string;
};

export function assignment(row: Candidate) {
  return (row.status === 'approved' ? row.approved_category : row.suggested_category) || 'unknown';
}

export function filterDrafts<T extends Candidate>(rows: T[], source: string, query: string, category: string, popular: boolean) {
  const term = query.trim().toLowerCase();
  return rows.filter(row => (!source || row.category === source) && (!category || assignment(row) === category)
    && (row.name + ' ' + row.request_text).toLowerCase().includes(term))
    .sort((a,b) => (popular && b.mentions - a.mentions) || Date.parse(b.updated_at) - Date.parse(a.updated_at));
}
