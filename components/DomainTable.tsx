import React, { useState, useRef, useEffect } from "react";
import {
  Domain,
  DomainStatus,
  DomainGroup,
} from "../types";
import {
  Trash2,
  RefreshCw,
  ExternalLink,
  Edit2,
  Check,
  X,
  Search,
  History,
  LayoutDashboard,
  Plus,
  Copy,
  CheckCheck,
} from "lucide-react";
import { Favicon } from "./Favicon";
import { StatusBadge } from "./StatusBadge";
import { SSLBadge } from "./SSLBadge";
import { GroupBadge } from "./GroupBadge";
import { ExpiryBadge } from "./ExpiryBadge";
import { FormCheckBadge } from "./FormCheckBadge";
import { CallCheckBadge } from "./CallCheckBadge";
import { GmbBadge } from "./GmbBadge";
import { UptimeBadge } from "./UptimeBadge";
import { HistorySparkline } from "./HistorySparkline";
import { CanonicalBadge } from "./CanonicalBadge";
import { TechStackBadge } from "./TechStackBadge";
import { HealthBadge } from "./HealthBadge";
import { logger } from "../utils/logger";
import { latencyColor } from "../theme/statusColors";
import { formatMonitoringDuration } from "../utils/uptimeStats";

/* ─── Types ──────────────────────────────────────────── */

interface DomainTableProps {
  domains: Domain[];
  selectedIds: Set<string>;
  isFiltered?: boolean;
  onClearFilters?: () => void;
  latencyThresholdMs?: number;
  groups?: DomainGroup[];
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, newUrl: string) => void;
  onCheck: (id: string) => void;
  onEditTags?: (id: string, tags: string[]) => void;
  onEditGroup?: (id: string, groupId?: string) => void;
  onViewHistory?: (domain: Domain) => void;
  onViewDetails?: (domain: Domain) => void;
}

/* ─── Skeleton ───────────────────────────────────────── */

const Skeleton = ({ className = "w-16" }: { className?: string }) => (
  <div className={`h-4 bg-zinc-800 rounded animate-pulse ${className}`} />
);

/* ─── Empty states ──────────────────────────────────── */

const FilteredEmptyState: React.FC<{ onClearFilters?: () => void }> = ({ onClearFilters }) => (
  <div className="text-center py-16 glass-card rounded-2xl flex flex-col items-center justify-center">
    <div className="w-12 h-12 bg-zinc-800 rounded-full flex items-center justify-center mb-3 text-zinc-400">
      <Search size={24} aria-hidden="true" />
    </div>
    <h3 className="text-white font-medium text-lg">No matching domains</h3>
    <p className="text-zinc-400 mt-1 max-w-sm mx-auto text-sm">
      Try adjusting your filters to find what you're looking for.
    </p>
    {onClearFilters && (
      <button
        type="button"
        onClick={onClearFilters}
        className="mt-4 px-4 py-2 text-sm font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg hover:bg-emerald-500/20 transition-colors"
      >
        Clear all filters
      </button>
    )}
  </div>
);

const EmptyState = () => (
  <div className="text-center py-24 glass-card rounded-3xl border-dashed flex flex-col items-center justify-center relative overflow-hidden group">
    <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/5 to-transparent pointer-events-none" />
    <div className="w-20 h-20 bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-6 text-emerald-400 transform group-hover:scale-110 transition-transform duration-500 shadow-glow-emerald border border-emerald-500/20">
      <LayoutDashboard size={32} aria-hidden="true" />
    </div>
    <h3 className="text-white font-display font-bold text-xl mb-2">
      Ready to monitor your domains?
    </h3>
    <p className="text-zinc-400 max-w-sm mx-auto text-sm mb-4 leading-relaxed">
      Track uptime, latency, SSL status, and domain expiry in one powerful
      dashboard. Add a domain above or import a CSV to get started.
    </p>
    <p className="text-xs text-zinc-500">
      Tip: use <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-400">⌘K</kbd> to search and <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-400">⌘Enter</kbd> to check all
    </p>
  </div>
);

/* ─── TagEditor ─────────────────────────────────────── */

