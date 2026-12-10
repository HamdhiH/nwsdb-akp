import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Filter,
  Phone,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { CATEGORY_META, FlatOrgNode } from '../data/hierarchy';
import { EmploymentType, OrgCategory, StaffMember, StaffStatus } from '../types/org';
import {
  exportStaffToCsv,
  getEmploymentBadgeClasses,
  getInitials,
  getStatusBadgeClasses,
} from '../utils/staffHelpers';

interface DirectoryViewProps {
  staff: StaffMember[];
  nodeMap: Record<string, FlatOrgNode>;
  onEditStaff: (member: StaffMember) => void;
  onAddStaff: (nodeId: string) => void;
  onJumpToNode: (nodeId: string) => void;
}

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  staff,
  nodeMap,
  onEditStaff,
  onAddStaff,
  onJumpToNode,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<OrgCategory | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<StaffStatus | 'ALL'>('ALL');
  const [empTypeFilter, setEmpTypeFilter] = useState<EmploymentType | 'ALL'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter((s) => {
      const nodeEntry = nodeMap[s.nodeId];
      if (categoryFilter !== 'ALL' && nodeEntry?.node.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (empTypeFilter !== 'ALL' && s.employmentType !== empTypeFilter) return false;

      if (!q) return true;
      const pathStr = nodeEntry?.pathTitles.join(' ').toLowerCase() ?? '';
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.empNo.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.grade.toLowerCase().includes(q) ||
        s.station.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.email?.toLowerCase().includes(q) ?? false) ||
        (s.nic?.toLowerCase().includes(q) ?? false) ||
        (s.homeAddress?.toLowerCase().includes(q) ?? false) ||
        (s.whatsappNumber?.toLowerCase().includes(q) ?? false) ||
        (s.emergencyContact?.toLowerCase().includes(q) ?? false) ||
        (s.shiftOrRoute?.toLowerCase().includes(q) ?? false) ||
        (s.notes?.toLowerCase().includes(q) ?? false) ||
        pathStr.includes(q)
      );
    });
  }, [staff, nodeMap, query, categoryFilter, statusFilter, empTypeFilter]);

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-6 space-y-5">
      {/* Header + Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-sky-600" />
              Regional Staff Directory
            </h1>
            <p className="text-base text-slate-500 dark:text-slate-400">
              Search and filter across all {staff.length} staff members in NWSDB Akkaraipattu Region
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportStaffToCsv(filtered, nodeMap)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Filtered CSV ({filtered.length})
            </button>
            <button
              type="button"
              onClick={() => onAddStaff('rm-om')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-base font-semibold text-white hover:bg-sky-700 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              New Staff
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, EPF, NIC, email, phone, address, station, route..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 py-2 pl-9 pr-3 text-base text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as OrgCategory | 'ALL')
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 py-2 pl-8 pr-3 text-base text-slate-800 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="ALL">All Divisions / Areas</option>
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as StaffStatus | 'ALL')
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 py-2 px-3 text-base text-slate-800 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Field Duty">Field Duty</option>
              <option value="On Leave">On Leave</option>
              <option value="Acting">Acting</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={empTypeFilter}
              onChange={(e) =>
                setEmpTypeFilter(e.target.value as EmploymentType | 'ALL')
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 py-2 px-3 text-base text-slate-800 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">All Cadre Types</option>
              <option value="Permanent">Permanent</option>
              <option value="Contract">Contract</option>
              <option value="Casual">Casual</option>
              <option value="Trainee">Trainee</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty Database Onboarding vs. Results Table */}
      {staff.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-14 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            No staff records yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-base text-slate-500 dark:text-slate-400">
            The regional staff database is empty. Add your first staff member to start building the Akkaraipattu Region directory and organizational chart.
          </p>
          <button
            type="button"
            onClick={() => onAddStaff('rm-om')}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-base font-semibold text-white shadow-sm shadow-sky-600/20 hover:bg-sky-700 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Add First Staff Member
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-base">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-[15px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold">Staff Name & EPF</th>
                  <th className="px-4 py-3 font-semibold">Designation</th>
                  <th className="px-4 py-3 font-semibold">Hierarchy Level</th>
                  <th className="px-4 py-3 font-semibold">Station / Shift / Route</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Locate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-lg text-slate-500 dark:text-slate-400"
                    >
                      No staff members found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((member) => {
                    const nodeEntry = nodeMap[member.nodeId];
                    const cat = nodeEntry
                      ? CATEGORY_META[nodeEntry.node.category]
                      : CATEGORY_META.executive;
                    const st = getStatusBadgeClasses(member.status);
                    const empBadge = getEmploymentBadgeClasses(member.employmentType);
                    const cleanPhone = member.phone.trim();
                    const hasPhone =
                      cleanPhone.length > 0 && cleanPhone.toUpperCase() !== 'N/A';

                    return (
                      <tr
                        key={member.id}
                        onClick={() => onEditStaff(member)}
                        className="hover:bg-sky-50/40 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-teal-600 text-[15px] font-bold text-white">
                              {getInitials(member.fullName)}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {member.fullName}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-sm text-slate-500">
                                  {member.empNo}
                                </span>
                                <span
                                  className={`rounded border px-1 py-0 text-[13px] font-medium ${empBadge}`}
                                >
                                  {member.employmentType}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {member.designation}
                          </div>
                          {member.grade && (
                            <div className="text-[15px] text-slate-500">
                              {member.grade}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 max-w-[240px]">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold ${cat.badgeBg} ${cat.accentText}`}
                          >
                            {nodeEntry?.node.title ?? member.nodeId}
                          </span>
                          <div
                            className="mt-0.5 truncate text-sm text-slate-400"
                            title={nodeEntry?.pathTitles.join(' › ')}
                          >
                            {nodeEntry?.pathTitles.slice(1, -1).join(' › ') ||
                              'Regional HQ'}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="text-slate-700 dark:text-slate-300">
                            {member.station || (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                          {member.shiftOrRoute && (
                            <div className="text-[15px] font-medium text-sky-600 dark:text-sky-400">
                              {member.shiftOrRoute}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {hasPhone ? (
                            <a
                              href={`tel:${cleanPhone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-mono text-[15px] text-slate-700 dark:text-slate-300 hover:text-sky-600"
                            >
                              <Phone className="h-3 w-3" />
                              {cleanPhone}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm font-semibold ${st.bg} ${st.text}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                            {member.status}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToNode(member.nodeId);
                            }}
                            title="View in Dashboard"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[15px] font-medium text-slate-600 dark:text-slate-300 hover:border-sky-500 hover:text-sky-600 cursor-pointer"
                          >
                            Open
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
