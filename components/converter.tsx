"use client";

import { CircleAlertIcon, LinkIcon, RefreshCwIcon, XIcon } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import type { ConvertErrorCode, ConvertSuccess } from "@/app/api/convert/route";
import {
  ExportPanel,
  type PromptChoice,
} from "@/components/export-panel";
import { MarkdownView } from "@/components/markdown-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Field, FieldError } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { normalizeUrl } from "@/lib/url";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; doc: ConvertSuccess }
  | { kind: "error"; code: Exclude<ConvertErrorCode, "invalid_url"> };

const ERROR_COPY: Record<
  Exclude<ConvertErrorCode, "invalid_url">,
  { title: string; description: string; retry: boolean }
> = {
  fetch_failed: {
    title: "페이지를 불러오지 못했습니다",
    description:
      "사이트가 15초 안에 응답하지 않았거나 접근을 막았습니다. 주소를 확인하고 다시 시도해 주세요.",
    retry: true,
  },
  extract_failed: {
    title: "본문을 찾지 못했습니다",
    description:
      "로그인이 필요하거나 자바스크립트로 내용을 그리는 페이지는 변환되지 않을 수 있습니다.",
    retry: true,
  },
  blocked_url: {
    title: "변환할 수 없는 주소입니다",
    description: "보안을 위해 내부망·로컬 주소와 http, https가 아닌 주소는 불러오지 않습니다.",
    retry: false,
  },
};

const INVALID_URL_MESSAGE = "올바른 주소가 아닙니다. 예: https://example.com/article";

function formatPublished(value: string): string {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export function Converter() {
  const [input, setInput] = useState("");
  const [fieldError, setFieldError] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [promptChoice, setPromptChoice] = useState<PromptChoice>("none");
  const [customPrompt, setCustomPrompt] = useState("");
  // 가장 최근 요청만 화면에 반영하기 위한 번호. 지우기나 재요청 때 올린다.
  const requestId = useRef(0);

  const loading = status.kind === "loading";

  async function convert(raw: string) {
    const normalized = normalizeUrl(raw);
    if (!normalized.ok) {
      setFieldError(true);
      setStatus({ kind: "idle" });
      return;
    }
    setFieldError(false);
    setInput(normalized.url);
    setStatus({ kind: "loading" });
    const id = ++requestId.current;

    let next: Status;
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: normalized.url }),
      });
      const data = await res.json();
      if (res.ok) {
        next = { kind: "done", doc: data as ConvertSuccess };
      } else if (data?.error === "invalid_url") {
        if (id !== requestId.current) return;
        setFieldError(true);
        setStatus({ kind: "idle" });
        return;
      } else if (data?.error in ERROR_COPY) {
        next = { kind: "error", code: data.error };
      } else {
        next = { kind: "error", code: "fetch_failed" };
      }
    } catch {
      next = { kind: "error", code: "fetch_failed" };
    }
    if (id === requestId.current) setStatus(next);
  }

  function clearAll() {
    requestId.current++;
    setInput("");
    setFieldError(false);
    setStatus({ kind: "idle" });
    setPromptChoice("none");
    setCustomPrompt("");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (input.trim() !== "" && !loading) void convert(input);
  }

  const error = status.kind === "error" ? ERROR_COPY[status.code] : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance sm:text-[1.625rem]">
          웹 페이지를 Markdown으로 바꿔 LLM에 바로 넘기세요
        </h1>
        <p className="text-muted-foreground">
          URL을 붙여넣으면 광고와 메뉴를 걷어낸 본문만 남깁니다.
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <Field data-invalid={fieldError || undefined} className="flex-1">
            <InputGroup className="h-10">
              <InputGroupAddon>
                <LinkIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://example.com/article"
                aria-label="웹 페이지 URL"
                aria-invalid={fieldError}
                aria-describedby={fieldError ? "url-error" : undefined}
                readOnly={loading}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setFieldError(false);
                }}
              />
              {input !== "" && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label="지우기" onClick={clearAll}>
                    <XIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
            {fieldError && <FieldError id="url-error">{INVALID_URL_MESSAGE}</FieldError>}
          </Field>
          <Button type="submit" size="lg" className="h-10 px-4" disabled={input.trim() === "" || loading}>
            {loading && <Spinner data-icon="inline-start" aria-hidden />}
            {loading ? "변환 중" : "변환"}
          </Button>
        </div>
      </form>

      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{error.title}</AlertTitle>
          <AlertDescription>
            <p>{error.description}</p>
            {error.retry && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2.5 text-foreground"
                onClick={() => void convert(input)}
              >
                <RefreshCwIcon data-icon="inline-start" />
                다시 시도
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {loading && <LoadingResult />}

      {status.kind === "done" && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Result doc={status.doc} />
          <ExportPanel
            title={status.doc.title}
            markdown={status.doc.markdown}
            promptChoice={promptChoice}
            onPromptChoiceChange={setPromptChoice}
            customPrompt={customPrompt}
            onCustomPromptChange={setCustomPrompt}
          />
        </div>
      )}
    </div>
  );
}

function Result({ doc }: { doc: ConvertSuccess }) {
  const published = formatPublished(doc.published);
  return (
    <article aria-labelledby="doc-title">
    <Card>
      <CardHeader className="border-b">
        <p className="text-sm text-muted-foreground">{doc.site}</p>
        <h2 id="doc-title" className="font-heading text-xl leading-snug font-semibold text-balance">
          {doc.title}
        </h2>
        <p className="flex flex-wrap gap-x-1.5 text-sm text-muted-foreground">
          {doc.author && (
            <>
              <span data-slot="doc-author" className="font-medium text-foreground">
                {doc.author}
              </span>
              <span aria-hidden>·</span>
            </>
          )}
          {published && (
            <>
              <span>{published}</span>
              <span aria-hidden>·</span>
            </>
          )}
          <span>{doc.wordCount.toLocaleString("ko-KR")} 단어</span>
        </p>
      </CardHeader>
      <CardContent>
        <MarkdownView>{doc.markdown}</MarkdownView>
      </CardContent>
    </Card>
    </article>
  );
}

function LoadingResult() {
  return (
    <div
      aria-label="변환 결과 불러오는 중"
      aria-busy="true"
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <Card>
        <CardContent className="flex flex-col gap-2.5">
          <Skeleton className="h-3.5 w-[30%]" />
          <Skeleton className="h-6 w-[85%]" />
          <Skeleton className="h-3.5 w-[45%]" />
          <div className="h-3" />
          <Skeleton className="h-3.5" />
          <Skeleton className="h-3.5" />
          <Skeleton className="h-3.5 w-[70%]" />
        </CardContent>
      </Card>
      <Card className="max-lg:order-first">
        <CardContent className="flex flex-col gap-2.5">
          <Skeleton className="h-8" />
          <Skeleton className="h-20" />
        </CardContent>
      </Card>
    </div>
  );
}