const TagEditor: React.FC<{
  domainId: string;
  onAdd: (id: string, tag: string) => void;
  onClose: () => void;
}> = ({ domainId, onAdd, onClose }) => {
  const [value, setValue] = useState("");
  return (
    <div className="absolute top-full left-0 mt-1 z-40 bg-zinc-900 border border-zinc-800 rounded-xl shadow-xl p-2 min-w-[140px] animate-in fade-in zoom-in-95 origin-top-left flex gap-1">
      <input
        autoFocus
        type="text"
        placeholder="New tag..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="bg-transparent border-none outline-none text-xs w-full text-white"
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.trim()) { onAdd(domainId, value.trim()); onClose(); }
          if (e.key === "Escape") onClose();
        }}
      />
      <button onClick={() => { if (value.trim()) { onAdd(domainId, value.trim()); onClose(); } }} aria-label="Save tag" className="text-emerald-400">
        <Check size={14} />
      </button>
    </div>
  );
};

/* ─── GroupPicker ───────────────────────────────────── */

const GroupPicker: React.FC<{
  domainId: string;
  groups: DomainGroup[];
  onSelect: (id: string, groupId?: string) => void;
  onClose: () => void;
}> = ({ domainId, groups, onSelect, onClose }) => (
  <div className="absolute top-full left-0 mt-1 z-40 bg-zinc-900 border border-zinc-800 rounded-xl shadow-xl p-2 min-w-[160px] animate-in fade-in zoom-in-95 origin-top-left">
    <div className="flex items-center justify-between mb-2 px-2">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Select Group</span>
      <button onClick={onClose} aria-label="Close"><X size={12} className="text-zinc-500 hover:text-zinc-300" /></button>
    </div>
    <button
      onClick={() => { onSelect(domainId, undefined); onClose(); }}
      className="w-full text-left px-2 py-1.5 text-xs hover:bg-zinc-800 rounded-md transition-colors"
    >
      No Group
    </button>
    {groups.map((group) => (
      <button
        key={group.id}
        onClick={() => { onSelect(domainId, group.id); onClose(); }}
        className="w-full text-left px-2 py-1.5 text-xs hover:bg-zinc-800 rounded-md transition-colors flex items-center gap-2"
      >
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: group.color }} />
        {group.name}
      </button>
    ))}
  </div>
);

/* ─── DomainRow ─────────────────────────────────────── */

interface ColVisibility {
  tech: boolean;
  forms: boolean;
  call: boolean;
  gmb: boolean;
  ns: boolean;
  canonical: boolean;
  health: boolean;
}

interface DomainRowProps {
  domain: Domain;
  show: ColVisibility;
  isSelected: boolean;
  isFiltered: boolean;
  groups: DomainGroup[];
  onToggleSelect: (id: string) => void;
  onStartEdit: (domain: Domain) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
  editingId: string | null;
  editValue: string;
  setEditValue: (v: string) => void;
  onViewDetails: ((domain: Domain) => void) | undefined;
  onViewHistory: ((domain: Domain) => void) | undefined;
  onCheck: (id: string) => void;
  onRemove: (id: string) => void;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
  // Tag state
  editingTagsId: string | null;
  setEditingTagsId: (id: string | null) => void;
  editingGroupId: string | null;
  setEditingGroupId: (id: string | null) => void;
  onAddTag: (id: string, tag: string) => void;
  onRemoveTag: (id: string, tags: string[], tag: string) => void;
  onEditGroup: ((id: string, groupId?: string) => void) | undefined;
  latencyThresholdMs: number;
}

