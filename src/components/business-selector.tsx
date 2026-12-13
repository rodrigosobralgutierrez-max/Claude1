"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/input";

export function BusinessSelector({ businesses, value, allowAll = true }: { businesses: { id: string; name: string }[]; value: string | null; allowAll?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <Select
      aria-label="Seleccionar negocio"
      className="w-auto min-w-56"
      value={value ?? "all"}
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        if (e.target.value === "all") next.delete("businessId");
        else next.set("businessId", e.target.value);
        router.push(`${pathname}?${next.toString()}`);
      }}
    >
      {allowAll && <option value="all">Todos los negocios</option>}
      {businesses.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name}
        </option>
      ))}
    </Select>
  );
}
