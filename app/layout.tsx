import type { Metadata } from "next";
import { FileTextIcon } from "lucide-react";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { ThemeToggle } from "@/components/theme-toggle";
import { Toaster } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Feedme - 웹 페이지를 Markdown으로",
  description:
    "URL을 붙여넣으면 본문만 Markdown으로 추출해 복사, 다운로드하거나 ChatGPT·Claude로 바로 넘길 수 있습니다.",
};

// 첫 페인트 전에 저장된 선택(없으면 운영체제 설정)으로 다크 클래스를 정해 깜빡임을 막는다.
const THEME_INIT = `try{var t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", inter.variable)}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-full flex flex-col break-keep">
        <Toaster>
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-4 sm:px-6">
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[0.9375rem] font-semibold">
                <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
                  <FileTextIcon className="size-4" aria-hidden />
                </span>
                Feedme
              </div>
              <ThemeToggle />
            </header>
            <main className="flex flex-1 flex-col pb-16">{children}</main>
          </div>
        </Toaster>
      </body>
    </html>
  );
}
