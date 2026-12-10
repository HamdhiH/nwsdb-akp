import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Droplets,
  Search,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  NODE_MAP,
  ORG_HIERARCHY,
  getSubtreeNodeIds,
} from '../data/hierarchy';
import { OrgNode, StaffMember } from '../types/org';

interface TreeSidebarProps {
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  expandedIds: Set<string>;
  onToggleExpand: (nodeId: string) => void;
  onExpandAll: () => void;
  onCollapseToRoot: () => void;
  staff: StaffMember[];
}

type BranchFilter = 'all' | 'hq' | 'akkaraipattu' | 'kalmunai';

function NodeIcon({ node }: { node: OrgNode }) {
  const cat = CATEGORY_META[node.category];
  if (node.kind === 'executive') {
    return <ShieldCheck className={`h-4 w-4 shrink-0 ${cat.accentText}`} />;
  }
  if (node.kind === 'wss') {
    return <Droplets className={`h-4 w-4 shrink-0 ${cat.accentText}`} />;
  }
  if (node.kind === 'facility') {
    return <Wrench className={`h-4 w-4 shrink-0 ${cat.accentText}`} />;
  }
  if (node.kind === 'field_group') {
    return <Users className={`h-3.5 w-3.5 shrink-0 ${cat.accentText}`} />;
  }
  if (node.kind === 'division_head') {
    return <Building2 className={`h-4 w-4 shrink-0 ${cat.accentText}`} />;
  }
  return <span className={`h-2 w-2 rounded-full shrink-0 ${cat.dotColor}`} />;
}

