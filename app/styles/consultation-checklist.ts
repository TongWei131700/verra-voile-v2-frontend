export type ConsultationGroup = {
  code: string;
  stage: string;
  title: string;
  questions: { id: number; text: string; note: string | null }[];
};

export async function loadConsultationChecklist(): Promise<ConsultationGroup[] | null> {
  try {
    const url = new URL('/consultation-checklist', process.env.BACKEND_URL ?? 'http://127.0.0.1:3001');
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch {
    return null;
  }
}
