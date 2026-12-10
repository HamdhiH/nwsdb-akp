import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { Session } from '@supabase/supabase-js';
import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  LayoutDashboard,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Upload,
  Users,
} from 'lucide-react';
import nwsdbLogo from './assets/nwsdb-logo.png';
import { DashboardView } from './components/DashboardView';
import { DirectoryView } from './components/DirectoryView';
import { LevelModal, LevelSavePayload } from './components/LevelModal';
import { LoginScreen } from './components/LoginScreen';
import { StaffModal } from './components/StaffModal';
import { WaterDropLoader } from './components/WaterDropLoader';
import {
  buildHierarchyIndex,
  buildTreeFromFlatRows,
  exportDefaultOrgNodeRows,
  FlatOrgNode,
} from './data/hierarchy';
import {
  deleteOrgNode,
  deleteStaff,
  fetchOrgNodes,
  fetchStaff,
  insertOrgNode,
  insertStaff,
  isAuthorizedRmEmail,
  isSupabaseConfigured,
  moveOrgNode,
  seedDefaultOrgNodesIfEmpty,
  supabase,
  updateOrgNode,
  updateStaff,
  upsertStaffBatch,
} from './lib/supabase';
import { OrgNodeRecord, StaffMember, ViewMode } from './types/org';
import { exportStaffToJson } from './utils/staffHelpers';

const THEME_KEY = 'nwsdb_akkaraipattu_theme';

const VALID_STATUSES = new Set<StaffMember['status']>([
  'Active',
  'Field Duty',
  'On Leave',
  'Acting',
]);

const VALID_EMPLOYMENT_TYPES = new Set<StaffMember['employmentType']>([
  'Permanent',
  'Contract',
  'Casual',
  'Trainee',
]);

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isOptionalString(val: unknown): boolean {
  return val === undefined || val === null || typeof val === 'string';
}

function cleanOptionalString(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isValidStaffMember(
  item: unknown,
  nodeMap: Record<string, FlatOrgNode>
): item is StaffMember {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    return false;
  }
  const r = item as Record<string, unknown>;
  return (
    isOptionalString(r.id) &&
    typeof r.nodeId === 'string' &&
    Boolean(nodeMap[r.nodeId]) &&
    isNonEmptyString(r.fullName) &&
    isNonEmptyString(r.empNo) &&
    isOptionalString(r.phone) &&
    isOptionalString(r.station) &&
    isNonEmptyString(r.joinedDate) &&
    typeof r.status === 'string' &&
    VALID_STATUSES.has(r.status as StaffMember['status']) &&
    typeof r.employmentType === 'string' &&
    VALID_EMPLOYMENT_TYPES.has(r.employmentType as StaffMember['employmentType'])
  );
}

