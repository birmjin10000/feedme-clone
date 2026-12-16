"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

type Props = {
  userId: string;
  email: string;
  initialDisplayName: string;
};

export function ProfileForm({ userId, email, initialDisplayName }: Props) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);

    // 본인 행만 수정할 수 있다는 보장은 RLS가 한다. 여기서 id를 거는 것은 대상을 분명히 하기 위해서다.
    const { error } = await createClient()
      .from("profiles")
      .update({ display_name: displayName.trim() || null })
      .eq("id", userId);

    setPending(false);
    if (error) {
      setError("저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>프로필</CardTitle>
        <CardDescription>표시 이름을 바꿀 수 있습니다.</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="email">이메일</FieldLabel>
              <Input id="email" type="email" value={email} readOnly disabled />
              <FieldDescription>이메일은 바꿀 수 없습니다.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="display-name">표시 이름</FieldLabel>
              <Input
                id="display-name"
                type="text"
                maxLength={50}
                value={displayName}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  setSaved(false);
                }}
              />
            </Field>
            {error && <FieldError>{error}</FieldError>}
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "저장 중…" : "저장"}
          </Button>
          {saved && (
            <p role="status" className="text-sm text-muted-foreground">
              저장했습니다.
            </p>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}
