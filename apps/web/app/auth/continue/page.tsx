"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSignUp } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

export default function ContinueSignUpPage() {
  const { signUp, fetchStatus } = useSignUp();
  const router = useRouter();
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const result = await signUp.update({ firstName: String(form.get("firstName") ?? "").trim(), lastName: String(form.get("lastName") ?? "").trim() });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    if (signUp.status === "complete") {
      await signUp.finalize({ navigate: ({ decorateUrl }) => router.push(decorateUrl("/details")) });
    } else {
      setError(`More information is required: ${signUp.missingFields.join(", ") || "please review your account details"}.`);
    }
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-5 py-12"><section className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-sm sm:p-9"><Link href="/" className="text-sm font-bold text-[#172554]">SkillSync</Link><p className="mt-8 text-[10px] font-bold uppercase tracking-[0.16em] text-[#4F45E5]">One more step</p><h1 className="mt-2 text-2xl font-semibold text-[#172554]">Complete your account</h1><p className="mt-2 text-sm leading-6 text-[#64748B]">Add the details needed to finish setting up your SkillSync account.</p><form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-xs font-medium text-[#334155]">First name<input name="firstName" autoComplete="given-name" defaultValue={signUp.firstName ?? ""} required className="mt-2 h-11 w-full rounded-lg border border-[#D9E1EC] px-3.5 text-sm outline-none focus:border-[#818CF8]" /></label><label className="block text-xs font-medium text-[#334155]">Last name<input name="lastName" autoComplete="family-name" defaultValue={signUp.lastName ?? ""} required className="mt-2 h-11 w-full rounded-lg border border-[#D9E1EC] px-3.5 text-sm outline-none focus:border-[#818CF8]" /></label>{error && <p role="alert" className="text-xs leading-5 text-red-700">{error}</p>}<button disabled={fetchStatus === "fetching"} className="h-11 w-full rounded-lg bg-[#4F45E5] text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60">{fetchStatus === "fetching" ? "Saving…" : "Continue"}</button></form></section></main>;
}