export const TreeSidebar: React.FC<TreeSidebarProps> = ({
  selectedNodeId,
  onSelectNode,
  expandedIds,
  onToggleExpand,
  onExpandAll,
  onCollapseToRoot,
  staff,
}) => {
  const [treeQuery, setTreeQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<BranchFilter>('all');

  // Precompute direct and subtree counts for every node
  const counts = useMemo(() => {
    const direct: Record<string, number> = {};
    for (const s of staff) {
      direct[s.nodeId] = (direct[s.nodeId] ?? 0) + 1;
    }
    const subtree: Record<string, number> = {};
    for (const id of Object.keys(NODE_MAP)) {
      const ids = getSubtreeNodeIds(id);
      subtree[id] = ids.reduce((acc, nid) => acc + (direct[nid] ?? 0), 0);
    }
    return { direct, subtree };
  }, [staff]);

  // Compute matching nodes when treeQuery is active
  const matchedNodeIds = useMemo(() => {
    const q = treeQuery.trim().toLowerCase();
    if (!q) return null;

    const visible = new Set<string>();
    // Match node title/code/subtitle OR staff member assigned to that node
    const staffMatchedNodes = new Set<string>();
    for (const s of staff) {
      if (
        s.fullName.toLowerCase().includes(q) ||
        s.empNo.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q)
      ) {
        staffMatchedNodes.add(s.nodeId);
      }
    }

    for (const [id, flat] of Object.entries(NODE_MAP)) {
      const n = flat.node;
      const nodeMatch =
        n.title.toLowerCase().includes(q) ||
        n.code.toLowerCase().includes(q) ||
        (n.subtitle?.toLowerCase().includes(q) ?? false) ||
        (n.location?.toLowerCase().includes(q) ?? false) ||
        staffMatchedNodes.has(id);

      if (nodeMatch) {
        for (const ancestorId of flat.pathIds) {
          visible.add(ancestorId);
        }
      }
    }
    return visible;
  }, [treeQuery, staff]);

  const filterRootChildren = (children: OrgNode[]): OrgNode[] => {
    if (branchFilter === 'all') return children;
    if (branchFilter === 'akkaraipattu') {
      return children.filter((c) => c.category === 'area_akkaraipattu');
    }
    if (branchFilter === 'kalmunai') {
      return children.filter((c) => c.category === 'area_kalmunai');
    }
    return children.filter(
      (c) =>
        c.category !== 'area_akkaraipattu' && c.category !== 'area_kalmunai'
    );
  };

  const renderNode = (node: OrgNode, depth: number, isRootChildList = false) => {
    if (matchedNodeIds && !matchedNodeIds.has(node.id)) {
      return null;
    }

    const rawChildren = isRootChildList
      ? filterRootChildren(node.children)
      : node.children;

    const visibleChildren = matchedNodeIds
      ? rawChildren.filter((c) => matchedNodeIds.has(c.id))
      : rawChildren;

    const hasChildren = visibleChildren.length > 0;
    const isExpanded = matchedNodeIds ? true : expandedIds.has(node.id);
    const isSelected = selectedNodeId === node.id;
    const directCount = counts.direct[node.id] ?? 0;
    const subtreeCount = counts.subtree[node.id] ?? 0;
    const cat = CATEGORY_META[node.category];

    return (
      <div key={node.id} className="select-none">
        <div
          className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left transition-all cursor-pointer ${
            isSelected
              ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/20'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
          }`}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          onClick={() => onSelectNode(node.id)}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand(node.id);
              }}
              aria-label={isExpanded ? `Collapse ${node.title}` : `Expand ${node.title}`}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors ${
                isSelected
                  ? 'hover:bg-white/20 text-white'
                  : 'hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 dark:text-slate-500'
              }`}
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}

          <span className="flex h-5 w-5 shrink-0 items-center justify-center">
            {isSelected ? (
              <span className="h-2 w-2 rounded-full bg-white" />
            ) : (
              <NodeIcon node={node} />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div
              className={`truncate text-base leading-tight ${
                depth <= 1 ? 'font-semibold tracking-tight' : 'font-medium'
              }`}
              title={node.title}
            >
              {node.title}
            </div>
          </div>

          {/* Live Staff Count Badge */}
          <div className="flex shrink-0 items-center gap-1">
            {directCount > 0 && (
              <span
                title={`${directCount} direct staff at this level`}
                className={`rounded-full px-1.5 py-0.5 font-mono text-sm font-semibold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : `${cat.badgeBg} ${cat.accentText}`
                }`}
              >
                {directCount}
              </span>
            )}
            {node.children.length > 0 && subtreeCount > directCount && (
              <span
                title={`${subtreeCount} total staff including sub-levels`}
                className={`rounded-full px-1.5 py-0.5 font-mono text-sm ${
                  isSelected
                    ? 'bg-sky-800/60 text-sky-100'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                Σ{subtreeCount}
              </span>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="relative ml-3 border-l border-slate-200/80 dark:border-slate-800 pl-0.5">
            {visibleChildren.map((child) => renderNode(child, depth + 1, false))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Tree Search + Actions */}
      <div className="border-b border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={treeQuery}
            onChange={(e) => setTreeQuery(e.target.value)}
            placeholder="Filter level, WSS, or staff name..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 py-1.5 pl-8 pr-7 text-base text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
          />
          {treeQuery && (
            <button
              type="button"
              onClick={() => setTreeQuery('')}
              className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Zone Quick Filter Pills */}
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['all', 'All (9)'],
              ['hq', 'Regional HQ'],
              ['akkaraipattu', 'Akkaraipattu'],
              ['kalmunai', 'Kalmunai'],
            ] as [BranchFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBranchFilter(key)}
              className={`rounded-md px-2 py-1 text-[15px] font-medium transition-colors ${
                branchFilter === key
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-[15px] text-slate-500 dark:text-slate-400">
          <span>Hierarchy Levels ({Object.keys(NODE_MAP).length})</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onExpandAll}
              title="Expand all levels"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <ChevronsUpDown className="h-3 w-3" />
              Expand
            </button>
            <button
              type="button"
              onClick={onCollapseToRoot}
              title="Collapse to 9 main divisions"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <ChevronsDownUp className="h-3 w-3" />
              Collapse
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Tree */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {renderNode(ORG_HIERARCHY, 0, true)}
      </div>

      {/* Legend Footer */}
      <div className="border-t border-slate-200 dark:border-slate-800 px-3 py-2 text-sm text-slate-500 dark:text-slate-400 flex items-center justify-between">
        <span>Badge = Direct staff</span>
        <span>Σ = Total incl. sub-levels</span>
      </div>
    </aside>
  );
};