function normalizeStaffMember(
  item: StaffMember,
  nodeMap: Record<string, FlatOrgNode>
): StaffMember {
  const raw = item as unknown as Record<string, unknown>;
  return {
    id: typeof raw.id === 'string' ? raw.id.trim() : '',
    nodeId: item.nodeId,
    empNo: item.empNo.trim(),
    fullName: item.fullName.trim(),
    designation:
      typeof raw.designation === 'string' && raw.designation.trim().length > 0
        ? raw.designation.trim()
        : (nodeMap[item.nodeId]?.node.title.replace(/^\d+\.\s*/, '') ?? ''),
    grade: typeof raw.grade === 'string' ? raw.grade.trim() : '',
    phone: typeof raw.phone === 'string' ? raw.phone.trim() : '',
    whatsappNumber: cleanOptionalString(raw.whatsappNumber),
    emergencyContact: cleanOptionalString(raw.emergencyContact),
    email: cleanOptionalString(raw.email),
    nic: cleanOptionalString(raw.nic),
    homeAddress: cleanOptionalString(raw.homeAddress),
    station: typeof raw.station === 'string' ? raw.station.trim() : '',
    employmentType: item.employmentType,
    status: item.status,
    joinedDate: item.joinedDate.trim(),
    pensionDate: cleanOptionalString(raw.pensionDate),
    shiftOrRoute: cleanOptionalString(raw.shiftOrRoute),
    notes: cleanOptionalString(raw.notes),
  };
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [orgRows, setOrgRows] = useState<OrgNodeRecord[]>(() =>
    exportDefaultOrgNodeRows()
  );
  const hierarchyIndex = useMemo(
    () => buildHierarchyIndex(buildTreeFromFlatRows(orgRows)),
    [orgRows]
  );
  const [staffLoading, setStaffLoading] = useState<boolean>(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [viewMode, setViewMode] = useState<ViewMode>('dashboard');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('rm-om');
  const [jumpRequest, setJumpRequest] = useState<{
    nodeId: string;
    nonce: number;
  } | null>(null);
  const jumpNonceRef = useRef(0);

  // Staff modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalNodeId, setModalNodeId] = useState('rm-om');
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);

  // Hierarchy level modal state
  const [levelModalOpen, setLevelModalOpen] = useState(false);
  const [levelModalMode, setLevelModalMode] = useState<'add' | 'edit'>('add');
  const [levelModalParentId, setLevelModalParentId] = useState('rm-om');
  const [editingLevelNode, setEditingLevelNode] = useState<FlatOrgNode | null>(
    null
  );

  // Toast feedback
  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const handleToggleDarkMode = (e: React.MouseEvent<HTMLButtonElement>) => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const startViewTransition = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      }
    ).startViewTransition?.bind(document);

    if (!startViewTransition || prefersReducedMotion) {
      setDarkMode((d) => !d);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = startViewTransition(() => {
      flushSync(() => {
        setDarkMode((d) => !d);
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 400,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // Ignore aborted view transitions on rapid clicks
      });
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'error' = 'success') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3200);
    },
    []
  );

  // Manage Supabase RM session
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    const client = supabase;

    client.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(error.message);
          setSession(null);
        } else if (
          data.session?.user &&
          !isAuthorizedRmEmail(data.session.user.email)
        ) {
          await client.auth.signOut();
          if (!active) return;
          setSession(null);
          setAuthError('Access denied: only the Regional Manager account may sign in.');
        } else {
          setSession(data.session ?? null);
          setAuthError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(
          err instanceof Error ? err.message : 'Failed to verify login session.'
        );
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      if (nextSession?.user && !isAuthorizedRmEmail(nextSession.user.email)) {
        void client.auth.signOut();
        setSession(null);
        setStaff([]);
        setOrgRows(exportDefaultOrgNodeRows());
        setAuthError('Access denied: only the Regional Manager account may sign in.');
        return;
      }
      setSession(nextSession);
      if (nextSession) {
        setAuthError(null);
      } else {
        setStaff([]);
        setOrgRows(exportDefaultOrgNodeRows());
        setModalOpen(false);
        setLevelModalOpen(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadStaffFromDb = useCallback(async () => {
    if (!session) return;
    setStaffLoading(true);
    setDbError(null);
    try {
      const [records, nodes] = await Promise.all([
        fetchStaff(),
        seedDefaultOrgNodesIfEmpty(exportDefaultOrgNodeRows()),
      ]);
      setStaff(records);
      if (nodes.length > 0) {
        setOrgRows(nodes);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to load staff and hierarchy records.';
      setDbError(msg);
      showToast(msg, 'error');
    } finally {
      setStaffLoading(false);
    }
  }, [session, showToast]);

  useEffect(() => {
    if (!session) {
      setStaff([]);
      setOrgRows(exportDefaultOrgNodeRows());
      setDbError(null);
      setStaffLoading(false);
      return;
    }
    void loadStaffFromDb();
  }, [session, loadStaffFromDb]);

  const handleSelectNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
  };

  const handleOpenAddStaff = (nodeId: string) => {
    setEditingMember(null);
    setModalNodeId(nodeId);
    setModalOpen(true);
  };

  const handleOpenEditStaff = (member: StaffMember) => {
    setEditingMember(member);
    setModalNodeId(member.nodeId);
    setModalOpen(true);
  };

  const handleSaveStaff = async (
    payload: Omit<StaffMember, 'id'>,
    existingId?: string
  ): Promise<void> => {
    if (existingId) {
      const updated = await updateStaff(existingId, payload);
      setStaff((prev) => prev.map((m) => (m.id === existingId ? updated : m)));
      showToast(`Updated ${updated.fullName}`);
    } else {
      const created = await insertStaff(payload);
      setStaff((prev) => [created, ...prev]);
      handleSelectNode(created.nodeId);
      showToast(
        `Added ${created.fullName} to ${hierarchyIndex.nodeMap[created.nodeId]?.node.title ?? ''}`
      );
    }
  };

  const handleOpenAddLevel = (parentId: string) => {
    setLevelModalMode('add');
    setLevelModalParentId(parentId);
    setEditingLevelNode(null);
    setLevelModalOpen(true);
  };

  const handleOpenEditLevel = (nodeId: string) => {
    const target = hierarchyIndex.nodeMap[nodeId];
    if (!target) return;
    setLevelModalMode('edit');
    setLevelModalParentId(target.parentId ?? 'rm-om');
    setEditingLevelNode(target);
    setLevelModalOpen(true);
  };

  const handleSaveLevel = async (
    payload: LevelSavePayload,
    isNew: boolean
  ): Promise<void> => {
    if (isNew) {
      const targetParentId = payload.parentId ?? 'rm-om';
      const appendSortOrder =
        orgRows
          .filter((r) => r.parentId === targetParentId)
          .reduce((max, r) => Math.max(max, r.sortOrder), -1) + 1;

      const created = await insertOrgNode({
        id: payload.id!,
        parentId: targetParentId,
        sortOrder: appendSortOrder,
        code: payload.code,
        title: payload.title,
        subtitle: payload.subtitle,
        category: payload.category,
        kind: payload.kind,
        approvedCadre: payload.approvedCadre,
        location: payload.location,
        responsibilities: payload.responsibilities,
      });

      const freshNodes = await fetchOrgNodes();
      setOrgRows(freshNodes);
      handleSelectNode(created.id);
      showToast(`Added sub-level "${created.title}"`);
      return;
    }

    const nodeId = payload.id!;
    const currentFlat = hierarchyIndex.nodeMap[nodeId];
    await updateOrgNode(nodeId, {
      code: payload.code,
      title: payload.title,
      subtitle: payload.subtitle,
      category: payload.category,
      kind: payload.kind,
      approvedCadre: payload.approvedCadre,
      location: payload.location,
      responsibilities: payload.responsibilities,
    });

    if (nodeId !== 'rm-om' && payload.parentId) {
      const prevParentId = currentFlat?.parentId ?? 'rm-om';
      if (payload.parentId !== prevParentId) {
        await moveOrgNode(nodeId, payload.parentId, null);
      }
    }

    const freshNodes = await fetchOrgNodes();
    setOrgRows(freshNodes);
    showToast(`Updated level "${payload.title}"`);
  };

  const handleDeleteLevel = async (
    nodeId: string,
    targetNodeId?: string | null
  ): Promise<void> => {
    const deletedFlat = hierarchyIndex.nodeMap[nodeId];
    await deleteOrgNode(nodeId, targetNodeId);
    const [freshNodes, freshStaff] = await Promise.all([
      fetchOrgNodes(),
      fetchStaff(),
    ]);
    setOrgRows(freshNodes);
    setStaff(freshStaff);
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(targetNodeId || deletedFlat?.parentId || 'rm-om');
    }
    showToast(`Removed level "${deletedFlat?.node.title ?? nodeId}"`);
  };

  const handleDeleteStaff = async (id: string): Promise<void> => {
    const target = staff.find((s) => s.id === id);
    await deleteStaff(id);
    setStaff((prev) => prev.filter((s) => s.id !== id));
    if (target) showToast(`Removed ${target.fullName}`);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      showToast('Failed to read JSON file', 'error');
    };
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed?.staff;
        if (!Array.isArray(list)) {
          showToast('Invalid JSON format: expected staff array', 'error');
          return;
        }
        if (!list.every((item) => isValidStaffMember(item, hierarchyIndex.nodeMap))) {
          showToast(
            'Invalid staff records: missing required fields or unknown nodeId',
            'error'
          );
          return;
        }
        const normalized = list.map((item) =>
          normalizeStaffMember(item, hierarchyIndex.nodeMap)
        );
        if (
          !window.confirm(
            `Import ${normalized.length} staff records into the database? Existing records matching EPF / Employee No will be updated.`
          )
        ) {
          return;
        }
        await upsertStaffBatch(normalized);
        const refreshed = await fetchStaff();
        setStaff(refreshed);
        showToast(`Imported ${normalized.length} staff records`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to import JSON file',
          'error'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setStaff([]);
    setOrgRows(exportDefaultOrgNodeRows());
    setModalOpen(false);
    setLevelModalOpen(false);
    setSession(null);
  };

  if (authLoading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
        <WaterDropLoader
          variant="full"
          label="Verifying Regional Manager session..."
        />
      </div>
    );
  }

  if (!isSupabaseConfigured || !session) {
    return (
      <LoginScreen
        darkMode={darkMode}
        onToggleDarkMode={handleToggleDarkMode}
        authError={authError}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Application Header */}
      <header className="z-40 flex min-h-20 sm:min-h-[92px] py-1.5 shrink-0 flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-5">
        <div className="flex items-center min-w-0 shrink-0">
          <img
            src={nwsdbLogo}
            alt="National Water Supply & Drainage Board - Akkaraipattu"
            className="h-14 sm:h-[68px] lg:h-[76px] w-auto max-w-[300px] sm:max-w-[390px] xl:max-w-[460px] object-contain select-none"
          />
        </div>

        {/* Center View Mode Switcher */}
        <nav
          aria-label="View Modes"
          className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 p-1"
        >
          <button
            type="button"
            onClick={() => setViewMode('dashboard')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-base font-semibold transition-all cursor-pointer ${
              viewMode === 'dashboard'
                ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('directory')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-base font-semibold transition-all cursor-pointer ${
              viewMode === 'directory'
                ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Directory</span>
          </button>
        </nav>

        {/* Right Actions: Backup / Import / Theme / RM Sign Out */}
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          {session.user?.email && (
            <span
              title={`Signed in as ${session.user.email}`}
              className="hidden lg:inline-flex max-w-[170px] xl:max-w-[220px] truncate items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-[15px] font-medium text-slate-600 dark:text-slate-300"
            >
              {session.user.email}
            </span>
          )}

          <button
            type="button"
            onClick={() => exportStaffToJson(staff)}
            title="Backup / Export JSON"
            aria-label="Backup / Export JSON"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 md:px-2.5 md:py-1.5 text-base font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import Staff JSON"
            aria-label="Import Staff JSON"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 md:px-2.5 md:py-1.5 text-base font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={handleToggleDarkMode}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {darkMode ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 md:px-2.5 md:py-1.5 text-base font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 dark:hover:border-rose-800 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="relative flex-1 overflow-hidden">
        {dbError && (
          <div
            role="alert"
            className="absolute top-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-base font-medium text-rose-700 dark:text-rose-300 shadow-md"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{dbError}</span>
            <button
              type="button"
              onClick={() => void loadStaffFromDb()}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950 px-2 py-1 font-semibold hover:bg-rose-100 dark:hover:bg-rose-900 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          </div>
        )}

        {staffLoading ? (
          <div className="flex h-full w-full items-center justify-center">
            <WaterDropLoader
              variant="full"
              label="Loading regional staff database..."
            />
          </div>
        ) : (
          <>
            {viewMode === 'dashboard' && (
              <DashboardView
                hierarchyRoot={hierarchyIndex.root}
                flatNodes={hierarchyIndex.flatNodes}
                nodeMap={hierarchyIndex.nodeMap}
                selectedNodeId={selectedNodeId}
                onSelectNode={handleSelectNode}
                onAddStaff={handleOpenAddStaff}
                onEditStaff={handleOpenEditStaff}
                onAddLevel={handleOpenAddLevel}
                onEditLevel={handleOpenEditLevel}
                staff={staff}
                jumpRequest={jumpRequest}
              />
            )}

            {viewMode === 'directory' && (
              <DirectoryView
                staff={staff}
                nodeMap={hierarchyIndex.nodeMap}
                onEditStaff={handleOpenEditStaff}
                onAddStaff={handleOpenAddStaff}
                onJumpToNode={(nid) => {
                  handleSelectNode(nid);
                  setJumpRequest({ nodeId: nid, nonce: ++jumpNonceRef.current });
                  setViewMode('dashboard');
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Staff Add / Edit Modal */}
      <StaffModal
        isOpen={modalOpen}
        initialNodeId={modalNodeId}
        editingMember={editingMember}
        existingStaff={staff}
        flatNodes={hierarchyIndex.flatNodes}
        nodeMap={hierarchyIndex.nodeMap}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveStaff}
        onDelete={handleDeleteStaff}
      />

      {/* Hierarchy Level Add / Edit / Move / Remove Modal */}
      <LevelModal
        isOpen={levelModalOpen}
        mode={levelModalMode}
        initialParentId={levelModalParentId}
        editingNode={editingLevelNode}
        flatNodes={hierarchyIndex.flatNodes}
        nodeMap={hierarchyIndex.nodeMap}
        staff={staff}
        onClose={() => setLevelModalOpen(false)}
        onSave={handleSaveLevel}
        onDelete={handleDeleteLevel}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border bg-white dark:bg-slate-900 px-4 py-2.5 text-base font-semibold text-slate-800 dark:text-slate-100 shadow-lg ${
            toast.tone === 'error'
              ? 'border-rose-200 dark:border-rose-800'
              : 'border-emerald-200 dark:border-emerald-800'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-500" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
