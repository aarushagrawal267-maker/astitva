/**
 * Shared admin building blocks (§15.5). Module screens under src/app/admin/<area>/ compose these
 * so every list and detail page behaves the same way. Server-only helpers (session and permission
 * guards) live in ./guard and are imported directly: `@/components/admin/shared/guard`.
 */
export * from "./nav";
export * from "./search-params";
export * from "./form-state";
export { AdminShell, roleLabel, type AdminShellProps, type AdminShellStaff } from "./admin-shell";
export { PageHeader, Section, type PageHeaderProps, type SectionProps } from "./page-header";
export { DataTable, type DataTableColumn, type DataTableProps } from "./data-table";
export { Pagination, type PaginationProps } from "./pagination";
export { CursorPagination } from "./cursor-pagination";
export { FilterBar, type FilterBarProps, type FilterField } from "./filter-bar";
export { StatusPill, toneForStatus, type PillTone, type StatusPillProps } from "./status-pill";
export { DetailList, type DetailItem } from "./detail-list";
export { Timeline, AdminTime, type TimelineEntry } from "./timeline";
export { DiffView, diffRows, type DiffRow } from "./diff-view";
export { AdminAlert, EmptyState, type AlertTone } from "./alert";
export { AdminForbidden } from "./forbidden";
export { AdminForm, AdminField, FormMessage, useAdminFormState, type AdminFormProps, type ConfirmSpec } from "./admin-form";
export { StepUpDialog, type StepUpDialogProps } from "./step-up";
export { CommandPalette, identifierRoutes } from "./command-palette";
