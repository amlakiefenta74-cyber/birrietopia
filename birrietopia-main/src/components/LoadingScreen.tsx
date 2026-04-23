import { LoaderCircle } from 'lucide-react';

export function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-background px-5 py-10">
        <div className="rounded-[28px] bg-primary px-5 py-6 text-primary-foreground shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15">
              <span className="text-xl font-bold">ቢ</span>
            </div>
            <div>
              <p className="text-sm text-primary-foreground/75">Birrietopia</p>
              <p className="text-lg font-semibold">Loading workspace</p>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2 text-sm text-primary-foreground/80">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            <span>Preparing your offline dashboard...</span>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <div className="h-24 rounded-3xl bg-card shadow-sm ring-1 ring-border/70 animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-28 rounded-3xl bg-card shadow-sm ring-1 ring-border/70 animate-pulse" />
            <div className="h-28 rounded-3xl bg-card shadow-sm ring-1 ring-border/70 animate-pulse" />
          </div>
          <div className="h-44 rounded-3xl bg-card shadow-sm ring-1 ring-border/70 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
