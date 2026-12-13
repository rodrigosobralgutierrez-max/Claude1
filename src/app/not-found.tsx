import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-bold text-emerald-600">404</p>
      <h1 className="text-lg font-semibold">Página no encontrada</h1>
      <Link href="/dashboard" className="text-sm font-medium text-emerald-700 hover:underline">Volver al panel</Link>
    </main>
  );
}
