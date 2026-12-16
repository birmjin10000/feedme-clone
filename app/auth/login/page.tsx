import type { Metadata } from "next";

import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "로그인 - Feedme" };

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-sm pt-8">
      <LoginForm />
    </div>
  );
}
