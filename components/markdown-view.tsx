import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

// 문서 제목이 h2이므로 본문 제목은 h3부터 시작한다.
const heading = (Tag: "h3" | "h4" | "h5", className: string): Components["h1"] =>
  function Heading({ node, ...props }) {
    void node;
    return <Tag className={cn("font-heading font-semibold", className)} {...props} />;
  };

const components: Components = {
  h1: heading("h3", "mt-7 mb-2 text-lg"),
  h2: heading("h3", "mt-7 mb-2 text-lg"),
  h3: heading("h4", "mt-5 mb-1.5 text-base"),
  h4: heading("h5", "mt-4 mb-1 text-base"),
  h5: heading("h5", "mt-4 mb-1 text-sm"),
  h6: heading("h5", "mt-4 mb-1 text-sm"),
  a: ({ node, ...props }) => {
    void node;
    return (
      <a
        className="text-foreground underline underline-offset-4"
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      />
    );
  },
  ul: ({ node, ...props }) => {
    void node;
    return <ul className="my-3 flex list-disc flex-col gap-1 pl-6" {...props} />;
  },
  ol: ({ node, ...props }) => {
    void node;
    return <ol className="my-3 flex list-decimal flex-col gap-1 pl-6" {...props} />;
  },
  blockquote: ({ node, ...props }) => {
    void node;
    return (
      <blockquote
        className="my-3 border-l-2 border-border pl-4 text-muted-foreground"
        {...props}
      />
    );
  },
  pre: ({ node, ...props }) => {
    void node;
    return (
      <pre
        className="my-3 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-[0.8125rem] leading-relaxed [&_code]:bg-transparent [&_code]:p-0"
        {...props}
      />
    );
  },
  code: ({ node, ...props }) => {
    void node;
    return (
      <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.88em]" {...props} />
    );
  },
  table: ({ node, ...props }) => {
    void node;
    return (
      <div className="my-3 overflow-x-auto">
        <table className="w-full border-collapse text-sm" {...props} />
      </div>
    );
  },
  th: ({ node, ...props }) => {
    void node;
    return <th className="border border-border px-3 py-1.5 text-left font-medium" {...props} />;
  },
  td: ({ node, ...props }) => {
    void node;
    return <td className="border border-border px-3 py-1.5" {...props} />;
  },
  hr: () => <hr className="my-6 border-border" />,
  img: ({ node, alt, ...props }) => {
    void node;
    // 외부 페이지의 임의 이미지라 next/image의 도메인 설정을 쓸 수 없다.
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt ?? ""} className="my-3 h-auto max-w-full rounded-lg" loading="lazy" {...props} />;
  },
};

export function MarkdownView({ children }: { children: string }) {
  return (
    <div className="text-[0.9375rem] leading-7 wrap-anywhere [&>:first-child]:mt-0 [&_p]:my-3">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
