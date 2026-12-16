import { Defuddle } from "defuddle/node";
import { parseHTML } from "linkedom";

export class ExtractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractError";
  }
}

export type Extracted = {
  title: string;
  author: string;
  published: string;
  wordCount: number;
  markdown: string;
};

/** HTML에서 본문을 찾아 Markdown으로 바꾼다. 본문을 찾지 못하면 ExtractError. */
export async function extractMarkdown(
  html: string,
  url: string,
): Promise<Extracted> {
  let result;
  try {
    const { document } = parseHTML(html);
    result = await Defuddle(document as unknown as Document, url, {
      markdown: true,
    });
  } catch (error) {
    throw new ExtractError(String(error));
  }

  const markdown = (result.content ?? "").trim();
  if (markdown === "") throw new ExtractError("empty content");

  return {
    title: (result.title ?? "").trim(),
    author: (result.author ?? "").trim(),
    published: (result.published ?? "").trim(),
    wordCount: result.wordCount ?? 0,
    markdown,
  };
}
