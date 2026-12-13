import { PhoneIncoming } from "lucide-react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
        <PhoneIncoming className="h-4 w-4" />
      </span>
      <span>
        Rescate<span className="text-emerald-600">IA</span>
      </span>
    </div>
  );
}
