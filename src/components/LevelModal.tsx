import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FolderTree,
  Layers,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  FlatOrgNode,
  getSubtreeNodeIds,
} from '../data/hierarchy';
import { NodeKind, OrgCategory, StaffMember } from '../types/org';
import { WaterDropLoader } from './WaterDropLoader';

export interface LevelSavePayload {
  id?: string;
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

interface LevelModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit';
  initialParentId: string;
  editingNode: FlatOrgNode | null;
  flatNodes: FlatOrgNode[];
  nodeMap: Record<string, FlatOrgNode>;
  staff: StaffMember[];
  onClose: () => void;
  onSave: (payload: LevelSavePayload, isNew: boolean) => Promise<void>;
  onDelete?: (nodeId: string, targetNodeId?: string | null) => Promise<void>;
}

const BRANCH_CATEGORIES: OrgCategory[] = [
  'commercial',
  'laboratory',
  'it',
  'engineering',
  'social',
  'mechanical',
  'finance',
  'area_akkaraipattu',
  'area_kalmunai',
];

function slugifyId(text: string): string {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 6);
  return `lvl-${clean || 'unit'}-${rand}`;
}

function resolveDefaultCategory(
  parentNode: FlatOrgNode | undefined
): OrgCategory {
  if (!parentNode) return 'engineering';
  if (parentNode.node.id !== 'rm-om') {
    return parentNode.node.category;
  }
  const used = new Set(parentNode.node.children.map((c) => c.category));
  const nextAvailable = BRANCH_CATEGORIES.find((cat) => !used.has(cat));
  return (
    nextAvailable ??
    BRANCH_CATEGORIES[parentNode.node.children.length % BRANCH_CATEGORIES.length]
  );
}

function resolveDefaultKind(parentNode: FlatOrgNode | undefined): NodeKind {
  if (!parentNode || parentNode.node.id === 'rm-om') return 'division_head';
  if (parentNode.node.kind === 'division_head') return 'supervisory';
  return 'technical';
}

