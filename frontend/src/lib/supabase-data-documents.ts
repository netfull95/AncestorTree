/**
 * @project AncestorTree
 * @file src/lib/supabase-data-documents.ts
 * @description Supabase data functions for clan documents (Kho tài liệu)
 * @version 1.1.0
 * @updated 2026-07-15
 * @security SEC-CRIT-01: file size limit enforced on document upload (50MB max)
 * @security SEC-CRIT-02: MIME type allowlist enforced on document upload
 */

import { supabase } from './supabase';
import type { ClanDocument, DocumentCategory, CreateClanDocumentInput, UpdateClanDocumentInput } from '@/types';

/** SEC-CRIT-01: Maximum document upload size (50 MB) */
const MAX_DOCUMENT_SIZE = 50 * 1024 * 1024;

/**
 * SEC-CRIT-02: Allowlist of permitted MIME types for document upload.
 * Must stay in sync with the form's `accept` attribute
 * (image/*, .pdf, .doc, .docx, .mp4, .webm) in admin/documents/page.tsx.
 */
const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'video/mp4',
  'video/webm',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export async function getDocuments(category?: DocumentCategory, search?: string): Promise<ClanDocument[]> {
  let query = supabase
    .from('clan_documents')
    .select('*')
    .order('created_at', { ascending: false });

  if (category) {
    query = query.eq('category', category);
  }

  if (search) {
    query = query.ilike('title', `%${search}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function getDocument(id: string): Promise<ClanDocument | null> {
  const { data, error } = await supabase
    .from('clan_documents')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return data;
}

export async function getDocumentsByPerson(personId: string): Promise<ClanDocument[]> {
  const { data, error } = await supabase
    .from('clan_documents')
    .select('*')
    .eq('person_id', personId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createDocument(input: CreateClanDocumentInput): Promise<ClanDocument> {
  const { data, error } = await supabase
    .from('clan_documents')
    .insert(input)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateDocument(id: string, input: UpdateClanDocumentInput): Promise<ClanDocument> {
  const { data, error } = await supabase
    .from('clan_documents')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteDocument(id: string): Promise<void> {
  const { error } = await supabase
    .from('clan_documents')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export async function uploadDocumentFile(file: File, path: string): Promise<string> {
  // SEC-CRIT-01: Enforce file size limit before any upload
  if (file.size > MAX_DOCUMENT_SIZE) {
    throw new Error(`Tệp quá lớn. Tối đa ${MAX_DOCUMENT_SIZE / 1024 / 1024}MB.`);
  }

  // SEC-CRIT-02: Enforce MIME type allowlist before any upload
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(file.type)) {
    throw new Error(`Định dạng '${file.type || 'không xác định'}' không được hỗ trợ.`);
  }

  const isDesktop = typeof window !== 'undefined' &&
    process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true';

  if (isDesktop) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`/api/media/documents/${path}`, { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Upload failed');
    return `/api/media/documents/${path}`;
  }

  const { error } = await supabase.storage
    .from('media')
    .upload(`documents/${path}`, file, { upsert: true });

  if (error) throw error;

  const { data: urlData } = supabase.storage
    .from('media')
    .getPublicUrl(`documents/${path}`);

  return urlData.publicUrl;
}

export async function deleteDocumentFile(fileUrl: string): Promise<void> {
  const isDesktop = typeof window !== 'undefined' &&
    process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true';

  if (isDesktop) {
    const path = fileUrl.replace('/api/media/', '');
    await fetch(`/api/media/${path}`, { method: 'DELETE' });
    return;
  }

  // SEC-WARN-02: Use indexOf to handle URLs that contain multiple '/media/' segments.
  // e.g. https://x.co/storage/v1/object/public/media/documents/media/file.pdf
  // → correct path: 'documents/media/file.pdf' (not 'file.pdf')
  const markerIdx = fileUrl.indexOf('/storage/v1/object/public/media/');
  if (markerIdx !== -1) {
    const storagePath = fileUrl.slice(markerIdx + '/storage/v1/object/public/media/'.length);
    if (storagePath) {
      await supabase.storage.from('media').remove([storagePath]);
    }
    return;
  }
  // Fallback: try splitting on last '/media/' occurrence
  const lastMediaIdx = fileUrl.lastIndexOf('/media/');
  if (lastMediaIdx !== -1) {
    const storagePath = fileUrl.slice(lastMediaIdx + '/media/'.length);
    if (storagePath) {
      await supabase.storage.from('media').remove([storagePath]);
    }
  }
}
