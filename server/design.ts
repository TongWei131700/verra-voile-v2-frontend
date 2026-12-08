import { createHash, randomBytes } from 'node:crypto';
import { GraphQLError } from 'graphql';
import { database } from './database';

export const sessionCookie = 'verra_design';
export const sessionMaxAge = 30 * 24 * 60 * 60;

export type DesignContext = { token?: string; newToken?: string; allowWrite?: boolean };

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function validId(id: string) {
  return /^[1-9]\d{0,17}$/.test(id);
}

export async function designDraft({ venueId }: { venueId: string }, { token }: DesignContext) {
  if (!token || !validId(venueId)) return null;
  const { rows: [draft] } = await database().query(`
    SELECT d.venue_id AS "venueId", d.notes, d.updated_at AS "updatedAt"
    FROM design_drafts d JOIN design_sessions s ON s.digest = d.session_digest
    JOIN venues v ON v.id = d.venue_id AND v.published
    WHERE d.session_digest = $1 AND d.venue_id = $2 AND s.expires_at > now()
  `, [digest(token), venueId]);
  return draft ?? null;
}

export async function saveDesignDraft({ input }: { input: { venueId: string; notes: string } }, context: DesignContext) {
  if (!context.allowWrite) throw new GraphQLError('Same-origin request required', { extensions: { code: 'FORBIDDEN' } });
  if (!validId(input.venueId) || Array.from(input.notes).length > 2000 || input.notes.includes('\0')) {
    throw new GraphQLError('Invalid draft input', { extensions: { code: 'BAD_USER_INPUT' } });
  }
  const client = await database().connect();
  let newToken: string | undefined;
  try {
    await client.query('BEGIN');
    const { rowCount } = await client.query('SELECT id FROM venues WHERE id = $1 AND published FOR SHARE', [input.venueId]);
    if (!rowCount) throw new GraphQLError('Venue not found', { extensions: { code: 'NOT_FOUND' } });
    let session = context.token ? digest(context.token) : undefined;
    if (session) {
      const existing = await client.query('SELECT digest FROM design_sessions WHERE digest = $1 AND expires_at > now() FOR SHARE', [session]);
      if (!existing.rowCount) session = undefined;
    }
    if (!session) {
      newToken = randomBytes(32).toString('base64url');
      session = digest(newToken);
      await client.query('INSERT INTO design_sessions(digest, expires_at) VALUES ($1, now() + interval \'30 days\')', [session]);
    }
    const { rows: [draft] } = await client.query(`
      INSERT INTO design_drafts (session_digest, venue_id, notes)
      VALUES ($1, $2, $3)
      ON CONFLICT (session_digest, venue_id) DO UPDATE SET notes = excluded.notes, updated_at = now()
      RETURNING venue_id AS "venueId", notes, updated_at AS "updatedAt"
    `, [session, input.venueId, input.notes]);
    await client.query('COMMIT');
    if (newToken) context.token = context.newToken = newToken;
    return draft;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