export const LevelModal: React.FC<LevelModalProps> = ({
  isOpen,
  mode,
  initialParentId,
  editingNode,
  flatNodes,
  nodeMap,
  staff,
  onClose,
  onSave,
  onDelete,
}) => {
  const [parentId, setParentId] = useState<string>('rm-om');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [approvedCadre, setApprovedCadre] = useState<number>(1);
  const [location, setLocation] = useState('');
  const [responsibilitiesText, setResponsibilitiesText] = useState('');

  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reassignTargetId, setReassignTargetId] = useState<string>('rm-om');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const backdropMouseDownRef = useRef(false);

  const isEdit = mode === 'edit' && Boolean(editingNode);
  const isRoot = isEdit && editingNode?.node.id === 'rm-om';

  // IDs disallowed as parent or delete-reassignment target (self + all descendants)
  const blockedSubtreeIds = useMemo(() => {
    if (!isEdit || !editingNode) return new Set<string>();
    return new Set(getSubtreeNodeIds(editingNode.node.id, nodeMap));
  }, [isEdit, editingNode, nodeMap]);

  const validParentChoices = useMemo(
    () => flatNodes.filter((n) => !blockedSubtreeIds.has(n.node.id)),
    [flatNodes, blockedSubtreeIds]
  );

  // Direct children & direct staff affected if this node is removed
  const deleteImpact = useMemo(() => {
    if (!isEdit || !editingNode) {
      return { directStaff: 0, directChildren: 0 };
    }
    const directStaff = staff.filter((s) => s.nodeId === editingNode.node.id).length;
    const directChildren = editingNode.node.children.length;
    return { directStaff, directChildren };
  }, [isEdit, editingNode, staff]);

  const requiresReassignment =
    deleteImpact.directStaff > 0 || deleteImpact.directChildren > 0;

  useEffect(() => {
    if (!isOpen) return;

    setError('');
    setConfirmDelete(false);
    setIsSaving(false);
    setIsDeleting(false);

    if (mode === 'edit' && editingNode) {
      const resolvedParent = editingNode.parentId ?? 'rm-om';
      setParentId(resolvedParent);
      setCode(editingNode.node.code);
      setTitle(editingNode.node.title);
      setSubtitle(editingNode.node.subtitle ?? '');
      setApprovedCadre(editingNode.node.approvedCadre);
      setLocation(editingNode.node.location ?? '');
      setResponsibilitiesText((editingNode.node.responsibilities ?? []).join('\n'));
      setReassignTargetId(
        editingNode.parentId && nodeMap[editingNode.parentId]
          ? editingNode.parentId
          : 'rm-om'
      );
    } else {
      const selectedParent = nodeMap[initialParentId] ?? nodeMap['rm-om'];
      const fallbackParentId = selectedParent?.node.id ?? 'rm-om';
      setParentId(fallbackParentId);
      setCode('');
      setTitle('');
      setSubtitle('');
      setApprovedCadre(1);
      setLocation(selectedParent?.node.location ?? 'Regional Office — Akkaraipattu');
      setResponsibilitiesText('');
      setReassignTargetId('rm-om');
    }
  }, [isOpen, mode, editingNode, initialParentId, nodeMap]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, isDeleting, onClose]);

  if (!isOpen) return null;

  const isBusy = isSaving || isDeleting;
  const activeParentFlat = nodeMap[parentId] ?? nodeMap['rm-om'];
  const activeParentCat = activeParentFlat
    ? CATEGORY_META[activeParentFlat.node.category]
    : CATEGORY_META.executive;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    const trimmedCode = code.trim();
    const trimmedTitle = title.trim();
    if (!trimmedCode) {
      setError('Level Code is required (e.g., DIV-10 or WSS-KLM-OIC).');
      return;
    }
    if (!trimmedTitle) {
      setError('Level Title is required.');
      return;
    }
    if (!isRoot && (!parentId || !nodeMap[parentId])) {
      setError('Please select a valid Parent Level.');
      return;
    }
    if (!isRoot && blockedSubtreeIds.has(parentId)) {
      setError('Cannot move a level under itself or one of its sub-levels.');
      return;
    }
    if (!Number.isFinite(approvedCadre) || approvedCadre < 0) {
      setError('Approved Cadre must be 0 or greater.');
      return;
    }

    const responsibilities = responsibilitiesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const targetParentFlat = nodeMap[parentId];
    let resolvedSortOrder = 0;
    let resolvedCategory: OrgCategory;
    let resolvedKind: NodeKind;

    if (isEdit && editingNode) {
      if (isRoot) {
        resolvedSortOrder = 0;
        resolvedCategory = editingNode.node.category;
        resolvedKind = editingNode.node.kind;
      } else {
        const sameParent = parentId === editingNode.parentId;
        if (sameParent && targetParentFlat) {
          const origIdx = targetParentFlat.node.children.findIndex(
            (c) => c.id === editingNode.node.id
          );
          resolvedSortOrder =
            origIdx >= 0 ? origIdx : targetParentFlat.node.children.length;
          resolvedCategory = editingNode.node.category;
        } else {
          // Appending to end when moved to a new parent
          resolvedSortOrder = targetParentFlat
            ? targetParentFlat.node.children.length
            : 0;
          resolvedCategory =
            parentId === 'rm-om' && editingNode.node.category !== 'executive'
              ? editingNode.node.category
              : resolveDefaultCategory(targetParentFlat);
        }
        resolvedKind = editingNode.node.kind;
      }
    } else {
      // Adding a new sub-level: always append to end of selected parent's children
      resolvedSortOrder = targetParentFlat
        ? targetParentFlat.node.children.length
        : 0;
      resolvedCategory = resolveDefaultCategory(targetParentFlat);
      resolvedKind = resolveDefaultKind(targetParentFlat);
    }

    const payload: LevelSavePayload = {
      id:
        isEdit && editingNode
          ? editingNode.node.id
          : slugifyId(trimmedCode || trimmedTitle),
      parentId: isRoot ? null : parentId,
      sortOrder: resolvedSortOrder,
      code: trimmedCode,
      title: trimmedTitle,
      subtitle: subtitle.trim() || undefined,
      category: resolvedCategory,
      kind: resolvedKind,
      approvedCadre: Math.floor(approvedCadre),
      location: location.trim() || undefined,
      responsibilities,
    };

    setError('');
    setIsSaving(true);
    try {
      await onSave(payload, !isEdit);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save hierarchy level.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isEdit || !editingNode || !onDelete || isRoot || isBusy) return;

    if (requiresReassignment) {
      if (!reassignTargetId || !nodeMap[reassignTargetId]) {
        setError('Select a target level to reassign affected staff and sub-levels.');
        return;
      }
      if (blockedSubtreeIds.has(reassignTargetId)) {
        setError('Reassignment target cannot be this level or any of its sub-levels.');
        return;
      }
    }

    setError('');
    setIsDeleting(true);
    try {
      await onDelete(
        editingNode.node.id,
        requiresReassignment ? reassignTargetId : null
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to remove hierarchy level.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-modal-title"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropMouseDownRef.current && e.target === e.currentTarget && !isBusy) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="level-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-white"
              >
                {isEdit ? 'Edit / Move Hierarchy Level' : 'Add New Sub-Level'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEdit
                  ? `Editing ${editingNode?.node.code} — ${editingNode?.node.title}`
                  : `Adding under ${activeParentFlat?.node.code ?? 'RM-AKP'} — ${activeParentFlat?.node.title ?? 'REGIONAL MANAGER (O&M)'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Parent Level Display / Move Selector */}
          <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <FolderTree className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>Parent Level</span>
            </div>

            {isRoot ? (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
                This is the top-level Regional Management root node. Its title, cadre, location, and details can be edited, while its root position is protected.
              </div>
            ) : !isEdit ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${activeParentCat.dotColor}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {activeParentFlat?.node.code}
                    </span>
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {activeParentFlat?.node.title}
                    </span>
                  </div>
                  {activeParentFlat && activeParentFlat.pathTitles.length > 1 && (
                    <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {activeParentFlat.pathTitles.join(' › ')}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <select
                  value={parentId}
                  disabled={isBusy}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {validParentChoices.map((n) => (
                    <option key={n.node.id} value={n.node.id}>
                      {'— '.repeat(n.depth)}
                      {n.node.code} · {n.node.title}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Change parent only if moving this level to another branch (appends to the end of the selected parent).
                </p>
              </div>
            )}
          </div>

          {/* Core Identity */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Level Code *
              </label>
              <input
                type="text"
                value={code}
                disabled={isBusy}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. DIV-10 or WSS-KLM-OIC"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Approved Cadre *
              </label>
              <input
                type="number"
                min={0}
                value={approvedCadre}
                disabled={isBusy}
                onChange={(e) =>
                  setApprovedCadre(Math.max(0, Number(e.target.value) || 0))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Level Title *
              </label>
              <input
                type="text"
                value={title}
                disabled={isBusy}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. QUALITY ASSURANCE UNIT or OIC"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subtitle / Role Description
              </label>
              <input
                type="text"
                value={subtitle}
                disabled={isBusy}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Regional Operations & Maintenance Planning"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Location / Duty Station
              </label>
              <input
                type="text"
                value={location}
                disabled={isBusy}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Regional Office — Akkaraipattu"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Key Responsibilities (one per line)
              </label>
              <textarea
                rows={3}
                value={responsibilitiesText}
                disabled={isBusy}
                onChange={(e) => setResponsibilitiesText(e.target.value)}
                placeholder="Enter unit responsibilities, one item per line..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Delete Level Danger Zone */}
          {isEdit && !isRoot && onDelete && (
            <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-900/60 dark:bg-rose-950/25">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    Remove Hierarchy Level
                  </h3>
                  <p className="mt-0.5 text-xs text-rose-600/90 dark:text-rose-300/80">
                    {requiresReassignment
                      ? `Currently holds ${deleteImpact.directStaff} staff member(s) and ${deleteImpact.directChildren} direct sub-level(s).`
                      : 'This level has no direct staff or sub-levels and can be removed cleanly.'}
                  </p>
                </div>

                {!confirmDelete && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Level
                  </button>
                )}
              </div>

              {confirmDelete && (
                <div className="mt-3 space-y-3 border-t border-rose-200 pt-3 dark:border-rose-900/60">
                  {requiresReassignment && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-rose-800 dark:text-rose-200">
                        Reassign Affected Staff & Sub-Levels To *
                      </label>
                      <select
                        value={reassignTargetId}
                        disabled={isBusy}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                        className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 disabled:opacity-60 dark:border-rose-800 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {validParentChoices.map((n) => (
                          <option key={n.node.id} value={n.node.id}>
                            {'— '.repeat(n.depth)}
                            {n.node.code} · {n.node.title}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-rose-700/90 dark:text-rose-300/80">
                        All {deleteImpact.directStaff} staff record(s) and{' '}
                        {deleteImpact.directChildren} child branch(es) will safely move
                        into the selected destination before removal.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleConfirmDelete}
                      className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                    >
                      {isDeleting ? (
                        <WaterDropLoader
                          variant="inline"
                          label="Removing hierarchy level"
                        />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>Confirm Permanent Removal</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex min-w-[140px] items-center justify-center gap-2 rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-70"
            >
              {isSaving ? (
                <WaterDropLoader
                  variant="inline"
                  label={isEdit ? 'Saving level changes' : 'Creating level'}
                />
              ) : (
                <span>{isEdit ? 'Save Level Changes' : 'Create Sub-Level'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
