export type OrgCategory =
  | 'executive'
  | 'commercial'
  | 'laboratory'
  | 'it'
  | 'engineering'
  | 'social'
  | 'mechanical'
  | 'finance'
  | 'area_akkaraipattu'
  | 'area_kalmunai';

export type NodeKind =
  | 'executive'
  | 'division_head'
  | 'supervisory'
  | 'administrative'
  | 'technical'
  | 'wss'
  | 'facility'
  | 'field_group';

export type StaffStatus = 'Active' | 'Field Duty' | 'On Leave' | 'Acting';

export type EmploymentType = 'Permanent' | 'Contract' | 'Casual' | 'Trainee';

export interface OrgNode {
  id: string;
  code: string;
  title: string;
  subtitle?: string;
  category: OrgCategory;
  kind: NodeKind;
  approvedCadre: number;
  location?: string;
  responsibilities: string[];
  children: OrgNode[];
}

export interface OrgNodeRecord {
  id: string;
  parentId: string | null;
  sortOrder: number;
  code: string;
  title: string;
  subtitle?: string;
  category: OrgCategory;
  kind: NodeKind;
  approvedCadre: number;
  location?: string;
  responsibilities: string[];
}

export interface StaffMember {
  id: string;
  nodeId: string;
  empNo: string;
  fullName: string;
  designation: string;
  grade: string;
  phone: string;
  whatsappNumber?: string;
  emergencyContact?: string;
  email?: string;
  nic?: string;
  homeAddress?: string;
  station: string;
  employmentType: EmploymentType;
  status: StaffStatus;
  joinedDate: string;
  pensionDate?: string;
  shiftOrRoute?: string;
  notes?: string;
}

export type ViewMode = 'dashboard' | 'directory';
