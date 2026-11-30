import 'server-only';
import { NextResponse } from 'next/server';
import type { z } from 'zod';
import type { ApiError } from './contracts';

export const fail = (status: number, body: ApiError) => NextResponse.json(body, { status });

/**
 * Réponse des routes pas encore branchées. Jamais de faux succès : le client
 * reçoit un 501 explicite et sait ce qui manque.
 */
export const notImplemented = (message: string, needs: string) => fail(501, { error: 'not_implemented', message, needs });

/** Lit et valide le corps JSON d'une requête. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<{ ok: true; data: z.infer<T> } | { ok: false; res: NextResponse }> {
  const json = await req.json().catch(() => undefined);
  const parsed = schema.safeParse(json ?? {});
  if (!parsed.success) {
    return { ok: false, res: fail(400, { error: 'invalid_input', message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' ; ') }) };
  }
  return { ok: true, data: parsed.data };
}