const DomainRow: React.FC<DomainRowProps> = ({
  domain, show, isSelected, groups, onToggleSelect,
  onStartEdit, onSaveEdit, onCancelEdit,
  editingId, editValue, setEditValue,
  onViewDetails, onViewHistory, onCheck, onRemove, onCopy, copiedId,
  editingTagsId, setEditingTagsId, editingGroupId, setEditingGroupId,
  onAddTag, onRemoveTag, onEditGroup, latencyThresholdMs,
}) => {
  const isChecking = domain.status === DomainStatus.Checking;

  return (
    <tr
      role="row"
      aria-selected={isSelected}
      className={`group table-row-hover transition-all duration-300 ${isSelected ? "bg-emerald-500/5" : "hover:bg-zinc-800/50"}`}
    >
      {/* Checkbox */}
      <td className="p-4 text-center align-middle" role="gridcell">
        <input
          type="checkbox"
          className="rounded border-zinc-700 text-emerald-500 focus:ring-emerald-500 w-4 h-4 cursor-pointer transition-all opacity-100 md:opacity-30 md:group-hover:opacity-100 checked:opacity-100 bg-zinc-800"
          checked={isSelected}
          onChange={() => onToggleSelect(domain.id)}
          aria-label={`Select ${domain.url}`}
        />
      </td>

      {/* Domain name */}
      <td className="p-4 pl-2 align-middle">
        {editingId === domain.id ? (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="border border-emerald-500/30 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 w-full max-w-[240px] shadow-sm bg-zinc-900 text-white"
              onKeyDown={(e) => {
                if (e.key === "Enter") onSaveEdit(domain.id);
                if (e.key === "Escape") onCancelEdit();
              }}
            />
            <button onClick={() => onSaveEdit(domain.id)} title="Save" className="p-1.5 rounded-md bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50"><Check size={14} /></button>
            <button onClick={onCancelEdit} aria-label="Cancel edit" className="p-1.5 rounded-md bg-red-50 dark:bg-red-900/30 text-red-500 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50"><X size={14} /></button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Favicon url={domain.url} />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span
                  onClick={() => onViewDetails?.(domain)}
                  data-testid={`domain-link-${domain.url}`}
                  className="font-semibold text-zinc-100 text-sm truncate max-w-[150px] sm:max-w-[200px] md:max-w-[300px] cursor-pointer hover:text-emerald-400 transition-colors flex items-center gap-2 group/domain"
                >
                  {domain.url}
                  <button
                    onClick={(e) => { e.stopPropagation(); onCopy(domain.url, domain.id); }}
                    className="opacity-0 group-hover/domain:opacity-100 p-0.5 hover:bg-zinc-800 rounded transition-all"
                    title="Copy domain to clipboard"
                    aria-label={`Copy ${domain.url} to clipboard`}
                  >
                    {copiedId === domain.id ? <CheckCheck size={12} className="text-emerald-500" /> : <Copy size={12} className="text-slate-400" />}
                  </button>
                </span>
                <a href={`https://${domain.url}`} target="_blank" rel="noreferrer" className="text-zinc-600 hover:text-emerald-400 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"><ExternalLink size={12} /></a>
              </div>

              {/* Tags & Group */}
              <div className="flex items-center gap-2 relative">
                <button onClick={() => setEditingGroupId(domain.id)} className="group/badge" title="Change Group">
                  {domain.groupId ? (
                    <GroupBadge group={groups?.find((g) => g.id === domain.groupId)} />
                  ) : (
                    <span className="text-[10px] uppercase font-bold text-zinc-600 border border-dashed border-zinc-700 px-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">Group</span>
                  )}
                </button>
                {editingGroupId === domain.id && onEditGroup && (
                  <GroupPicker domainId={domain.id} groups={groups} onSelect={onEditGroup} onClose={() => setEditingGroupId(null)} />
                )}

                <div className="flex items-center gap-1 flex-wrap relative">
                  {domain.tags?.map((tag, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-400 group/tag hover:bg-red-500/10 hover:text-red-400 cursor-pointer transition-colors"
                      onClick={() => onRemoveTag(domain.id, domain.tags, tag)}
                      title="Click to remove"
                    >
                      {tag}
                      <X size={8} className="opacity-0 group-hover/tag:opacity-100" />
                    </span>
                  ))}
                  <button onClick={() => setEditingTagsId(domain.id)} className="text-zinc-600 hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity p-0.5" title="Add Tag"><Plus size={10} /></button>
                  {editingTagsId === domain.id && (
                    <TagEditor domainId={domain.id} onAdd={onAddTag} onClose={() => setEditingTagsId(null)} />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </td>

      {/* Status */}
      <td className="p-4 align-middle"><StatusBadge status={domain.status} statusCode={domain.statusCode} /></td>

      {/* Health */}
      {show.health && <td className="p-4 align-middle"><HealthBadge health={domain.health} onClick={() => onViewDetails?.(domain)} /></td>}

      {/* Tech Stack */}
      {show.tech && <td className="p-4 align-middle"><TechStackBadge techStack={domain.techStack} domain={domain.url} onClick={() => onViewDetails?.(domain)} /></td>}

      {/* SSL */}
      <td className="p-4 align-middle"><SSLBadge ssl={domain.ssl} onClick={() => onViewDetails?.(domain)} /></td>

      {/* Expiry */}
      <td className="p-4 align-middle"><ExpiryBadge expiry={domain.expiry} onClick={() => onViewDetails?.(domain)} /></td>

      {/* Forms QA */}
      {show.forms && <td className="p-4 align-middle"><FormCheckBadge check={domain.formCheck} onClick={() => onViewDetails?.(domain)} /></td>}

      {/* Call buttons QA */}
      {show.call && <td className="p-4 align-middle"><CallCheckBadge check={domain.callCheck} onClick={() => onViewDetails?.(domain)} /></td>}

      {/* Google Business Profile */}
      {show.gmb && <td className="p-4 align-middle"><GmbBadge gmb={domain.gmb} configured={!!domain.gmbPlaceId} onClick={() => onViewDetails?.(domain)} /></td>}

      {/* Canonical / HTTPS — must match header order (Canonical before Nameservers) */}
      {show.canonical && <td className="p-4 align-middle hidden xl:table-cell">
        <CanonicalBadge canonical={domain.canonical} onClick={() => onViewDetails?.(domain)} />
      </td>}

      {/* Nameservers */}
      {show.ns && <td className="p-4 align-middle hidden xl:table-cell">
        {isChecking ? (
          <Skeleton className="w-24 h-4" />
        ) : (
          <div className="flex flex-wrap gap-1 max-w-[200px]">
            {domain.expiry?.nameServers && domain.expiry.nameServers.length > 0 ? (
              domain.expiry.nameServers.slice(0, 2).map((ns, i) => (
                <span key={i} className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-[9px] font-mono text-emerald-400 truncate max-w-[100px]">{ns}</span>
              ))
            ) : domain.dns?.ns && domain.dns.ns.length > 0 ? (
              domain.dns.ns.slice(0, 2).map((ns, i) => (
                <span key={i} className="px-2 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-[9px] font-mono text-zinc-400 truncate max-w-[100px]">{ns}</span>
              ))
            ) : (
              <span className="text-xs text-zinc-500 italic">-</span>
            )}
            {(domain.expiry?.nameServers?.length || domain.dns?.ns?.length || 0) > 2 && (
              <span className="px-2 py-0.5 text-[9px] text-slate-400">+{(domain.expiry?.nameServers?.length || 0) + (domain.dns?.ns?.length || 0) - 2}</span>
            )}
          </div>
        )}
      </td>}

      {/* Latency */}
      <td className="p-4 align-middle text-sm text-zinc-300 font-mono">
        {isChecking ? (
          <Skeleton className="w-12 h-4" />
        ) : domain.latency ? (
          <span className={latencyColor(domain.latency, latencyThresholdMs)} title={domain.latency > latencyThresholdMs ? 'Slow response' : undefined}>{domain.latency}ms</span>
        ) : (
          <span className="text-zinc-600">-</span>
        )}
      </td>

      {/* Uptime % — must match header order (Uptime → Monitored → History) */}
      <td className="p-4 align-middle hidden lg:table-cell"><UptimeBadge history={domain.history} /></td>

      {/* Last Checked / Monitoring */}
      <td className="p-4 align-middle text-sm text-zinc-400 hidden md:table-cell">
        {isChecking ? (
          <Skeleton className="w-20 h-4" />
        ) : (
          <div className="flex flex-col gap-0.5">
            {domain.lastChecked ? (
              <span title={domain.lastChecked.toLocaleString()}>
                {(() => {
                  const diffMs = Date.now() - domain.lastChecked.getTime();
                  const diffMins = Math.floor(diffMs / 60000);
                  const diffHours = Math.floor(diffMins / 60);
                  const diffDays = Math.floor(diffHours / 24);
                  if (diffMins < 1) return "Just now";
                  if (diffMins < 60) return `${diffMins}m ago`;
                  if (diffHours < 24) return `${diffHours}h ago`;
                  if (diffDays < 7) return `${diffDays}d ago`;
                  return domain.lastChecked.toLocaleDateString();
                })()}
              </span>
            ) : (
              <span className="text-zinc-600">Never</span>
            )}
            <span className="text-[9px] text-zinc-600" title={`Added ${domain.addedAt.toLocaleDateString()}`}>
              {formatMonitoringDuration(domain.addedAt)}
            </span>
          </div>
        )}
      </td>

      {/* History sparkline */}
      <td className="p-4 align-middle hidden lg:table-cell"><HistorySparkline history={domain.history} /></td>

      {/* Actions */}
      <td className="p-4 align-middle text-right" role="gridcell">
        <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
          <button onClick={() => onViewHistory?.(domain)} className="p-1.5 text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/50" title="View history" aria-label="View history"><History size={16} /></button>
          <button onClick={() => onCheck(domain.id)} disabled={isChecking} className="p-1.5 text-zinc-500 hover:text-blue-400 hover:bg-blue-500/10 rounded-md transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500/50" title="Check status" aria-label="Check status">
            <RefreshCw size={16} className={isChecking ? "animate-spin" : ""} />
          </button>
          <button onClick={() => onStartEdit(domain)} className="p-1.5 text-zinc-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/50" title="Edit domain" aria-label="Edit domain"><Edit2 size={16} /></button>
          <button onClick={() => onRemove(domain.id)} className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-red-500/50" title="Remove" aria-label="Remove"><Trash2 size={16} /></button>
        </div>
      </td>
    </tr>
  );
};

/* ─── Main component ────────────────────────────────── */

export const DomainTable: React.FC<DomainTableProps> = ({
  domains,
  selectedIds,
  isFiltered = false,
  onClearFilters,
  latencyThresholdMs = 500,
  groups = [],
  onToggleSelect,
  onToggleAll,
  onRemove,
  onUpdate,
  onCheck,
  onEditTags,
  onEditGroup,
  onViewHistory,
  onViewDetails,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTagsId, setEditingTagsId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyFeedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  const startEdit = (domain: Domain) => { setEditingId(domain.id); setEditValue(domain.url); };
  const saveEdit = (id: string) => { if (editValue.trim()) onUpdate(id, editValue.trim()); setEditingId(null); };
  const cancelEdit = () => { setEditingId(null); setEditValue(""); };

  const addTag = (id: string, tag: string) => {
    // Find the domain by id, append the tag via onEditTags
    const domain = domains.find((d) => d.id === id);
    if (!domain || !onEditTags) return;
    if (!domain.tags.includes(tag)) onEditTags(id, [...domain.tags, tag]);
  };
  const removeTag = (id: string, currentTags: string[], tag: string) => onEditTags?.(id, currentTags.filter((t) => t !== tag));

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      clearTimeout(copyFeedbackTimer.current);
      setCopiedId(id);
      copyFeedbackTimer.current = setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      logger.error("Failed to copy to clipboard:", error);
    }
  };

  useEffect(() => () => clearTimeout(copyFeedbackTimer.current), []);

  const allSelected = domains.length > 0 && domains.every((d) => selectedIds.has(d.id));
  const someSelected = domains.some((d) => selectedIds.has(d.id));
  const isIndeterminate = someSelected && !allSelected;

  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = isIndeterminate;
  }, [isIndeterminate]);

  // ── Empty states ────────────────────────────────────

  if (domains.length === 0) {
    return isFiltered ? <FilteredEmptyState onClearFilters={onClearFilters} /> : <EmptyState />;
  }

  // Only render optional columns when at least one domain actually has that data —
  // avoids a wall of empty "-" cells for features not yet in use.
  const show: ColVisibility = {
    tech: domains.some((d) => !!d.techStack),
    forms: domains.some((d) => !!d.formCheck),
    call: domains.some((d) => !!d.callCheck),
    gmb: domains.some((d) => !!d.gmb || !!d.gmbPlaceId),
    ns: domains.some((d) => (d.expiry?.nameServers?.length ?? 0) > 0 || (d.dns?.ns?.length ?? 0) > 0),
    canonical: domains.some((d) => !!d.canonical && d.canonical.variants.length > 0),
    health: domains.some((d) => !!d.health),
  };

  return (
    <div className="glass-card rounded-2xl overflow-hidden" role="region" aria-label="Domains table">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[600px] md:min-w-0" role="grid">
          <thead>
            <tr className="bg-zinc-900/90 border-b border-zinc-700/60 text-zinc-400 text-[11px] uppercase tracking-wider font-semibold" role="row">
              <th className="px-4 py-3.5 w-12 text-center" role="columnheader"><input ref={headerCheckboxRef} type="checkbox" className="rounded border-zinc-700 text-emerald-500 focus:ring-emerald-500 w-4 h-4 cursor-pointer transition-all bg-zinc-800" checked={allSelected} onChange={onToggleAll} aria-label="Select all domains" /></th>
              <th className="px-4 py-3.5 pl-2 min-w-[240px]" role="columnheader">Domain</th>
              <th className="px-4 py-3.5 min-w-[110px]" role="columnheader">Status</th>
              {show.health && <th className="px-4 py-3.5 min-w-[80px]" role="columnheader">Health</th>}
              {show.tech && <th className="px-4 py-3.5 min-w-[120px]" role="columnheader">Tech Stack</th>}
              <th className="px-4 py-3.5 min-w-[90px]" role="columnheader">SSL</th>
              <th className="px-4 py-3.5 min-w-[100px]" role="columnheader">Expiry</th>
              {show.forms && <th className="px-4 py-3.5 min-w-[90px]" role="columnheader">Forms</th>}
              {show.call && <th className="px-4 py-3.5 min-w-[90px]" role="columnheader">Call</th>}
              {show.gmb && <th className="px-4 py-3.5 min-w-[90px]" role="columnheader">GMB</th>}
              {show.canonical && <th className="px-4 py-3.5 hidden xl:table-cell min-w-[100px]" role="columnheader">Canonical</th>}
              {show.ns && <th className="px-4 py-3.5 hidden xl:table-cell min-w-[160px]" role="columnheader">Nameservers</th>}
              <th className="px-4 py-3.5 min-w-[80px]" role="columnheader">Latency</th>
              <th className="px-4 py-3.5 hidden lg:table-cell min-w-[90px]" role="columnheader">Uptime</th>
              <th className="px-4 py-3.5 hidden md:table-cell min-w-[110px]" role="columnheader">Monitored</th>
              <th className="px-4 py-3.5 hidden lg:table-cell min-w-[90px]" role="columnheader">History</th>
              <th className="px-4 py-3.5 text-right min-w-[120px]" role="columnheader">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {domains.map((domain) => (
              <DomainRow
                key={domain.id}
                domain={domain}
                show={show}
                isSelected={selectedIds.has(domain.id)}
                isFiltered={isFiltered}
                groups={groups}
                onToggleSelect={onToggleSelect}
                onStartEdit={startEdit}
                onSaveEdit={saveEdit}
                onCancelEdit={cancelEdit}
                editingId={editingId}
                editValue={editValue}
                setEditValue={setEditValue}
                onViewDetails={onViewDetails}
                onViewHistory={onViewHistory}
                onCheck={onCheck}
                onRemove={onRemove}
                onCopy={copyToClipboard}
                copiedId={copiedId}
                editingTagsId={editingTagsId}
                setEditingTagsId={setEditingTagsId}
                editingGroupId={editingGroupId}
                setEditingGroupId={setEditingGroupId}
                onAddTag={addTag}
                onRemoveTag={removeTag}
                onEditGroup={onEditGroup}
                latencyThresholdMs={latencyThresholdMs}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
