import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  LayoutGrid,
  List,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CATEGORY_META,
  NODE_MAP,
  getSubtreeApprovedCadre,
  getSubtreeNodeIds,
} from '../data/hierarchy';
import { StaffMember, StaffStatus } from '../types/org';
import {
  exportStaffToCsv,
  getEmploymentBadgeClasses,
  getInitials,
  getStatusBadgeClasses,
} from '../utils/staffHelpers';

interface NodeDetailPanelProps {
  nodeId: string;
  staff: StaffMember[];
  onSelectNode: (nodeId: string) => void;
  onAddStaff: (nodeId: string) => void;
  onEditStaff: (member: StaffMember) => void;
}

export const NodeDetailPanel: React.FC<NodeDetailPanelProps> = ({
  nodeId,
  staff,
  onSelectNode,
  onAddStaff,
  onEditStaff,
}) => {
  const flatEntry = NODE_MAP[nodeId] ?? NODE_MAP['rm-om'];
  const node = flatEntry.node;
  const cat = CATEGORY_META[node.category];

  const [includeSubtree, setIncludeSubtree] = useState<boolean>(
    node.children.length > 0 && node.kind !== 'executive'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StaffStatus | 'ALL'>('ALL');
  const [rosterLayout, setRosterLayout] = useState<'cards' | 'table'>('cards');

  // Keep includeSubtree sensible when switching nodes
  React.useEffect(() => {
    setSearchQuery('');
    setStatusFilter('ALL');
    if (node.children.length === 0) {
      setIncludeSubtree(false);
    }
  }, [nodeId, node.children.length]);

  const subtreeIds = useMemo(() => new Set(getSubtreeNodeIds(node.id)), [node.id]);

  const directStaff = useMemo(
    () => staff.filter((s) => s.nodeId === node.id),
    [staff, node.id]
  );

  const subtreeStaff = useMemo(
    () => staff.filter((s) => subtreeIds.has(s.nodeId)),
    [staff, subtreeIds]
  );

  const activeScopeStaff =
    includeSubtree && node.children.length > 0 ? subtreeStaff : directStaff;

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeScopeStaff.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      const nodeTitle = NODE_MAP[s.nodeId]?.node.title.toLowerCase() ?? '';
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.empNo.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.station.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.nic?.toLowerCase().includes(q) ?? false) ||
        (s.homeAddress?.toLowerCase().includes(q) ?? false) ||
        (s.whatsappNumber?.toLowerCase().includes(q) ?? false) ||
        (s.emergencyContact?.toLowerCase().includes(q) ?? false) ||
        nodeTitle.includes(q)
      );
    });
  }, [activeScopeStaff, searchQuery, statusFilter]);

  const approvedCadre =
    includeSubtree && node.children.length > 0
      ? getSubtreeApprovedCadre(node.id)
      : node.approvedCadre;

  const statusSummary = useMemo(() => {
    const counts = { Active: 0, 'Field Duty': 0, 'On Leave': 0, Acting: 0 };
    for (const s of subtreeStaff) {
      counts[s.status] = (counts[s.status] ?? 0) + 1;
    }
    return counts;
  }, [subtreeStaff]);

  const cadreRatio =
    approvedCadre > 0
      ? Math.min(100, Math.round((activeScopeStaff.length / approvedCadre) * 100))
      : 100;

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-6 space-y-5">
      {/* Clickable Breadcrumb Trail */}
      <nav
        aria-label="Hierarchy Breadcrumb"
        className="flex flex-wrap items-center gap-1 text-base text-slate-500 dark:text-slate-400"
      >
        {flatEntry.pathIds.map((pid, idx) => {
          const isLast = idx === flatEntry.pathIds.length - 1;
          const title = flatEntry.pathTitles[idx];
          return (
            <React.Fragment key={pid}>
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
              <button
                type="button"
                onClick={() => onSelectNode(pid)}
                className={`rounded px-1.5 py-0.5 transition-colors ${
                  isLast
                    ? 'bg-sky-100/80 dark:bg-sky-950 font-semibold text-sky-800 dark:text-sky-300'
                    : 'hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {title}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Node Header Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className={`h-1.5 w-full ${cat.accentBg}`} />
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[15px] font-semibold ${cat.badgeBg} ${cat.accentText} ${cat.accentBorder}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${cat.dotColor}`} />
                  {cat.label}
                </span>
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[15px] font-medium text-slate-600 dark:text-slate-300">
                  {node.code}
                </span>
                {node.location && (
                  <span className="inline-flex items-center gap-1 text-base text-slate-500 dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {node.location}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
                {node.title}
              </h1>
              {node.subtitle && (
                <p className="text-lg text-slate-600 dark:text-slate-400">
                  {node.subtitle}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  exportStaffToCsv(
                    activeScopeStaff,
                    NODE_MAP,
                    `nwsdb-${node.code.toLowerCase()}-staff.csv`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => onAddStaff(node.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-base font-semibold text-white shadow-sm shadow-sky-600/20 hover:bg-sky-700 transition-colors cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Staff to Level
              </button>
            </div>
          </div>

          {/* KPI Strip for Selected Node */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <div className="text-[15px] font-medium text-slate-500 dark:text-slate-400">
                Direct at This Level
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[28px] font-bold font-display text-slate-900 dark:text-white">
                  {directStaff.length}
                </span>
                {node.approvedCadre > 0 && (
                  <span className="text-base text-slate-500 dark:text-slate-400">
                    / {node.approvedCadre} cadre
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <div className="text-[15px] font-medium text-slate-500 dark:text-slate-400">
                Total Subtree Staff
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[28px] font-bold font-display text-sky-600 dark:text-sky-400">
                  {subtreeStaff.length}
                </span>
                <span className="text-base text-slate-500 dark:text-slate-400">
                  across {subtreeIds.size} level{subtreeIds.size > 1 ? 's' : ''}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <div className="text-[15px] font-medium text-slate-500 dark:text-slate-400">
                Active & Field Duty
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[28px] font-bold font-display text-emerald-600 dark:text-emerald-400">
                  {statusSummary.Active + statusSummary['Field Duty']}
                </span>
                <span className="text-base text-slate-500 dark:text-slate-400">
                  ({statusSummary['Field Duty']} on field)
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
              <div className="text-[15px] font-medium text-slate-500 dark:text-slate-400">
                Cadre Fulfillment
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full transition-all ${
                      cadreRatio >= 90
                        ? 'bg-emerald-500'
                        : cadreRatio >= 65
                        ? 'bg-sky-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${cadreRatio}%` }}
                  />
                </div>
                <span className="font-mono text-base font-semibold text-slate-700 dark:text-slate-200">
                  {approvedCadre > 0 ? `${cadreRatio}%` : 'N/A'}
                </span>
              </div>
              {approvedCadre > activeScopeStaff.length && (
                <div className="mt-1 text-sm text-amber-600 dark:text-amber-400 font-medium">
                  {approvedCadre - activeScopeStaff.length} vacant position(s)
                </div>
              )}
            </div>
          </div>

          {/* Key Responsibilities */}
          {node.responsibilities.length > 0 && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-[15px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                Functional Scope & Responsibilities
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-base text-slate-700 dark:text-slate-300">
                {node.responsibilities.map((resp, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${cat.dotColor}`} />
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Immediate Sub-Levels Navigation Cards */}
      {node.children.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sub-Levels Under {node.title} ({node.children.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {node.children.map((child) => {
              const childIds = new Set(getSubtreeNodeIds(child.id));
              const childDirect = staff.filter((s) => s.nodeId === child.id).length;
              const childTotal = staff.filter((s) => childIds.has(s.nodeId)).length;
              const childCat = CATEGORY_META[child.category];

              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => onSelectNode(child.id)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-left transition-all hover:border-sky-400 dark:hover:border-sky-600 hover:shadow-md cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-sm font-medium text-slate-400">
                        {child.code}
                      </span>
                      <div className="mt-0.5 font-semibold text-lg text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors truncate">
                        {child.title}
                      </div>
                      {child.subtitle && (
                        <div className="mt-0.5 text-base text-slate-500 dark:text-slate-400 line-clamp-1">
                          {child.subtitle}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-all" />
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[15px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${childCat.badgeBg} ${childCat.accentText}`}
                    >
                      <Users className="h-3 w-3" />
                      {childTotal} staff
                    </span>
                    <span className="text-slate-400">
                      {child.children.length > 0
                        ? `${child.children.length} sub-unit${child.children.length > 1 ? 's' : ''} (${childDirect} direct)`
                        : 'Leaf level'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Staff Roster Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Staff Roster ({filteredStaff.length})
                </h2>
                <p className="text-base text-slate-500 dark:text-slate-400">
                  {includeSubtree && node.children.length > 0
                    ? `Showing all staff under ${node.title} & its sub-levels`
                    : `Showing staff directly assigned to ${node.title}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {node.children.length > 0 && (
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 p-0.5 text-base">
                  <button
                    type="button"
                    onClick={() => setIncludeSubtree(false)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      !includeSubtree
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                    }`}
                  >
                    Direct ({directStaff.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncludeSubtree(true)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      includeSubtree
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                    }`}
                  >
                    All Sub-Levels ({subtreeStaff.length})
                  </button>
                </div>
              )}

              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setRosterLayout('cards')}
                  title="Card Grid View"
                  className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                    rosterLayout === 'cards'
                      ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRosterLayout('table')}
                  title="Compact Table View"
                  className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                    rosterLayout === 'table'
                      ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Search & Status Filter */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, EPF no, designation, route/shift, or phone..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 py-2 pl-9 pr-3 text-base text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'Active', 'Field Duty', 'On Leave', 'Acting'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1.5 text-[15px] font-medium transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {st === 'ALL' ? 'All Status' : st}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {/* Roster Body */}
        <div className="p-4 sm:p-5">
          {filteredStaff.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-10 px-4 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <h3 className="mt-2 text-lg font-semibold text-slate-700 dark:text-slate-300">
                No staff records match this filter
              </h3>
              <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
                {directStaff.length === 0 && node.children.length > 0 && !includeSubtree
                  ? 'This is a supervisory/unit node. Toggle "All Sub-Levels" above to inspect subordinate staff, or add a direct officer here.'
                  : 'Add a new staff member to this hierarchy level or adjust your search.'}
              </p>
              <div className="mt-4 flex justify-center gap-2">
                {node.children.length > 0 && !includeSubtree && (
                  <button
                    type="button"
                    onClick={() => setIncludeSubtree(true)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Show All Sub-Levels ({subtreeStaff.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAddStaff(node.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-base font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Staff
                </button>
              </div>
            </div>
          ) : rosterLayout === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredStaff.map((member) => {
                const statusStyle = getStatusBadgeClasses(member.status);
                const empBadge = getEmploymentBadgeClasses(member.employmentType);
                const memberNode = NODE_MAP[member.nodeId]?.node;

                return (
                  <div
                    key={member.id}
                    onClick={() => onEditStaff(member)}
                    className="group relative flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 transition-all hover:border-sky-400 dark:hover:border-sky-600 hover:bg-white dark:hover:bg-slate-800/80 hover:shadow-md cursor-pointer"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-teal-600 text-base font-bold text-white shadow-xs">
                            {getInitials(member.fullName)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-lg font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400">
                              {member.fullName}
                            </h3>
                            <p className="truncate text-base font-medium text-slate-600 dark:text-slate-300">
                              {member.designation}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-sm font-semibold ${statusStyle.bg} ${statusStyle.text}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                          {member.status}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-base text-slate-600 dark:text-slate-300">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[15px] font-medium text-slate-500 dark:text-slate-400">
                            {member.empNo}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-sm font-medium ${empBadge}`}
                          >
                            {member.employmentType}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[15px] text-slate-500 dark:text-slate-400">
                          <Briefcase className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{member.grade}</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[15px] text-slate-500 dark:text-slate-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{member.station}</span>
                        </div>

                        {member.shiftOrRoute && (
                          <div className="flex items-center gap-1.5 text-[15px] font-medium text-sky-700 dark:text-sky-300">
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{member.shiftOrRoute}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/80 dark:border-slate-700/70 pt-2.5 text-[15px]">
                      <a
                        href={`tel:${member.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-mono text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400"
                      >
                        <Phone className="h-3 w-3" />
                        {member.phone}
                      </a>

                      <div className="flex items-center gap-2">
                        {includeSubtree && memberNode && (
                          <span className="max-w-[115px] truncate rounded bg-slate-200/70 dark:bg-slate-700 px-1.5 py-0.5 text-sm text-slate-600 dark:text-slate-300">
                            {memberNode.title}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-0.5 font-medium text-sky-600 dark:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-base">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-[15px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Staff Member</th>
                    <th className="px-3.5 py-2.5 font-semibold">EPF No</th>
                    <th className="px-3.5 py-2.5 font-semibold">Designation & Grade</th>
                    {includeSubtree && (
                      <th className="px-3.5 py-2.5 font-semibold">Level</th>
                    )}
                    <th className="px-3.5 py-2.5 font-semibold">Station / Shift / Route</th>
                    <th className="px-3.5 py-2.5 font-semibold">Contact</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredStaff.map((member) => {
                    const statusStyle = getStatusBadgeClasses(member.status);
                    const memberNode = NODE_MAP[member.nodeId]?.node;
                    return (
                      <tr
                        key={member.id}
                        onClick={() => onEditStaff(member)}
                        className="hover:bg-sky-50/50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                      >
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-teal-600 text-sm font-bold text-white">
                              {getInitials(member.fullName)}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {member.fullName}
                              </div>
                              <div className="text-sm text-slate-500">
                                {member.employmentType}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[15px] text-slate-600 dark:text-slate-300">
                          {member.empNo}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {member.designation}
                          </div>
                          <div className="text-[15px] text-slate-500">{member.grade}</div>
                        </td>
                        {includeSubtree && (
                          <td className="px-3.5 py-2.5">
                            <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[15px] font-medium text-slate-700 dark:text-slate-300">
                              {memberNode?.title ?? member.nodeId}
                            </span>
                          </td>
                        )}
                        <td className="px-3.5 py-2.5">
                          <div className="text-slate-700 dark:text-slate-300">
                            {member.station}
                          </div>
                          {member.shiftOrRoute && (
                            <div className="text-[15px] font-medium text-sky-600 dark:text-sky-400">
                              {member.shiftOrRoute}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[15px] text-slate-600 dark:text-slate-300">
                          {member.phone}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm font-semibold ${statusStyle.bg} ${statusStyle.text}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                            {member.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
