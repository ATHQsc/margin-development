import { invoke } from "@tauri-apps/api/core";
export const call = <T = void>(
  op: string,
  args: Record<string, unknown> = {},
) => invoke<T>("action", { op, args });
export type Space = {
  id: string;
  name: string;
  kind: string;
  format?: "docx" | "pdf";
  archived: number;
  instructions: string;
  memory: string;
};
export type Snapshot = {
  language?: string;
  aiLanguage?: string;
  root: string | null;
  missingRoot?: boolean;
  spaces: Space[];
};
export type Doc = {
  id: string;
  path: string;
  relativePath: string;
  state: string;
  hash: string;
  error: string;
};
export type Entry = { id?: string; title: string; body: string; kind: string };
export type Page = { anchor: string; body: string; confidence?: number };
export type Hit = { doc: string; anchor: string; text: string };
export const filename = (p: string) => p.split(/[\\/]/).pop() || p;
export const readSource = (doc: string) =>
  invoke<ArrayBuffer>("read_source", { doc });
export const changed = () => invoke<boolean>("changed");
