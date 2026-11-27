import type { ProjectData } from "@/types";
import type { ProjectIssue } from "@/lib/validators/project";

/** Result of saving a project (never throws). */
export type SaveResult = { success: true; repairs: string[] } | { success: false; issues: ProjectIssue[] };

/** Result of loading a project from storage (never throws). */
export type LoadResult =
  | { success: true; project: ProjectData; repairs: string[] }
  | { success: false; issues: ProjectIssue[] };

/** A stored project record that could not be loaded; kept in storage. */
export interface StorageIssue {
  id: string;
  name: string;
  issues: ProjectIssue[];
}
