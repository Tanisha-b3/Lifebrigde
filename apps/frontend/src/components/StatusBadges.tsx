import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Info,
  ShieldAlert,
  UserCheck,
  WifiOff,
} from "lucide-react";
import type { Priority } from "@lifebridge/shared";
import type { DetailedVerificationStatus } from "../types/incident";

export function PriorityBadge({ priority }: { priority: Priority }) {
  if (priority === "urgent") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-critical dark:border-red-900/60 dark:bg-red-950/50">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>URGENT</span>
      </span>
    );
  }
  if (priority === "high") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-warning dark:border-amber-900/60 dark:bg-amber-950/50">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>HIGH</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>ROUTINE</span>
    </span>
  );
}

export function VerificationBadge({ status }: { status: DetailedVerificationStatus }) {
  switch (status) {
    case "Verified":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-verified dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Verified</span>
        </span>
      );
    case "Partially verified":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal dark:border-teal-900/60 dark:bg-teal-950/40">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Partially verified</span>
        </span>
      );
    case "Conflicting":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-critical dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Conflicting</span>
        </span>
      );
    case "Needs human review":
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-warning dark:border-amber-900/60 dark:bg-amber-950/40">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Needs review</span>
        </span>
      );
    case "Document reported":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-brand dark:border-teal-900/60 dark:bg-teal-950/40">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Document reported</span>
        </span>
      );
    case "User reported":
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>User reported</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unverified</span>
        </span>
      );
  }
}

export function DataStatusPill({ status }: { status: "live" | "cached" | "unavailable" | "demo" }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-verified dark:bg-emerald-950/40">
        <span className="h-1.5 w-1.5 rounded-full bg-verified" />
        Live
      </span>
    );
  }
  if (status === "cached") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-warning dark:bg-amber-950/40">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Cached
      </span>
    );
  }
  if (status === "unavailable") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <WifiOff className="h-3 w-3" aria-hidden="true" />
        Unavailable
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-brand dark:bg-teal-950/40">
      Demo data
    </span>
  );
}
