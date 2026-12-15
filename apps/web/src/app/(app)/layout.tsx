import type { ReactNode } from "react";
import { AppShellChrome } from "@/components/app/shell/AppShellChrome";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShellChrome>{children}</AppShellChrome>;
}
