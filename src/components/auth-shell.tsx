import { LogoMark } from "@/components/logo";

/** Spoločný rám pre prihlásenie a obnovu hesla: vľavo lešenie so sloganom, vpravo formulár. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.6fr_1fr]">
      <div className="relative hidden overflow-hidden border-r-2 border-ink-950 lg:block">
        <svg
          viewBox="0 0 900 900"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full text-ink-200"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
        >
          <path d="M40 0V900M250 0V900M460 0V900M670 0V900M860 0V900" />
          <path d="M0 120H900M0 330H900M0 540H900M0 750H900" />
          <path d="M40 330L250 120M460 540L670 330M250 750L460 540M670 330L880 120" />
        </svg>
        <p className="display absolute bottom-12 left-12 text-[clamp(4rem,9vw,11rem)] text-ink-950">
          <span className="bg-background">Postavené</span>
          <br />
          <span className="bg-background">na</span>
          <br />
          <span className="bg-background text-brand-500">poriadku.</span>
        </p>
      </div>
      <div className="flex flex-col justify-center gap-6 px-6 py-12 sm:px-16">
        <div className="mx-auto w-full max-w-sm space-y-6 [&_h1]:text-[clamp(2.5rem,4vw,3.75rem)]!">
          <LogoMark size={88} />
          {children}
        </div>
      </div>
    </div>
  );
}
