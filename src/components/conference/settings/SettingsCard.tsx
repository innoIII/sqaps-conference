import type { ReactNode } from "react";

/** Shared frame for one block of the «الإعدادات العامة» tab. */
export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#E2E5EC] bg-white p-5 shadow-sm" dir="rtl">
      <h3 className="text-base font-bold text-[#0B1B3D]">{title}</h3>
      {description && <p className="mt-1 text-xs text-[#6B7280]">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
