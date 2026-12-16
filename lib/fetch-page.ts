import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { pipeline, type Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

import { isBlockedAddress, isBlockedHostname } from "@/lib/ssrf";

export const FETCH_TIMEOUT_MS = 15_000;
export const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export class FetchError extends Error {
  constructor(
    public code: "blocked" | "fetch_failed" | "not_html",
    message: string,
  ) {
    super(message);
    this.name = "FetchError";
  }
}

export type FetchOptions = {
  /** 연결 대상 IP를 막을지 판정한다. 기본은 사설망·루프백 차단. 테스트에서만 바꾼다. */
  isAddressBlocked?: (ip: string) => boolean;
  timeoutMs?: number;
  maxBytes?: number;
};

export type FetchedPage = { html: string; finalUrl: string };

/**
 * 공개 웹 페이지의 HTML을 받아온다.
 * 사설망 접근을 막기 위해 요청 주소와 모든 리디렉션 대상을 검사하고,
 * 실제 연결 시점의 DNS 결과도 다시 검사한다(DNS rebinding 방지).
 */
export async function fetchPage(
  rawUrl: string,
  options: FetchOptions = {},
): Promise<FetchedPage> {
  const {
    isAddressBlocked = isBlockedAddress,
    timeoutMs = FETCH_TIMEOUT_MS,
    maxBytes = MAX_RESPONSE_BYTES,
  } = options;
  const signal = AbortSignal.timeout(timeoutMs);

  try {
    let current = rawUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const url = parseAllowedUrl(current, isAddressBlocked);
      const res = await requestOnce(url, signal, isAddressBlocked);
      const status = res.statusCode ?? 0;

      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        try {
          current = new URL(res.headers.location, url).href;
        } catch {
          throw new FetchError("fetch_failed", "bad redirect location");
        }
        continue;
      }
      if (status < 200 || status >= 300) {
        res.destroy();
        throw new FetchError("fetch_failed", `HTTP ${status}`);
      }
      return { html: await readHtml(res, maxBytes), finalUrl: url.href };
    }
    throw new FetchError("fetch_failed", "too many redirects");
  } catch (error) {
    if (error instanceof FetchError) throw error;
    throw new FetchError("fetch_failed", String(error));
  }
}

function parseAllowedUrl(
  raw: string,
  isAddressBlocked: (ip: string) => boolean,
): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FetchError("blocked", "unparseable url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchError("blocked", `scheme ${url.protocol}`);
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) ? isAddressBlocked(host) : isBlockedHostname(host)) {
    throw new FetchError("blocked", `host ${host}`);
  }
  return url;
}

function guardedLookup(isAddressBlocked: (ip: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, "", 0);
      const list = addresses as LookupAddress[];
      if (list.length === 0 || list.some((a) => isAddressBlocked(a.address))) {
        const blocked = new FetchError("blocked", `resolved ${hostname}`);
        return callback(blocked as unknown as NodeJS.ErrnoException, "", 0);
      }
      if (options.all) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

function requestOnce(
  url: URL,
  signal: AbortSignal,
  isAddressBlocked: (ip: string) => boolean,
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "GET",
        signal,
        lookup: guardedLookup(isAddressBlocked),
        headers: {
          "user-agent":
            "Mozilla/5.0 (compatible; FeedmeBot/1.0; +https://github.com/)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "ko,en;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      resolve,
    );
    req.on("error", reject);
    req.end();
  });
}

async function readHtml(res: IncomingMessage, maxBytes: number): Promise<string> {
  const contentType = res.headers["content-type"] ?? "";
  if (contentType && !/^(text\/html|application\/xhtml\+xml)/i.test(contentType)) {
    res.destroy();
    throw new FetchError("not_html", contentType);
  }
  const declared = Number(res.headers["content-length"]);
  if (declared > maxBytes) {
    res.destroy();
    throw new FetchError("fetch_failed", "response too large");
  }

  let body: Readable = res;
  const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
  if (encoding === "gzip" || encoding === "x-gzip") {
    body = pipeline(res, createGunzip(), () => {});
  } else if (encoding === "deflate") {
    body = pipeline(res, createInflate(), () => {});
  } else if (encoding === "br") {
    body = pipeline(res, createBrotliDecompress(), () => {});
  } else if (encoding && encoding !== "identity") {
    res.destroy();
    throw new FetchError("fetch_failed", `encoding ${encoding}`);
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of body) {
    total += (chunk as Buffer).length;
    if (total > maxBytes) {
      body.destroy();
      res.destroy();
      throw new FetchError("fetch_failed", "response too large");
    }
    chunks.push(chunk as Buffer);
  }
  return decode(Buffer.concat(chunks), contentType);
}

function decode(bytes: Buffer, contentType: string): string {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const head = bytes.subarray(0, 2048).toString("latin1");
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  const label = fromHeader ?? fromMeta ?? "utf-8";
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}
