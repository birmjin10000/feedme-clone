import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import Home from "@/app/page";
import { Toaster } from "@/components/ui/toast";

test("첫 화면은 URL 입력란과 비활성화된 변환 버튼을 보여준다", () => {
  render(
    <Toaster>
      <Home />
    </Toaster>,
  );

  expect(
    screen.getByRole("heading", { level: 1, name: /Markdown으로 바꿔/ })
  ).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "웹 페이지 URL" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "변환" })).toBeDisabled();
});
