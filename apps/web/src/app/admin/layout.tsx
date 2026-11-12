import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminShell, AdminShellFallback } from "@/components/admin/admin-shell";
import { AdminLightScope } from "@/components/admin/admin-light-scope";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* 首屏先行移除根布局的深色作用域，后台保持浅色，避免闪烁 */}
      <script dangerouslySetInnerHTML={{ __html: "document.body.classList.remove('workspace-theme')" }} />
      <AdminLightScope />
      <Suspense fallback={<AdminShellFallback />}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </>
  );
}
