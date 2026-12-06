"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

export default function SsoCallbackPage() {
  const router = useRouter();
  return <HandleSSOCallback navigateToApp={({ decorateUrl }) => router.push(decorateUrl("/dashboard"))} navigateToSignIn={() => router.push("/auth")} navigateToSignUp={() => router.push("/auth/continue")} />;
}
