// @vitest-environment node
import { describe, expect, test } from "vitest";

import { isBlockedAddress, isBlockedHostname } from "@/lib/ssrf";

describe("isBlockedAddress", () => {
  test.each([
    "127.0.0.1",
    "127.255.255.254",
    "10.0.0.1",
    "10.255.255.255",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.0.12",
    "169.254.169.254",
    "0.0.0.0",
    "100.64.0.1",
    "224.0.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:10.0.0.1",
    "64:ff9b::7f00:1",
  ])("사설·루프백 주소 %s 를 막는다 (인수 기준 10)", (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  test.each([
    "93.184.216.34",
    "8.8.8.8",
    "172.15.255.255",
    "172.32.0.1",
    "192.169.0.1",
    "2606:4700:4700::1111",
    "::ffff:8.8.8.8",
  ])("공개 주소 %s 는 허용한다", (ip) => {
    expect(isBlockedAddress(ip)).toBe(false);
  });

  test("IP가 아닌 문자열은 막는다", () => {
    expect(isBlockedAddress("not-an-ip")).toBe(true);
  });
});

describe("isBlockedHostname", () => {
  test.each(["localhost", "LOCALHOST", "foo.localhost", "printer.local", "db.internal", "localhost."])(
    "내부 이름 %s 를 막는다 (인수 기준 10)",
    (host) => {
      expect(isBlockedHostname(host)).toBe(true);
    },
  );

  test.each(["example.com", "localhost.example.com", "mylocal.dev"])(
    "공개 이름 %s 는 허용한다",
    (host) => {
      expect(isBlockedHostname(host)).toBe(false);
    },
  );
});
