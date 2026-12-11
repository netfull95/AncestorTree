/**
 * @project AncestorTree
 * @file src/lib/supabase-data-registrations.ts
 * @description Data layer for member registration requests
 * @version 1.0.0
 * @updated 2026-03-09
 */

import { supabase } from './supabase';
import type { MemberRegistration, CreateRegistrationInput } from '@/types';

/** Public writes go through server validation and a shared database rate limit. */
export async function submitRegistration(input: CreateRegistrationInput): Promise<void> {
  const response = await fetch('/api/registrations', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Không gửi được đăng ký.');
}

/** Get all registrations (admin/editor only). */
export async function getRegistrations(status?: string): Promise<MemberRegistration[]> {
  let query = supabase
    .from('member_registrations')
    .select('*')
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

/** Get pending registration count (for admin badge). */
export async function getPendingRegistrationCount(): Promise<number> {
  const { count, error } = await supabase
    .from('member_registrations')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  if (error) throw error;
  return count || 0;
}

/** Approve a registration. */
export async function approveRegistration(id: string, personId?: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase
    .from('member_registrations')
    .update({
      status: 'approved',
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      ...(personId ? { person_id: personId } : {}),
    })
    .eq('id', id);

  if (error) throw error;
}

/** Reject a registration with reason. */
export async function rejectRegistration(id: string, reason: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase
    .from('member_registrations')
    .update({
      status: 'rejected',
      reject_reason: reason.trim(),
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) throw error;
}

/** Delete a registration (admin only). */
export async function deleteRegistration(id: string): Promise<void> {
  const { error } = await supabase
    .from('member_registrations')
    .delete()
    .eq('id', id);

  if (error) throw error;
}
