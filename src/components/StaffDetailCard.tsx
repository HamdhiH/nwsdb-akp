import React from 'react';
import {
  Briefcase,
  Calendar,
  CreditCard,
  Edit3,
  FileText,
  Hash,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  Route,
} from 'lucide-react';
import { StaffMember } from '../types/org';
import {
  formatIsoToDmy,
  getEmploymentBadgeClasses,
  getInitials,
  getStatusBadgeClasses,
} from '../utils/staffHelpers';

interface StaffDetailCardProps {
  member: StaffMember;
  onEdit: (member: StaffMember) => void;
}

/**
 * Displays complete profile details for a staff member inside the level inspector drawer.
 */
export const StaffDetailCard: React.FC<StaffDetailCardProps> = ({
  member,
  onEdit,
}) => {
  const statusStyle = getStatusBadgeClasses(member.status);
  const empBadge = getEmploymentBadgeClasses(member.employmentType);
  const trimmedPhone = member.phone?.trim() ?? '';
  const hasValidPhone =
    trimmedPhone.length > 0 && trimmedPhone.toUpperCase() !== 'N/A';
  const trimmedGrade = member.grade?.trim() ?? '';
  const trimmedStation = member.station?.trim() ?? '';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 space-y-3">
      {/* Header: Avatar, Name, Designation, Edit button */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-teal-600 text-base font-bold text-white shadow-xs">
            {getInitials(member.fullName)}
          </div>
          <div className="min-w-0">
            <div className="truncate text-base font-bold text-slate-900 dark:text-white">
              {member.fullName}
            </div>
            <div className="truncate text-[15px] font-medium text-slate-600 dark:text-slate-300">
              {member.designation}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEdit(member)}
          title="Edit staff details"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer transition-colors"
        >
          <Edit3 className="h-3 w-3" />
          Edit
        </button>
      </div>

      {/* Status & Employment Type Badges */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm font-semibold ${statusStyle.bg} ${statusStyle.text}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
          {member.status}
        </span>
        <span
          className={`rounded-md border px-1.5 py-0.5 text-sm font-medium ${empBadge}`}
        >
          {member.employmentType}
        </span>
      </div>

      {/* Detailed Fields */}
      <dl className="space-y-1.5 border-t border-slate-200/70 dark:border-slate-700/60 pt-2.5 text-[15px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <Hash className="h-3 w-3 shrink-0" />
            EPF / Emp No
          </dt>
          <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200">
            {member.empNo}
          </dd>
        </div>

        {trimmedGrade && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Briefcase className="h-3 w-3 shrink-0" />
              Grade
            </dt>
            <dd className="truncate text-right font-medium text-slate-800 dark:text-slate-200">
              {trimmedGrade}
            </dd>
          </div>
        )}

        {trimmedStation && (
          <div className="flex items-start justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
              <MapPin className="h-3 w-3 shrink-0" />
              Station
            </dt>
            <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
              {trimmedStation}
            </dd>
          </div>
        )}

        {member.shiftOrRoute && (
          <div className="flex items-start justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
              <Route className="h-3 w-3 shrink-0 text-sky-500" />
              Shift / Route
            </dt>
            <dd className="text-right font-medium text-sky-700 dark:text-sky-300">
              {member.shiftOrRoute}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <Phone className="h-3 w-3 shrink-0" />
            Phone
          </dt>
          <dd className="font-mono">
            {hasValidPhone ? (
              <a
                href={`tel:${trimmedPhone}`}
                className="font-medium text-slate-800 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400"
              >
                {trimmedPhone}
              </a>
            ) : (
              <span className="font-sans italic text-slate-400 dark:text-slate-500">
                Not provided
              </span>
            )}
          </dd>
        </div>

        {member.whatsappNumber && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <MessageCircle className="h-3 w-3 shrink-0 text-emerald-500" />
              WhatsApp Number
            </dt>
            <dd className="font-mono">
              <a
                href={`tel:${member.whatsappNumber}`}
                className="font-medium text-slate-800 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400"
              >
                {member.whatsappNumber}
              </a>
            </dd>
          </div>
        )}

        {member.emergencyContact && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <PhoneCall className="h-3 w-3 shrink-0 text-rose-500" />
              Emergency Contact
            </dt>
            <dd className="font-mono">
              <a
                href={`tel:${member.emergencyContact}`}
                className="font-medium text-slate-800 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400"
              >
                {member.emergencyContact}
              </a>
            </dd>
          </div>
        )}

        {member.email && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
              <Mail className="h-3 w-3 shrink-0" />
              Email
            </dt>
            <dd className="truncate font-mono">
              <a
                href={`mailto:${member.email}`}
                className="font-medium text-slate-800 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400"
              >
                {member.email}
              </a>
            </dd>
          </div>
        )}

        {member.nic && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <CreditCard className="h-3 w-3 shrink-0" />
              NIC Number
            </dt>
            <dd className="font-mono font-medium text-slate-800 dark:text-slate-200">
              {member.nic}
            </dd>
          </div>
        )}

        {member.homeAddress && (
          <div className="flex items-start justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 shrink-0">
              <Home className="h-3 w-3 shrink-0" />
              Home Address
            </dt>
            <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
              {member.homeAddress}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <Calendar className="h-3 w-3 shrink-0" />
            Joined
          </dt>
          <dd className="font-mono text-slate-700 dark:text-slate-300">
            {formatIsoToDmy(member.joinedDate)}
          </dd>
        </div>

        {member.pensionDate && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Calendar className="h-3 w-3 shrink-0 text-amber-500" />
              Pension Date
            </dt>
            <dd className="font-mono text-slate-700 dark:text-slate-300">
              {formatIsoToDmy(member.pensionDate)}
            </dd>
          </div>
        )}
      </dl>

      {member.notes && (
        <div className="flex items-start gap-1.5 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-700/60 px-2.5 py-2 text-[15px] text-slate-600 dark:text-slate-300">
          <FileText className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
          <span>{member.notes}</span>
        </div>
      )}
    </div>
  );
};
