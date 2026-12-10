/// <reference types="vite/client" />
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  EmploymentType,
  NodeKind,
  OrgCategory,
  OrgNodeRecord,
  StaffMember,
  StaffStatus,
} from '../types/org';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseUrl = rawSupabaseUrl
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '');
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const RM_ALLOWED_EMAIL =
  import.meta.env.VITE_RM_EMAIL?.trim().toLowerCase() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface StaffRow {
  id: string;
  node_id: string;
  emp_no: string;
  full_name: string;
  designation: string | null;
  grade: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  emergency_contact: string | null;
  email: string | null;
  nic: string | null;
  home_address: string | null;
  station: string | null;
  employment_type: EmploymentType;
  status: StaffStatus;
  joined_date: string;
  pension_date: string | null;
  shift_or_route: string | null;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function optStr(val: string | null | undefined): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function optDb(val: string | undefined): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isAuthorizedRmEmail(email: string | null | undefined): boolean {
  if (!RM_ALLOWED_EMAIL) return Boolean(email);
  return Boolean(email && email.trim().toLowerCase() === RM_ALLOWED_EMAIL);
}

export function rowToStaffMember(row: StaffRow): StaffMember {
  return {
    id: row.id,
    nodeId: row.node_id,
    empNo: row.emp_no ?? '',
    fullName: row.full_name ?? '',
    designation: row.designation ?? '',
    grade: row.grade ?? '',
    phone: row.phone ?? '',
    whatsappNumber: optStr(row.whatsapp_number),
    emergencyContact: optStr(row.emergency_contact),
    email: optStr(row.email),
    nic: optStr(row.nic),
    homeAddress: optStr(row.home_address),
    station: row.station ?? '',
    employmentType: row.employment_type,
    status: row.status,
    joinedDate: row.joined_date ?? '',
    pensionDate: optStr(row.pension_date),
    shiftOrRoute: optStr(row.shift_or_route),
    notes: optStr(row.notes),
  };
}

export function staffMemberToRow(
  member: Omit<StaffMember, 'id'> & { id?: string }
): Omit<StaffRow, 'id' | 'created_at' | 'updated_at'> & { id?: string } {
  const row: Omit<StaffRow, 'id' | 'created_at' | 'updated_at'> & { id?: string } = {
    node_id: member.nodeId,
    emp_no: member.empNo.trim(),
    full_name: member.fullName.trim(),
    designation: (member.designation ?? '').trim(),
    grade: (member.grade ?? '').trim(),
    phone: (member.phone ?? '').trim(),
    whatsapp_number: optDb(member.whatsappNumber),
    emergency_contact: optDb(member.emergencyContact),
    email: optDb(member.email),
    nic: optDb(member.nic),
    home_address: optDb(member.homeAddress),
    station: (member.station ?? '').trim(),
    employment_type: member.employmentType,
    status: member.status,
    joined_date: member.joinedDate,
    pension_date: optDb(member.pensionDate),
    shift_or_route: optDb(member.shiftOrRoute),
    notes: optDb(member.notes),
  };

  if (member.id && UUID_RE.test(member.id)) {
    row.id = member.id;
  }
  return row;
}

function toFriendlyDbError(
  error: { code?: string; message?: string } | null,
  fallback: string
): Error {
  if (error?.code === '23505') {
    return new Error('A record with this unique identifier already exists.');
  }
  if (error?.code === '23503') {
    return new Error(
      'Operation blocked because linked staff or sub-levels still reference this hierarchy level.'
    );
  }
  if (error?.code === '23514') {
    return new Error(
      'Record failed database validation (check status, employment type, category, kind, or dates).'
    );
  }
  if (error?.code === '42501') {
    return new Error(
      'Permission denied. Please sign in with the authorized Regional Manager account.'
    );
  }
  return new Error(error?.message || fallback);
}

function requireClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Database is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.'
    );
  }
  return supabase;
}

export async function fetchStaff(): Promise<StaffMember[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('staff')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw toFriendlyDbError(error, 'Failed to load staff records.');
  return ((data as StaffRow[] | null) ?? []).map(rowToStaffMember);
}

export async function insertStaff(
  payload: Omit<StaffMember, 'id'>
): Promise<StaffMember> {
  const client = requireClient();
  const row = staffMemberToRow(payload);
  const { data, error } = await client
    .from('staff')
    .insert(row)
    .select('*')
    .single();

  if (error || !data) throw toFriendlyDbError(error, 'Failed to add staff member.');
  return rowToStaffMember(data as StaffRow);
}

export async function updateStaff(
  id: string,
  payload: Omit<StaffMember, 'id'>
): Promise<StaffMember> {
  const client = requireClient();
  const row = staffMemberToRow(payload);
  delete row.id;

  const { data, error } = await client
    .from('staff')
    .update(row)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) throw toFriendlyDbError(error, 'Failed to update staff member.');
  return rowToStaffMember(data as StaffRow);
}

export async function deleteStaff(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('staff').delete().eq('id', id);
  if (error) throw toFriendlyDbError(error, 'Failed to delete staff member.');
}

