import { FlatOrgNode } from '../data/hierarchy';
import { EmploymentType, StaffMember, StaffStatus } from '../types/org';

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Eng\.|Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getStatusBadgeClasses(status: StaffStatus): {
  bg: string;
  text: string;
  dot: string;
} {
  switch (status) {
    case 'Active':
      return {
        bg: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70',
        text: 'text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500',
      };
    case 'Field Duty':
      return {
        bg: 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800/70',
        text: 'text-sky-700 dark:text-sky-300',
        dot: 'bg-sky-500',
      };
    case 'On Leave':
      return {
        bg: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70',
        text: 'text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500',
      };
    case 'Acting':
      return {
        bg: 'bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800/70',
        text: 'text-violet-700 dark:text-violet-300',
        dot: 'bg-violet-500',
      };
  }
}

export function getEmploymentBadgeClasses(type: EmploymentType): string {
  switch (type) {
    case 'Permanent':
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    case 'Contract':
      return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
    case 'Casual':
      return 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800';
    case 'Trainee':
      return 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800';
  }
}

function escapeCsv(val: string | undefined): string {
  let raw = val ?? '';
  const isPhoneLike = /^\+\d[\d\s\-()]+$/.test(raw.trim());
  if (!isPhoneLike && /^[=+\-@\t\r]/.test(raw)) {
    raw = `'${raw}`;
  }
  const s = raw.replace(/"/g, '""');
  return `"${s}"`;
}

export function exportStaffToCsv(
  staff: StaffMember[],
  nodeMap: Record<string, FlatOrgNode>,
  filename = 'nwsdb-akkaraipattu-staff.csv'
): void {
  const headers = [
    'EPF / Emp No',
    'Full Name',
    'NIC Number',
    'Designation',
    'Grade',
    'Hierarchy Path',
    'Level Title',
    'Station',
    'Home Address',
    'Phone',
    'WhatsApp Number',
    'Emergency Contact',
    'Email',
    'Employment Type',
    'Status',
    'Joined Date',
    'Pension Date',
    'Shift / Route',
    'Notes',
  ];

  const rows = staff.map((s) => {
    const nodeEntry = nodeMap[s.nodeId];
    return [
      escapeCsv(s.empNo),
      escapeCsv(s.fullName),
      escapeCsv(s.nic),
      escapeCsv(s.designation),
      escapeCsv(s.grade),
      escapeCsv(nodeEntry?.pathTitles.join(' > ') ?? s.nodeId),
      escapeCsv(nodeEntry?.node.title ?? s.nodeId),
      escapeCsv(s.station),
      escapeCsv(s.homeAddress),
      escapeCsv(s.phone),
      escapeCsv(s.whatsappNumber),
      escapeCsv(s.emergencyContact),
      escapeCsv(s.email),
      escapeCsv(s.employmentType),
      escapeCsv(s.status),
      escapeCsv(s.joinedDate),
      escapeCsv(s.pensionDate),
      escapeCsv(s.shiftOrRoute),
      escapeCsv(s.notes),
    ].join(',');
  });

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportStaffToJson(staff: StaffMember[]): void {
  const payload = {
    region: 'NWSDB Akkaraipattu Region',
    exportedAt: new Date().toISOString(),
    totalRecords: staff.length,
    staff,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nwsdb-akkaraipattu-staff-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Converts an ISO `YYYY-MM-DD` string to `DD/MM/YYYY` for display. */
export function formatIsoToDmy(iso: string | undefined): string {
  if (!iso) return '';
  const trimmed = iso.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return trimmed;
}

/** Parses `DD/MM/YYYY` (or `DD-MM-YYYY` / `YYYY-MM-DD`) and returns a validated `YYYY-MM-DD` string or `null`. */
export function parseDmyToIso(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let day: number;
  let month: number;
  let year: number;

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    return null;
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Formats typed digits into `DD/MM/YYYY` as the user types. */
export function maskDmyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
