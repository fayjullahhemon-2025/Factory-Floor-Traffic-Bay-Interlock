import { Suspense } from "react";
import { OperatorConsole } from "@/components/console/OperatorConsole";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 font-mono text-xs text-slate-400">
          Initializing Factory Floor Operator Console...
        </div>
      }
    >
      <OperatorConsole />
    </Suspense>
  );
}
