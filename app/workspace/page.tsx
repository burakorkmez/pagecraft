import type { Metadata } from "next";
import { Workspace } from "@/components/workspace/workspace";

export const metadata: Metadata = { title: "Workspace · Pagecraft" };

export default function WorkspacePage() {
  return <Workspace />;
}
