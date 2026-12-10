import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Trash2, X } from 'lucide-react';
import { FlatOrgNode } from '../data/hierarchy';
import { EmploymentType, StaffMember, StaffStatus } from '../types/org';
import {
  formatIsoToDmy,
  maskDmyInput,
  parseDmyToIso,
} from '../utils/staffHelpers';
import { WaterDropLoader } from './WaterDropLoader';

interface StaffModalProps {
  isOpen: boolean;
  initialNodeId: string;
  editingMember: StaffMember | null;
  existingStaff?: StaffMember[];
  flatNodes: FlatOrgNode[];
  nodeMap: Record<string, FlatOrgNode>;
  onClose: () => void;
  onSave: (member: Omit<StaffMember, 'id'>, existingId?: string) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
}

interface DmyDateInputProps {
  value: string;
  onChange: (nextDmy: string) => void;
  ariaLabel: string;
  disabled?: boolean;
}

const DmyDateInput: React.FC<DmyDateInputProps> = ({
  value,
  onChange,
  ariaLabel,
  disabled = false,
}) => {
  const pickerRef = useRef<HTMLInputElement>(null);
  const isoValue = parseDmyToIso(value) ?? '';

  const openCalendar = () => {
    const el = pickerRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!el || disabled) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback for browsers blocking showPicker
      }
    }
    el.click();
  };

  return (
    <div className="relative flex items-center">
      <input
        type="text"
        inputMode="numeric"
        maxLength={10}
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(maskDmyInput(e.target.value))}
        placeholder="DD/MM/YYYY"
        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 pr-9 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
      />
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={isoValue}
        disabled={disabled}
        onChange={(e) => {
          const picked = e.target.value;
          onChange(picked ? formatIsoToDmy(picked) : '');
        }}
        className="pointer-events-none absolute right-2 h-6 w-6 opacity-0"
      />
      <button
        type="button"
        onClick={openCalendar}
        disabled={disabled}
        title={`Pick ${ariaLabel}`}
        aria-label={`Pick ${ariaLabel}`}
        className="absolute right-2.5 rounded p-0.5 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer disabled:opacity-50"
      >
        <Calendar className="h-4 w-4" />
      </button>
    </div>
  );
};

