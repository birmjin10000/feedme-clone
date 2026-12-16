"use client";

import { ExternalLinkIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ArticleResult } from "@/components/article-result";
import { ExportPanel, type PromptChoice } from "@/components/export-panel";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  deleteSavedArticle,
  formatSavedDate,
  type SavedArticle,
} from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/client";

export function SavedArticleView({ article }: { article: SavedArticle }) {
  const router = useRouter();
  const [promptChoice, setPromptChoice] = useState<PromptChoice>("none");
  const [customPrompt, setCustomPrompt] = useState("");
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    const result = await deleteSavedArticle(createClient(), article.id);
    if (!result.ok) {
      setDeleting(false);
      toast.add({
        type: "error",
        title: "삭제하지 못했습니다",
        description: "잠시 뒤 다시 시도해 주세요.",
      });
      return;
    }
    setOpen(false);
    router.push("/saved");
    // 서버에서 그린 목록이 지운 글을 빼고 다시 그려지도록 한다.
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {formatSavedDate(article.savedAt)}에 저장했습니다. 원문이 바뀌어도 저장한 내용은 그대로입니다.
        </p>
        <div className="flex items-center gap-1">
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "ghost" })}
          >
            <ExternalLinkIcon data-icon="inline-start" />
            원문 보기
          </a>
          <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger render={<Button variant="outline" />}>
              <Trash2Icon data-icon="inline-start" />
              삭제
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>저장한 글을 삭제할까요?</AlertDialogTitle>
                <AlertDialogDescription>
                  삭제하면 목록에서 사라지며 복구할 수 없습니다.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>취소</AlertDialogCancel>
                <Button variant="destructive" disabled={deleting} onClick={() => void remove()}>
                  삭제
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ArticleResult doc={article} />
        <ExportPanel
          title={article.title}
          markdown={article.markdown}
          promptChoice={promptChoice}
          onPromptChoiceChange={setPromptChoice}
          customPrompt={customPrompt}
          onCustomPromptChange={setCustomPrompt}
        />
      </div>
    </div>
  );
}
