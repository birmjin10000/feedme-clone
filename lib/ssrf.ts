import { isIP } from "node:net";

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal"];

/** 이름만으로 내부 주소임을 알 수 있는 호스트를 막는다. 공개 이름은 DNS 결과로 다시 검사한다. */
export function isBlockedHostname(host: string): boolean {
  const name = host.toLowerCase().replace(/\.$/, "");
  return (
    name === "localhost" ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => name.endsWith(suffix))
  );
}

function parseIPv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const bytes = parts.map(Number);
  return bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)
    ? bytes
    : null;
}

function parseIPv6(ip: string): number[] | null {
  let text = ip.split("%")[0];
  // 끝이 점으로 쓴 IPv4(::ffff:1.2.3.4)면 16진 두 그룹으로 바꾼다.
  const lastColon = text.lastIndexOf(":");
  const tail = text.slice(lastColon + 1);
  if (tail.includes(".")) {
    const v4 = parseIPv4(tail);
    if (!v4) return null;
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    text = `${text.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 ? missing !== 0 : missing < 0) return null;

  const groups = [...head, ...Array<string>(missing).fill("0"), ...rest];
  const bytes: number[] = [];
  for (const group of groups) {
    const value = parseInt(group, 16);
    if (!/^[0-9a-f]{1,4}$/i.test(group) || Number.isNaN(value)) return null;
    bytes.push(value >> 8, value & 0xff);
  }
  return bytes;
}

function isBlockedIPv4([a, b, c]: number[]): boolean {
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 사설망
    (a === 100 && b >= 64 && b <= 127) || // 통신사 공유 주소
    a === 127 || // 루프백
    (a === 169 && b === 254) || // 링크 로컬, 클라우드 메타데이터
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // 벤치마크용
    a >= 224 // 멀티캐스트와 예약 대역
  );
}

/** 사설망·루프백·링크 로컬 등 공개 인터넷이 아닌 IP인지. IP로 읽을 수 없으면 막는다. */
export function isBlockedAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const bytes = parseIPv4(ip);
    return bytes === null || isBlockedIPv4(bytes);
  }
  if (version === 6) {
    const b = parseIPv6(ip);
    if (b === null) return true;
    if (b.every((x) => x === 0)) return true; // ::
    if (b.slice(0, 15).every((x) => x === 0) && b[15] === 1) return true; // ::1
    if ((b[0] & 0xfe) === 0xfc) return true; // fc00::/7
    if (b[0] === 0xfe && (b[1] & 0xc0) === 0x80) return true; // fe80::/10
    if (b[0] === 0xff) return true; // 멀티캐스트
    // IPv4를 품은 형태(::ffff:a.b.c.d, 64:ff9b::/96, ::a.b.c.d)는 안쪽 IPv4로 판정한다.
    const v4Mapped =
      b.slice(0, 10).every((x) => x === 0) && b[10] === 0xff && b[11] === 0xff;
    const nat64 =
      b[0] === 0x00 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b &&
      b.slice(4, 12).every((x) => x === 0);
    const compat = b.slice(0, 12).every((x) => x === 0);
    if (v4Mapped || nat64 || compat) return isBlockedIPv4(b.slice(12, 16));
    return false;
  }
  return true;
}