export const StaffModal: React.FC<StaffModalProps> = ({
  isOpen,
  initialNodeId,
  editingMember,
  existingStaff = [],
  flatNodes,
  nodeMap,
  onClose,
  onSave,
  onDelete,
}) => {
  const [nodeId, setNodeId] = useState(initialNodeId);
  const [empNo, setEmpNo] = useState('');
  const [fullName, setFullName] = useState('');
  const [nic, setNic] = useState('');
  const [grade, setGrade] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [homeAddress, setHomeAddress] = useState('');
  const [email, setEmail] = useState('');
  const [station, setStation] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('Permanent');
  const [status, setStatus] = useState<StaffStatus>('Active');
  const [joinedDate, setJoinedDate] = useState('');
  const [pensionDate, setPensionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const backdropMouseDownRef = useRef(false);

  const isBusy = isSubmitting || isDeleting;

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);
    setValidationError(null);
    setIsSubmitting(false);
    setIsDeleting(false);
    if (editingMember) {
      setNodeId(editingMember.nodeId);
      setEmpNo(editingMember.empNo);
      setFullName(editingMember.fullName);
      setNic(editingMember.nic ?? '');
      setGrade(editingMember.grade);
      setPhone(editingMember.phone);
      setWhatsappNumber(editingMember.whatsappNumber ?? '');
      setEmergencyContact(editingMember.emergencyContact ?? '');
      setHomeAddress(editingMember.homeAddress ?? '');
      setEmail(editingMember.email ?? '');
      setStation(editingMember.station);
      setEmploymentType(editingMember.employmentType);
      setStatus(editingMember.status);
      setJoinedDate(formatIsoToDmy(editingMember.joinedDate));
      setPensionDate(formatIsoToDmy(editingMember.pensionDate));
      setNotes(editingMember.notes ?? '');
    } else {
      const targetNodeEntry = nodeMap[initialNodeId] ?? nodeMap['rm-om'];
      const targetNode = targetNodeEntry?.node;
      setNodeId(targetNode?.id ?? initialNodeId);
      setEmpNo('');
      setFullName('');
      setNic('');
      setGrade('');
      setPhone('');
      setWhatsappNumber('');
      setEmergencyContact('');
      setHomeAddress('');
      setEmail('');
      setStation(targetNode?.location ?? '');
      setEmploymentType('Permanent');
      setStatus('Active');
      setJoinedDate('');
      setPensionDate('');
      setNotes('');
    }
  }, [isOpen, editingMember, initialNodeId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBusy, onClose]);

  if (!isOpen) return null;

  const handleNodeChange = (nextNodeId: string) => {
    const prevDefaultLocation = nodeMap[nodeId]?.node.location ?? '';
    const nextDefaultLocation = nodeMap[nextNodeId]?.node.location ?? '';
    setNodeId(nextNodeId);
    setStation((curr) => {
      const trimmed = curr.trim();
      if (!trimmed || trimmed === prevDefaultLocation) {
        return nextDefaultLocation;
      }
      return curr;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    const trimmedName = fullName.trim();
    const trimmedEmpNo = empNo.trim();
    const trimmedJoined = joinedDate.trim();
    const trimmedPension = pensionDate.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setValidationError('Full Name is required.');
      return;
    }
    if (!trimmedEmpNo) {
      setValidationError('EPF / Employee No is required.');
      return;
    }
    const normalizedEmpNo = trimmedEmpNo.toLowerCase();
    const duplicate = existingStaff.find(
      (s) =>
        s.id !== editingMember?.id &&
        s.empNo.trim().toLowerCase() === normalizedEmpNo
    );
    if (duplicate) {
      setValidationError(
        `EPF / Employee No "${trimmedEmpNo}" is already assigned to ${duplicate.fullName}.`
      );
      return;
    }
    if (!trimmedJoined) {
      setValidationError('Date Joined is required (DD/MM/YYYY).');
      return;
    }
    const isoJoined = parseDmyToIso(trimmedJoined);
    if (!isoJoined) {
      setValidationError('Please enter a valid Date Joined in DD/MM/YYYY format.');
      return;
    }
    let isoPension: string | undefined;
    if (trimmedPension) {
      const parsedPension = parseDmyToIso(trimmedPension);
      if (!parsedPension) {
        setValidationError('Please enter a valid Pension Date in DD/MM/YYYY format.');
        return;
      }
      if (parsedPension < isoJoined) {
        setValidationError('Pension Date cannot be earlier than Date Joined.');
        return;
      }
      isoPension = parsedPension;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    setValidationError(null);
    const rawNodeTitle = nodeMap[nodeId]?.node.title ?? '';
    const cleanNodeTitle = rawNodeTitle.replace(/^\d+\.\s*/, '').trim();
    const resolvedDesignation =
      editingMember && editingMember.nodeId === nodeId
        ? editingMember.designation
        : cleanNodeTitle || editingMember?.designation || 'Staff';

    setIsSubmitting(true);
    try {
      await onSave(
        {
          nodeId,
          empNo: trimmedEmpNo,
          fullName: trimmedName,
          designation: resolvedDesignation,
          grade: grade.trim(),
          phone: phone.trim(),
          whatsappNumber: whatsappNumber.trim() || undefined,
          emergencyContact: emergencyContact.trim() || undefined,
          email: trimmedEmail || undefined,
          nic: nic.trim() || undefined,
          homeAddress: homeAddress.trim() || undefined,
          station: station.trim(),
          employmentType,
          status,
          joinedDate: isoJoined,
          pensionDate: isoPension,
          shiftOrRoute: editingMember?.shiftOrRoute,
          notes: notes.trim() || undefined,
        },
        editingMember?.id
      );
      onClose();
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : 'Failed to save staff member. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (!isBusy && backdropMouseDownRef.current && e.target === e.currentTarget) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-modal-title"
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onMouseDown={() => {
          backdropMouseDownRef.current = false;
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-6 py-4 backdrop-blur">
          <div>
            <h2
              id="staff-modal-title"
              className="text-xl font-bold text-slate-900 dark:text-white"
            >
              {editingMember ? 'Edit Staff Details' : 'Add New Staff Member'}
            </h2>
            {!editingMember && (
              <p className="text-base text-slate-500 dark:text-slate-400">
                Assign a new staff member to any hierarchy level
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 text-base">
          {/* Hierarchy Level Assignment */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Hierarchy Level / Unit *
            </label>
            <select
              value={nodeId}
              onChange={(e) => handleNodeChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-base text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            >
              {flatNodes.map((entry) => (
                <option key={entry.node.id} value={entry.node.id}>
                  {entry.pathTitles.join(' › ')}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="e.g. M.I.M. Azwar"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                EPF / Employee No *
              </label>
              <input
                type="text"
                required
                value={empNo}
                onChange={(e) => {
                  setEmpNo(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="NWSDB/AKP/0412"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                NIC Number
              </label>
              <input
                type="text"
                value={nic}
                onChange={(e) => setNic(e.target.value)}
                placeholder="e.g. 198812345678 or 881234567V"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Service Grade
              </label>
              <input
                type="text"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="e.g. Grade I, Technical Ops Grade II"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="077-1234567"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="077-1234567"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Emergency Contact Number
              </label>
              <input
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="077-7654321"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Station / Work Location
              </label>
              <input
                type="text"
                value={station}
                onChange={(e) => setStation(e.target.value)}
                placeholder="e.g. Akkaraipattu WSS — Pump House"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Duty Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StaffStatus)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="Field Duty">Field Duty</option>
                <option value="On Leave">On Leave</option>
                <option value="Acting">Acting</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Employment Type
              </label>
              <select
                value={employmentType}
                onChange={(e) =>
                  setEmploymentType(e.target.value as EmploymentType)
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="Permanent">Permanent</option>
                <option value="Contract">Contract</option>
                <option value="Casual">Casual</option>
                <option value="Trainee">Trainee</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Date Joined
              </label>
              <DmyDateInput
                ariaLabel="Date Joined"
                value={joinedDate}
                disabled={isBusy}
                onChange={(val) => {
                  setJoinedDate(val);
                  if (validationError) setValidationError(null);
                }}
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Pension Date
              </label>
              <DmyDateInput
                ariaLabel="Pension Date"
                value={pensionDate}
                disabled={isBusy}
                onChange={(val) => {
                  setPensionDate(val);
                  if (validationError) setValidationError(null);
                }}
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="e.g. name@nwsdb.gov.lk"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Home Address
            </label>
            <textarea
              rows={2}
              value={homeAddress}
              onChange={(e) => setHomeAddress(e.target.value)}
              placeholder="e.g. No. 24, Main Street, Akkaraipattu"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Remarks / Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional remarks, certifications, or duty notes..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          {validationError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-base font-medium text-rose-700 dark:text-rose-300"
            >
              {validationError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
            {editingMember && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    Confirm removal?
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      if (!editingMember || !onDelete || isBusy) return;
                      setIsDeleting(true);
                      setValidationError(null);
                      try {
                        await onDelete(editingMember.id);
                        onClose();
                      } catch (err) {
                        setValidationError(
                          err instanceof Error
                            ? err.message
                            : 'Failed to remove staff member. Please try again.'
                        );
                      } finally {
                        setIsDeleting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {isDeleting ? (
                      <WaterDropLoader variant="inline" label="Removing staff member" />
                    ) : (
                      'Yes, Remove'
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-slate-600 dark:text-slate-300 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove Staff
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={onClose}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2 font-semibold text-white shadow-sm shadow-sky-600/20 hover:bg-sky-700 disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <WaterDropLoader
                    variant="inline"
                    label={editingMember ? 'Saving changes' : 'Adding staff member'}
                  />
                ) : editingMember ? (
                  'Save Changes'
                ) : (
                  'Add Staff Member'
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
