import type { Metadata } from "next";

import { SignUpForm } from "@/components/sign-up-form";

export const metadata: Metadata = { title: "가입하기 - Feedme" };

export default function SignUpPage() {
  return (
    <div className="mx-auto w-full max-w-sm pt-8">
      <SignUpForm />
    </div>
  );
}
