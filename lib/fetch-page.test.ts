// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { FetchError, fetchPage } from "@/lib/fetch-page";

const ARTICLE = "<html><body><p>안녕하세요</p></body></html>";

let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    const path = req.url ?? "/";
    if (path === "/ok") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(ARTICLE);
    } else if (path === "/redirect") {
      res.writeHead(302, { location: "/ok" });
      res.end();
    } else if (path === "/loop") {
      res.writeHead(302, { location: "/loop" });
      res.end();
    } else if (path === "/to-private") {
      res.writeHead(302, { location: "http://10.0.0.5/secret" });
      res.end();
    } else if (path === "/to-ftp") {
      res.writeHead(302, { location: "ftp://example.com/x" });
      res.end();
    } else if (path === "/missing") {
      res.writeHead(404, { "content-type": "text/html" });
      res.end("nope");
    } else if (path === "/json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{}");
    } else if (path === "/big") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("x".repeat(5000));
    } else if (path === "/euc-kr") {
      res.writeHead(200, { "content-type": "text/html; charset=euc-kr" });
      // "가" 의 EUC-KR 바이트
      res.end(Buffer.from([0xb0, 0xa1]));
    } else if (path === "/hang") {
      // 응답하지 않는다.
    } else {
      res.writeHead(500);
      res.end();
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

// 테스트 서버가 루프백에 있으므로, 루프백만 허용하는 판정을 주입한다.
const allowLoopback = { isAddressBlocked: (ip: string) => ip !== "127.0.0.1" };

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof FetchError ? error.code : `other:${String(error)}`;
  }
  return "resolved";
}

describe("fetchPage", () => {
  test("HTML 본문과 최종 주소를 돌려준다", async () => {
    const page = await fetchPage(`${base}/ok`, allowLoopback);
    expect(page).toEqual({ html: ARTICLE, finalUrl: `${base}/ok` });
  });

  test("리디렉션을 따라간다", async () => {
    const page = await fetchPage(`${base}/redirect`, allowLoopback);
    expect(page.html).toBe(ARTICLE);
    expect(page.finalUrl).toBe(`${base}/ok`);
  });

  test("기본 설정에서는 루프백 서버를 받아오지 않고 거부한다 (인수 기준 10)", async () => {
    expect(await codeOf(fetchPage(`${base}/ok`))).toBe("blocked");
  });

  test("localhost 이름도 연결하기 전에 거부한다 (인수 기준 10)", async () => {
    const port = new URL(base).port;
    expect(await codeOf(fetchPage(`http://localhost:${port}/ok`))).toBe("blocked");
  });

  test.each([
    "ftp://example.com/file",
    "file:///etc/passwd",
    "javascript:alert(1)",
  ])("http·https가 아닌 주소 %s 는 거부한다 (인수 기준 10)", async (url) => {
    expect(await codeOf(fetchPage(url))).toBe("blocked");
  });

  test.each(["http://10.0.0.1/", "http://192.168.0.12:8080/admin", "http://[::1]/", "http://2130706433/"])(
    "사설·루프백 IP 주소 %s 는 거부한다 (인수 기준 10)",
    async (url) => {
      expect(await codeOf(fetchPage(url))).toBe("blocked");
    },
  );

  test("공개 주소에서 사설 주소로 리디렉션되면 따라가지 않고 거부한다 (인수 기준 10)", async () => {
    expect(await codeOf(fetchPage(`${base}/to-private`, allowLoopback))).toBe("blocked");
  });

  test("http·https가 아닌 주소로 리디렉션되면 거부한다 (인수 기준 10)", async () => {
    expect(await codeOf(fetchPage(`${base}/to-ftp`, allowLoopback))).toBe("blocked");
  });

  test("리디렉션이 끝없이 이어지면 실패로 본다", async () => {
    expect(await codeOf(fetchPage(`${base}/loop`, allowLoopback))).toBe("fetch_failed");
  });

  test("4xx 응답은 받아오기 실패다 (인수 기준 9)", async () => {
    expect(await codeOf(fetchPage(`${base}/missing`, allowLoopback))).toBe("fetch_failed");
  });

  test("HTML이 아닌 응답은 본문을 읽지 않고 not_html로 알린다", async () => {
    expect(await codeOf(fetchPage(`${base}/json`, allowLoopback))).toBe("not_html");
  });

  test("응답이 제한시간 안에 오지 않으면 실패로 본다 (인수 기준 9)", async () => {
    expect(
      await codeOf(fetchPage(`${base}/hang`, { ...allowLoopback, timeoutMs: 150 })),
    ).toBe("fetch_failed");
  });

  test("응답이 크기 상한을 넘으면 실패로 본다", async () => {
    expect(
      await codeOf(fetchPage(`${base}/big`, { ...allowLoopback, maxBytes: 1000 })),
    ).toBe("fetch_failed");
  });

  test("Content-Type의 charset으로 본문을 해석한다", async () => {
    const page = await fetchPage(`${base}/euc-kr`, allowLoopback);
    expect(page.html).toBe("가");
  });

  test("연결할 수 없는 서버는 받아오기 실패다 (인수 기준 9)", async () => {
    const closed = createServer();
    await new Promise<void>((r) => closed.listen(0, "127.0.0.1", r));
    const port = (closed.address() as AddressInfo).port;
    await new Promise((r) => closed.close(r));
    expect(
      await codeOf(fetchPage(`http://127.0.0.1:${port}/`, allowLoopback)),
    ).toBe("fetch_failed");
  });
});
