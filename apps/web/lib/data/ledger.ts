import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isFixtureEmpty, isFixtureMode } from '@/lib/supabase/env';
import type { CreditLedgerRow, SubscriptionRow } from '@/lib/supabase/types';
import { FIXTURE_LEDGER, FIXTURE_SUBSCRIPTION } from './fixtures';

export async function listLedger(limit = 50): Promise<CreditLedgerRow[]> {
  if (isFixtureEmpty()) return [];
  if (isFixtureMode()) return FIXTURE_LEDGER.slice(0, limit);
  const supabase = await createClient();
  const { data, error } = await supabase.from('credit_ledger').select('*').order('id', { ascending: false }).limit(limit);
  if (error) throw new Error('historique illisible : ' + error.message);
  return data;
}

/** Crédits rendus pour un job (ligne `refund` du registre), ou 0. */
export async function refundFor(jobId: string): Promise<number> {
  if (isFixtureMode()) return FIXTURE_LEDGER.find((l) => l.job_id === jobId && l.reason === 'refund')?.delta ?? 0;
  const supabase = await createClient();
  const { data } = await supabase.from('credit_ledger').select('delta').eq('job_id', jobId).eq('reason', 'refund').maybeSingle();
  return data?.delta ?? 0;
}

export async function getSubscription(): Promise<SubscriptionRow | null> {
  if (isFixtureMode()) return FIXTURE_SUBSCRIPTION;
  const supabase = await createClient();
  const { data } = await supabase.from('subscriptions').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle();
  return data;
}
