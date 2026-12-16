"use client";

import {
  ClipboardIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { markdownFilename } from "@/lib/filename";
import { planOpen, SERVICES, type Service } from "@/lib/llm-link";

export type PromptChoice = "none" | "summarize" | "translate" | "explain" | "custom";

export const PROMPT_PRESETS: Record<Exclude<PromptChoice, "none" | "custom">, string> = {
  summarize: "요약해줘",
  translate: "한국어로 번역해줘",
  explain: "쉽게 설명해줘",
};

export function resolvePrompt(choice: PromptChoice, custom: string): string {
  if (choice === "none") return "";
  if (choice === "custom") return custom.trim();
  return PROMPT_PRESETS[choice];
}

type ExportPanelProps = {
  title: string;
  markdown: string;
  promptChoice: PromptChoice;
  onPromptChoiceChange: (choice: PromptChoice) => void;
  customPrompt: string;
  onCustomPromptChange: (value: string) => void;
};

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function notifyCopyFailed() {
  toast.add({
    type: "error",
    title: "클립보드에 복사하지 못했습니다",
    description: "브라우저의 클립보드 권한을 확인해 주세요.",
  });
}

export function ExportPanel({
  title,
  markdown,
  promptChoice,
  onPromptChoiceChange,
  customPrompt,
  onCustomPromptChange,
}: ExportPanelProps) {
  async function copy() {
    if (await copyToClipboard(markdown)) {
      toast.add({ type: "success", title: "Markdown을 복사했습니다" });
    } else {
      notifyCopyFailed();
    }
  }

  function download() {
    const name = markdownFilename(title);
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: name });
    link.click();
    URL.revokeObjectURL(url);
    toast.add({ type: "success", title: "파일을 내려받았습니다", description: name });
  }

  async function openIn(service: Service) {
    const prompt = resolvePrompt(promptChoice, customPrompt);
    const plan = planOpen(service, prompt, markdown);
    const { label } = SERVICES[service];

    // 클릭 직후 동기적으로 열어야 팝업 차단에 걸리지 않는다. 클립보드 복사는 그 뒤에 기다린다.
    window.open(plan.href, "_blank", "noopener,noreferrer");

    if (plan.kind === "url") {
      toast.add({
        type: "info",
        title: `${label}를 새 탭에서 열었습니다`,
        description: prompt ? `프롬프트 "${prompt}"를 붙여 보냈습니다.` : "본문만 보냈습니다.",
      });
      return;
    }

    if (await copyToClipboard(plan.text)) {
      const pasteKey = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘V" : "Ctrl+V";
      toast.add({
        type: "info",
        title: "본문이 길어 클립보드에 복사했습니다",
        description: `새 탭에서 연 ${label} 입력창에 붙여넣기(${pasteKey}) 하세요.`,
        timeout: 7000,
      });
    } else {
      notifyCopyFailed();
    }
  }

  return (
    <aside aria-label="내보내기" className="max-lg:order-first lg:sticky lg:top-6">
    <Card>
      <CardHeader>
        <CardTitle>Markdown 내보내기</CardTitle>
        <CardDescription>본문만 복사하거나 파일로 저장합니다.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="flex-1" onClick={copy}>
            <CopyIcon data-icon="inline-start" />
            복사
          </Button>
          <Button variant="outline" className="flex-1" onClick={download}>
            <DownloadIcon data-icon="inline-start" />
            .md 다운로드
          </Button>
        </div>

        <Separator />

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 id="prompt-label" className="text-sm font-medium">
              LLM으로 보내기
            </h3>
            <p className="text-sm text-muted-foreground">앞에 붙일 프롬프트</p>
          </div>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={1}
            className="flex-wrap"
            aria-labelledby="prompt-label"
            value={[promptChoice]}
            onValueChange={(next) => {
              // 이미 고른 항목을 다시 눌러도 선택이 풀리지 않게 한다.
              if (next.length > 0) onPromptChoiceChange(next[next.length - 1] as PromptChoice);
            }}
          >
            <PromptItem value="none">없음</PromptItem>
            <PromptItem value="summarize">{PROMPT_PRESETS.summarize}</PromptItem>
            <PromptItem value="translate">{PROMPT_PRESETS.translate}</PromptItem>
            <PromptItem value="explain">{PROMPT_PRESETS.explain}</PromptItem>
            <PromptItem value="custom">직접 입력</PromptItem>
          </ToggleGroup>

          {promptChoice === "custom" && (
            <div className="flex flex-col gap-1.5">
              <Input
                autoFocus
                value={customPrompt}
                onChange={(e) => onCustomPromptChange(e.target.value)}
                placeholder="예: 핵심 주장 3가지와 반론을 정리해줘"
                aria-label="직접 입력한 프롬프트"
              />
              <p className="text-xs text-muted-foreground">이번 한 번만 쓰고 저장하지 않습니다.</p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button onClick={() => openIn("chatgpt")}>
              <ExternalLinkIcon data-icon="inline-start" />
              ChatGPT로 열기
            </Button>
            <Button onClick={() => openIn("claude")}>
              <ExternalLinkIcon data-icon="inline-start" />
              Claude로 열기
            </Button>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <ClipboardIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            본문이 길면 클립보드에 복사하고 서비스를 엽니다. 입력창에 붙여넣기 하세요.
          </p>
        </div>
      </CardContent>
    </Card>
    </aside>
  );
}

function PromptItem({ value, children }: { value: PromptChoice; children: React.ReactNode }) {
  return (
    <ToggleGroupItem
      value={value}
      className="aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90"
    >
      {children}
    </ToggleGroupItem>
  );
}