export async function upsertStaffBatch(
  members: StaffMember[]
): Promise<StaffMember[]> {
  const client = requireClient();
  if (members.length === 0) return [];

  // Deduplicate by empNo (case-insensitive) so a single UPSERT statement never updates the same row twice
  const byEmpNo = new Map<string, ReturnType<typeof staffMemberToRow>>();
  for (const m of members) {
    const row = staffMemberToRow(m);
    delete row.id;
    byEmpNo.set(row.emp_no.toLowerCase(), row);
  }

  const { data, error } = await client
    .from('staff')
    .upsert(Array.from(byEmpNo.values()), { onConflict: 'emp_no' })
    .select('*');

  if (error) throw toFriendlyDbError(error, 'Failed to import staff records.');
  return ((data as StaffRow[] | null) ?? []).map(rowToStaffMember);
}

// ============================================================================
// Organizational Hierarchy Nodes (public.org_nodes)
// ============================================================================

export interface OrgNodeRow {
  id: string;
  parent_id: string | null;
  sort_order: number;
  code: string;
  title: string;
  subtitle: string | null;
  category: string;
  kind: string;
  approved_cadre: number;
  location: string | null;
  responsibilities: string[] | null;
}

function rowToOrgNodeRecord(row: OrgNodeRow): OrgNodeRecord {
  return {
    id: row.id,
    parentId: row.parent_id ?? null,
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
    code: row.code,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    category: row.category as OrgCategory,
    kind: row.kind as NodeKind,
    approvedCadre: typeof row.approved_cadre === 'number' ? row.approved_cadre : 0,
    location: row.location ?? undefined,
    responsibilities: Array.isArray(row.responsibilities)
      ? row.responsibilities.filter((r): r is string => typeof r === 'string')
      : [],
  };
}

function orgNodeRecordToRow(record: OrgNodeRecord): OrgNodeRow {
  return {
    id: record.id.trim(),
    parent_id: record.parentId ? record.parentId.trim() : null,
    sort_order: Math.max(0, Math.floor(record.sortOrder || 0)),
    code: record.code.trim(),
    title: record.title.trim(),
    subtitle: optDb(record.subtitle),
    category: record.category,
    kind: record.kind,
    approved_cadre: Math.max(0, Math.floor(record.approvedCadre || 0)),
    location: optDb(record.location),
    responsibilities: (record.responsibilities ?? [])
      .map((line) => line.trim())
      .filter(Boolean),
  };
}

export async function fetchOrgNodes(): Promise<OrgNodeRecord[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('org_nodes')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });

  if (error) throw toFriendlyDbError(error, 'Failed to load organizational hierarchy.');
  return ((data as OrgNodeRow[] | null) ?? []).map(rowToOrgNodeRecord);
}

export async function seedDefaultOrgNodesIfEmpty(
  defaultRows: OrgNodeRecord[]
): Promise<OrgNodeRecord[]> {
  const existing = await fetchOrgNodes();
  if (existing.length > 0) return existing;

  const client = requireClient();
  const rowsToInsert = defaultRows.map(orgNodeRecordToRow);
  const { error } = await client
    .from('org_nodes')
    .upsert(rowsToInsert, { onConflict: 'id', ignoreDuplicates: true });

  if (error) throw toFriendlyDbError(error, 'Failed to initialize default organizational hierarchy.');
  return fetchOrgNodes();
}

export async function insertOrgNode(payload: OrgNodeRecord): Promise<OrgNodeRecord> {
  const client = requireClient();
  const row = orgNodeRecordToRow(payload);
  const { data, error } = await client
    .from('org_nodes')
    .insert(row)
    .select('*')
    .single();

  if (error || !data) throw toFriendlyDbError(error, 'Failed to add hierarchy level.');
  return rowToOrgNodeRecord(data as OrgNodeRow);
}

export async function updateOrgNode(
  id: string,
  payload: Omit<OrgNodeRecord, 'id' | 'parentId' | 'sortOrder'>
): Promise<OrgNodeRecord> {
  const client = requireClient();
  const updatePayload = {
    code: payload.code.trim(),
    title: payload.title.trim(),
    subtitle: optDb(payload.subtitle),
    category: payload.category,
    kind: payload.kind,
    approved_cadre: Math.max(0, Math.floor(payload.approvedCadre || 0)),
    location: optDb(payload.location),
    responsibilities: (payload.responsibilities ?? [])
      .map((line) => line.trim())
      .filter(Boolean),
  };

  const { data, error } = await client
    .from('org_nodes')
    .update(updatePayload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) throw toFriendlyDbError(error, 'Failed to update hierarchy level.');
  return rowToOrgNodeRecord(data as OrgNodeRow);
}

export async function moveOrgNode(
  nodeId: string,
  newParentId: string,
  newSortOrder?: number | null
): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('move_org_node', {
    p_node_id: nodeId,
    p_new_parent_id: newParentId,
    p_new_sort_order:
      typeof newSortOrder === 'number' ? Math.max(0, Math.floor(newSortOrder)) : null,
  });
  if (error) throw toFriendlyDbError(error, 'Failed to move hierarchy level.');
}

export async function deleteOrgNode(
  nodeId: string,
  targetNodeId?: string | null
): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('delete_org_node', {
    p_node_id: nodeId,
    p_target_node_id: targetNodeId || null,
  });
  if (error) throw toFriendlyDbError(error, 'Failed to delete hierarchy level.');
}
