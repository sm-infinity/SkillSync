"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSignIn, useSignUp } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

type AuthMode = "signIn" | "signUp" | "forgotPassword";

const inputClassName =
  "h-12 w-full rounded-lg border border-[#D9E1EC] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#818CF8] focus:ring-4 focus:ring-[#4F46E5]/10";

function requestedDestination(fallback: string) {
  const destination = new URLSearchParams(window.location.search).get("redirect_url");
  return destination?.startsWith("/") && !destination.startsWith("//") ? destination : fallback;
}

export default function SkillsyncAuthentication({
  initialMode = "signIn",
}: {
  initialMode?: "signIn" | "signUp";
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [signUpStep, setSignUpStep] = useState<1 | 2>(1);
  const [signUpDetails, setSignUpDetails] = useState({ name: "", email: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [newPasswordStep, setNewPasswordStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const { signIn, fetchStatus: signInFetchStatus } = useSignIn();
  const { signUp, fetchStatus: signUpFetchStatus } = useSignUp();
  const router = useRouter();

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    if (nextMode === "signUp") {
      setSignUpStep(1);
    }
    setStatus("");
    setVerificationPending(false);
    setNewPasswordStep(false);
  };

  const handleSignUpDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSignUpDetails({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
    });
    setSignUpStep(2);
    setStatus("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    if (
      mode === "signUp" &&
      formData.get("password") !== formData.get("confirmPassword")
    ) {
      setStatus("Those passwords don’t match. Check them and try again.");
      return;
    }

    const email = String(formData.get("email") ?? signUpDetails.email);
    setBusy(true);
    setStatus("");
    try {
      if (mode === "signUp" && verificationPending) {
        const result = await signUp.verifications.verifyEmailCode({ code: String(formData.get("code")) });
        if (result.error) throw result.error;
        if (signUp.status === "complete") {
          await signUp.finalize({ navigate: ({ decorateUrl }) => router.push(decorateUrl("/details")) });
        }
      } else if (mode === "signIn" && verificationPending) {
        const result = await signIn.mfa.verifyEmailCode({ code: String(formData.get("code")) });
        if (result.error) throw result.error;
        if (signIn.status === "complete") await signIn.finalize({ navigate: ({ decorateUrl }) => router.push(decorateUrl(requestedDestination("/dashboard"))) });
      } else if (mode === "signUp" && signUpStep === 2) {
        const { error } = await signUp.password({ emailAddress: signUpDetails.email, password: String(formData.get("password")), firstName: signUpDetails.name.split(" ")[0], lastName: signUpDetails.name.split(" ").slice(1).join(" ") });
        if (error) throw error;
        const sent = await signUp.verifications.sendEmailCode();
        if (sent.error) throw sent.error;
        setVerificationPending(true);
        setStatus("Check your email for a verification code.");
      } else if (mode === "signIn") {
        const { error } = await signIn.password({ emailAddress: email, password: String(formData.get("password")) });
        if (error) throw error;
        if (signIn.status === "complete") {
          await signIn.finalize({ navigate: ({ session, decorateUrl }) => {
            const destination = session?.currentTask ? "/dashboard" : decorateUrl(requestedDestination("/dashboard"));
            if (destination.startsWith("http")) window.location.assign(destination);
            else router.push(destination);
          } });
        } else if (signIn.status === "needs_client_trust") {
          const factor = signIn.supportedSecondFactors.find((item) => item.strategy === "email_code");
          if (factor) { await signIn.mfa.sendEmailCode(); setVerificationPending(true); setStatus("Enter the verification code sent to your email."); }
          else setStatus("Your account requires an additional verification method. Use the secure sign-in portal to continue.");
        } else {
          setStatus("This sign-in needs another verification step. Check your account settings or contact support.");
        }
      } else {
        if (!verificationPending) {
          const result = await signIn.create({ identifier: email });
          if (result.error) throw result.error;
          const sent = await signIn.resetPasswordEmailCode.sendCode();
          if (sent.error) throw sent.error;
          setVerificationPending(true);
          setStatus("We sent a password reset code to your email.");
        } else if ((signIn.status as string) === "needs_new_password") {
          const result = await signIn.resetPasswordEmailCode.submitPassword({ password: String(formData.get("newPassword")), signOutOfOtherSessions: true });
          if (result.error) throw result.error;
          if ((signIn.status as string) === "complete") await signIn.finalize({ navigate: ({ decorateUrl }) => router.push(decorateUrl(requestedDestination("/dashboard"))) });
        } else {
          const result = await signIn.resetPasswordEmailCode.verifyCode({ code: String(formData.get("code")) });
          if (result.error) throw result.error;
          if ((signIn.status as string) === "needs_new_password") { setNewPasswordStep(true); setStatus("Choose a new password to finish resetting your account."); }
        }
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const modeTitle = {
    signIn: "Welcome back",
    signUp: "Create your account",
    forgotPassword: "Reset your password",
  }[mode];

  const modeDescription = {
    signIn: "Sign in to pick up where your career journey left off.",
    signUp:
      signUpStep === 1
        ? "First, tell us a little about yourself."
        : "Choose a password to secure your account.",
    forgotPassword: "Enter your email and we’ll help you get back in.",
  }[mode];

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.08),transparent_36rem)] bg-[#F5F7FB]">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#172554]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4F46E5] text-sm text-white shadow-[0_6px_18px_rgba(79,70,229,0.2)]">
            S
          </span>
          SkillSync
        </Link>
        <Link
          href="/"
          className="text-xs font-medium text-[#64748B] transition-colors hover:text-[#4F46E5]"
        >
          Back to home
        </Link>
      </header>

      <div className="mx-auto grid max-w-6xl items-stretch px-6 pb-10 pt-4 lg:min-h-[calc(100vh-80px)] lg:grid-cols-[0.88fr_1.12fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden rounded-l-3xl bg-[#172554] p-10 text-white lg:flex">
          <div className="absolute -right-28 -top-20 h-80 w-80 rounded-full bg-[#4F46E5]/25 blur-3xl" />
          <div className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-[#6366F1]/15 blur-3xl" />
          <div className="relative">
            <div className="mb-12 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sm font-bold ring-1 ring-white/15">
                S
              </span>
              <span className="text-sm font-semibold tracking-tight">
                SkillSync
              </span>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A5B4FC]">
              A clearer next step
            </p>
            <h1 className="mt-5 max-w-sm text-[36px] font-semibold leading-[1.08] tracking-tight">
              Make your next move with confidence.
            </h1>
            <p className="mt-5 max-w-sm text-sm leading-[1.7] text-[#CBD5E1]">
              Bring your resume, opportunities and interview practice together
              in one focused career workspace.
            </p>
          </div>

          <div className="relative space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 rounded-xl border border-white/10 bg-white/[0.06] p-4">
                <p className="text-sm font-semibold">One connected workspace</p>
                <p className="mt-2 text-[10px] leading-5 text-[#CBD5E1]">Profile, resume insights, opportunities and interview practice stay connected to your career goals.</p>
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#202D3D]/70 p-4">
              <p className="text-xs leading-[1.6] text-[#E2E8F0]">
                Resume insights, relevant roles and interview practice—together
                in one place.
              </p>
            </div>
          </div>
        </aside>

        <section className="flex items-center justify-center rounded-3xl border border-[#E2E8F0] bg-white px-6 py-10 shadow-[0_24px_70px_rgba(15,23,42,0.08)] lg:rounded-l-none lg:px-14">
          <div className="w-full max-w-md">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                {mode === "signIn"
                  ? "Your career workspace"
                  : mode === "signUp"
                    ? "Start with SkillSync"
                    : "Account assistance"}
              </p>
              <h2 className="mt-3 text-[30px] font-semibold tracking-tight text-[#172554]">
                {modeTitle}
              </h2>
              <p className="mt-2 text-[13px] leading-[1.6] text-[#64748B]">
                {modeDescription}
              </p>
            </div>

            {mode !== "forgotPassword" && !verificationPending && (
              <div
                aria-label="Authentication mode"
                className="mt-7 grid grid-cols-2 rounded-lg bg-[#F1F5F9] p-1"
              >
                <button
                  type="button"
                  aria-pressed={mode === "signIn"}
                  onClick={() => changeMode("signIn")}
                  className={`h-10 rounded-md text-xs font-semibold transition ${
                    mode === "signIn"
                      ? "bg-white text-[#172554] shadow-sm"
                      : "text-[#64748B] hover:text-[#172554]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "signUp"}
                  onClick={() => changeMode("signUp")}
                  className={`h-10 rounded-md text-xs font-semibold transition ${
                    mode === "signUp"
                      ? "bg-white text-[#172554] shadow-sm"
                      : "text-[#64748B] hover:text-[#172554]"
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            {mode === "signUp" && !verificationPending && (
              <div className="mt-6 flex items-center gap-3">
                {[1, 2].map((step) => (
                  <div
                    key={step}
                    className={`flex items-center gap-2 text-[10px] font-semibold ${
                      signUpStep === step ? "text-[#4F46E5]" : "text-[#94A3B8]"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        signUpStep === step
                          ? "bg-[#4F46E5] text-white"
                          : "bg-[#EEF2F7] text-[#64748B]"
                      }`}
                    >
                      {step}
                    </span>
                    {step === 1 ? "Your details" : "Secure your account"}
                  </div>
                ))}
              </div>
            )}

            <form
              className="mt-6 space-y-5"
              onSubmit={
                mode === "signUp" && signUpStep === 1
                  ? handleSignUpDetails
                  : handleSubmit
              }
            >
              {mode === "signUp" && signUpStep === 1 && !verificationPending && (
                <>
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-medium text-[#334155]"
                      htmlFor="full-name"
                    >
                      Full name
                    </label>
                    <input
                      autoComplete="name"
                      className={inputClassName}
                      defaultValue={signUpDetails.name}
                      id="full-name"
                      name="name"
                      placeholder="Your name"
                      required
                    />
                  </div>
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-medium text-[#334155]"
                      htmlFor="email"
                    >
                      Email address
                    </label>
                    <input
                      autoComplete="email"
                      className={inputClassName}
                      defaultValue={signUpDetails.email}
                      id="email"
                      name="email"
                      placeholder="you@example.com"
                      required
                      type="email"
                    />
                  </div>
                </>
              )}

              {mode === "signUp" && signUpStep === 2 && !verificationPending && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div>
                    <p className="text-[10px] font-medium text-[#64748B]">
                      Creating account for
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#172554]">
                      {signUpDetails.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSignUpStep(1)}
                    className="text-[11px] font-semibold text-[#4F46E5] hover:text-[#3730A3]"
                  >
                    Edit
                  </button>
                </div>
              )}

              {mode !== "signUp" && !verificationPending && (
                <div>
                  <label
                    className="mb-1.5 block text-xs font-medium text-[#334155]"
                    htmlFor="email"
                  >
                    Email address
                  </label>
                  <input
                    autoComplete="email"
                    className={inputClassName}
                    id="email"
                    name="email"
                    placeholder="you@example.com"
                    required
                    type="email"
                  />
                </div>
              )}

              {verificationPending && !newPasswordStep && (
                <div><label className="mb-1.5 block text-xs font-medium text-[#334155]" htmlFor="verification-code">Email verification code</label><input autoComplete="one-time-code" className={inputClassName} id="verification-code" name="code" inputMode="numeric" required /></div>
              )}

              {mode === "forgotPassword" && newPasswordStep && <div><label className="mb-1.5 block text-xs font-medium text-[#334155]" htmlFor="new-password">New password</label><input autoComplete="new-password" className={inputClassName} id="new-password" name="newPassword" minLength={8} type="password" required /></div>}

              {mode !== "forgotPassword" && !verificationPending &&
                (mode !== "signUp" || signUpStep === 2) && (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label
                          className="text-xs font-medium text-[#334155]"
                          htmlFor="password"
                        >
                          Password
                        </label>
                        {mode === "signIn" && (
                          <button
                            type="button"
                            onClick={() => changeMode("forgotPassword")}
                            className="text-[11px] font-medium text-[#4F46E5] hover:text-[#3730A3]"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          autoComplete={
                            mode === "signUp"
                              ? "new-password"
                              : "current-password"
                          }
                          className={`${inputClassName} pr-16`}
                          id="password"
                          minLength={8}
                          name="password"
                          placeholder="At least 8 characters"
                          required
                          type={showPassword ? "text" : "password"}
                        />
                        <button
                          type="button"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          aria-pressed={showPassword}
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-3 text-[11px] font-medium text-[#64748B] hover:text-[#172554]"
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    {mode === "signUp" && signUpStep === 2 && (
                      <div>
                        <label
                          className="mb-1.5 block text-xs font-medium text-[#334155]"
                          htmlFor="confirm-password"
                        >
                          Confirm password
                        </label>
                        <input
                          autoComplete="new-password"
                          className={inputClassName}
                          id="confirm-password"
                          minLength={8}
                          name="confirmPassword"
                          placeholder="Re-enter your password"
                          required
                          type="password"
                        />
                      </div>
                    )}
                  </>
                )}

              {mode === "signIn" && (
                <label className="flex items-center gap-2 text-[11px] text-[#64748B]">
                  <input
                    className="h-4 w-4 rounded border-[#CBD5E1] accent-[#4F46E5]"
                    name="remember"
                    type="checkbox"
                  />
                  Remember me
                </label>
              )}

              {mode === "signUp" && signUpStep === 2 && (
                <label className="flex items-start gap-2 text-[11px] leading-[1.5] text-[#64748B]">
                  <input
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#4F46E5]"
                    name="terms"
                    required
                    type="checkbox"
                  />
                  <span>
                    I agree to the Terms of Service and Privacy Policy.
                  </span>
                </label>
              )}

              <button
                className="h-12 w-full rounded-lg bg-[#4F46E5] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(79,70,229,0.2)] transition hover:bg-[#4338CA]"
                disabled={busy || signInFetchStatus === "fetching" || signUpFetchStatus === "fetching"}
                type="submit"
              >
                {busy ? "Please wait…" : verificationPending && !newPasswordStep ? (mode === "forgotPassword" ? "Verify reset code" : "Verify code") : newPasswordStep ? "Set new password" : mode === "signIn"
                  ? "Sign in"
                  : mode === "signUp"
                    ? signUpStep === 1
                      ? "Continue"
                      : "Create account"
                    : "Send reset link"}
              </button>
            </form>

            {status && (
              <p
                className="mt-4 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2.5 text-xs leading-[1.5] text-[#1E40AF]"
                role="status"
              >
                {status}
              </p>
            )}

            {mode !== "forgotPassword" &&
            (mode !== "signUp" || signUpStep === 1) ? (
              <>
                <div className="my-4 flex items-center gap-3 text-[10px] text-[#94A3B8]">
                  <span className="h-px flex-1 bg-[#E2E8F0]" />
                  OR CONTINUE WITH
                  <span className="h-px flex-1 bg-[#E2E8F0]" />
                </div>
                <button
                  onClick={async () => {
                    const { error } = await signIn.sso({ strategy: "oauth_google", redirectCallbackUrl: "/sso-callback", redirectUrl: "/dashboard" });
                    if (error) setStatus(error.message);
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[#D9E1EC] bg-white text-xs font-semibold text-[#334155] transition hover:bg-[#F8FAFC]"
                  type="button"
                >
                  <Image
                    src="/logos/google-g-logo.png"
                    alt=""
                    width={20}
                    height={20}
                    className="h-5 w-5"
                  />
                  Continue with Google
                </button>
                <p className="mt-5 text-center text-xs text-[#64748B]">
                  {mode === "signIn"
                    ? "New to SkillSync?"
                    : "Already have an account?"}{" "}
                  <button
                    className="font-semibold text-[#4F46E5] hover:text-[#3730A3]"
                    onClick={() =>
                      changeMode(mode === "signIn" ? "signUp" : "signIn")
                    }
                    type="button"
                  >
                    {mode === "signIn" ? "Create an account" : "Sign in"}
                  </button>
                </p>
              </>
            ) : (
              <button
                className="mt-6 w-full text-center text-xs font-semibold text-[#4F46E5] hover:text-[#3730A3]"
                onClick={() => changeMode("signIn")}
                type="button"
              >
                Back to sign in
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
