import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ThemeToggle } from "@/components/theme-toggle";

function mockSystemDark(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({ matches, addEventListener() {}, removeEventListener() {} }),
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});
afterEach(() => vi.unstubAllGlobals());

test("라이트에서 누르면 다크로 바뀌고 선택을 브라우저에 기억한다 (인수 기준 11)", async () => {
  mockSystemDark(false);
  render(<ThemeToggle />);

  fireEvent.click(screen.getByRole("button", { name: "다크 모드로 전환" }));

  expect(document.documentElement).toHaveClass("dark");
  expect(localStorage.getItem("theme")).toBe("dark");
  expect(await screen.findByRole("button", { name: "라이트 모드로 전환" })).toBeInTheDocument();
});

test("다크에서 누르면 라이트로 돌아간다 (인수 기준 11)", () => {
  mockSystemDark(false);
  document.documentElement.classList.add("dark");
  render(<ThemeToggle />);

  fireEvent.click(screen.getByRole("button", { name: "라이트 모드로 전환" }));

  expect(document.documentElement).not.toHaveClass("dark");
  expect(localStorage.getItem("theme")).toBe("light");
});
