import type { EmailTemplate } from '../types/emails';

let cachedEmailTemplates: EmailTemplate[] | null = null;

export async function loadEmailTemplates(): Promise<EmailTemplate[]> {
  if (cachedEmailTemplates) return cachedEmailTemplates;
  const mod = await import('./emailTemplates.json');
  cachedEmailTemplates = (mod.default ?? mod) as EmailTemplate[];
  return cachedEmailTemplates;
}
