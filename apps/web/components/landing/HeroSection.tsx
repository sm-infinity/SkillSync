import Link from "next/link";

export default function HeroSection() {
  return (
    <main className="mx-auto flex max-w-7xl items-center px-8 py-10">
      <div className="grid w-full items-center gap-6 xl:grid-cols-[minmax(0,560px)_minmax(560px,610px)] xl:justify-between">
        <div className="relative flex flex-col items-start gap-6 rounded-xl">
          <div className="flex items-center gap-2 rounded-full border border-[#C7D2FE] bg-[#EEF2FF]/80 px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F46E5] shadow-[0_0_0_4px_rgba(79,70,229,0.08)]" />
            <p className="text-[10px] font-semibold leading-[1.45em] text-[#4F46E5]">
              CAREER INTELLIGENCE, BUILT AROUND YOU
            </p>
          </div>
          <p className="max-w-140 text-[clamp(46px,5vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#172554]">
            Your Career Journey,
            <span className="block text-[#4F46E5]">Powered by AI.</span>
          </p>
          <p className="max-w-130 text-[17px] leading-[1.7] text-[#475569]">
            Analyze your resume, discover jobs that match your skills, and
            practice real-world interviews with your personal AI interviewer.
          </p>
          <div className="flex items-start gap-3">
            <Link href="/auth?mode=signUp">
              <button className="h-12 rounded-lg bg-[#4F46E5] px-6 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(79,70,229,0.22)] transition-all hover:-translate-y-0.5 hover:bg-[#4338CA]">
              Get Started Free
            </button>
            </Link>
            <Link href={"/dashboard"}>
              <button className="h-12 rounded-lg border border-[#D9E1EC] bg-white px-6 text-sm font-semibold text-[#0F172A] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C7D2FE]">
              Explore Features
            </button>
            </Link>
          </div>
          <p className="text-[11px] leading-[1.45em] text-[#64748B]">
            Designed for students, fresh graduates and early-career talent.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3.5 rounded-3xl border border-white bg-white/95 p-5 shadow-[0_30px_80px_rgba(30,41,59,0.12)] ring-1 ring-slate-200/60">
          <div className="flex items-start justify-between">
            <p className="text-[13px] font-semibold leading-[1.45em] text-[#0F172A]">
              Career overview
            </p>
            <div className="rounded-md bg-[#EEF2FF] px-2.5 py-1.5">
              <p className="text-[10px] font-semibold leading-[1.45em] text-[#4F46E5]">
                Illustrative preview
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-3">
              <p className="text-[10px] font-medium leading-[1.45em] text-[#475569]">
                Sample resume score
              </p>
              <p className="text-[22px] font-semibold leading-[1.45em] text-[#172554]">
                78 &#x2F; 100
              </p>
              <p className="text-[10px] font-medium leading-[1.45em] text-[#16A34A]">
                ↑ 6 since last review
              </p>
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-3">
              <p className="text-[10px] font-medium leading-[1.45em] text-[#475569]">
                Sample skill match
              </p>
              <p className="text-[22px] font-semibold leading-[1.45em] text-[#172554]">
                82%
              </p>
              <p className="text-[10px] font-medium leading-[1.45em] text-[#16A34A]">
                Strong alignment
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3">
            <p className="text-[9px] font-semibold leading-[1.45em] text-[#6366F1]">
              AI INSIGHT
            </p>
            <p className="text-xs font-medium leading-[1.45em] text-[#0F172A]">
              Your Python projects align with four high-fit entry-level roles.
            </p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold leading-[1.45em] text-[#0F172A]">
                Atlassian · Software Engineer
              </p>
              <p className="text-[10px] leading-[1.45em] text-[#475569]">
                Bengaluru · Hybrid · Entry level
              </p>
            </div>
            <div className="w-fit rounded-md bg-[#EEF2FF] px-2.5 py-1.5">
              <p className="text-[10px] font-semibold leading-[1.45em] text-[#4F46E5]">
                91% MATCH
              </p>
            </div>
            <p className="text-[10px] leading-[1.45em] text-[#475569]">
              Python · React · SQL
            </p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl bg-white px-3 py-2.5">
            <div className="flex items-start justify-between">
              <p className="text-[11px] font-medium leading-[1.45em] text-[#475569]">
                Interview readiness
              </p>
              <p className="text-xs font-semibold leading-[1.45em] text-[#4F46E5]">
                68%
              </p>
            </div>
            <div className="h-2 w-full rounded-full bg-[#E0E7FF]">
              <div className="h-2 w-[68%] rounded-full bg-[#4F46E5]"></div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
