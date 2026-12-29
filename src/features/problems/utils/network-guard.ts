/**
 * 採点する Worker の中で、提出されたコードより先に実行する JavaScript。
 *
 * Pyodide のコードは js モジュールなどを通じて fetch を呼べるため、そのままでは、採点している人の
 * ログイン状態でこのサイトの API を操作できる。管理者が他人の提出を採点すると権限を奪われるので、
 * 同じオリジンへの通信を禁止する。問題でデータを読み込めるように、外部への通信は禁止しない。
 *
 * 後から実行されるコードが組み込みの関数を書き換えても回避できないように、必要な関数は先に取り出し、
 * 判定に使うオブジェクトは凍結する。
 */
const networkGuardScript = `
(() => {
  // 適用済み
  if (!Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, "open").configurable) return;

  const { fetch: originalFetch, Request, URL, String, Error } = self;
  const { apply } = Reflect;
  const originalOpen = XMLHttpRequest.prototype.open;
  const origin = self.location.origin;
  const base = self.location.href;
  Object.freeze(URL.prototype);
  Object.freeze(Request.prototype);

  const assertAllowed = (href) => {
    const url = new URL(href, base);
    // 標準入力は、Service Worker が応答するこのパスで受け取る
    if (url.origin === origin && url.pathname !== "/react-py-get-input/") {
      throw new Error("採点中はこのサイトにアクセスできません");
    }
  };
  const lock = (target, key, value) =>
    Object.defineProperty(target, key, { value, writable: false, configurable: false });
  // fetch などは self ではなくプロトタイプにあることがあるので、元の関数が残らないように全て置き換える
  const lockGlobal = (key, value) => {
    lock(self, key, value);
    for (let target = Object.getPrototypeOf(self); target; target = Object.getPrototypeOf(target)) {
      if (Object.hasOwn(target, key)) lock(target, key, value);
    }
  };

  lock(XMLHttpRequest.prototype, "open", function (method, url, async, user, password) {
    const href = String(url);
    assertAllowed(href);
    return apply(originalOpen, this, [method, href, async === undefined ? true : async, user, password]);
  });
  // 新しい Worker の中では制限のない fetch を使えるため、作れないようにする
  for (const key of ["Worker", "SharedWorker"]) lockGlobal(key, undefined);
  lockGlobal("fetch", async (input, init) => {
    const request = new Request(input, init);
    assertAllowed(request.url);
    return apply(originalFetch, self, [request]);
  });
})();
`;

/** 適用に成功したときの出力。react-py は実行時の例外を投げないため、この出力で成功を確かめる */
export const NETWORK_GUARD_READY = "network guard is ready";

export const networkGuardCode = `from pyodide.code import run_js as __run_js
__run_js(${JSON.stringify(networkGuardScript)})
del __run_js
print("${NETWORK_GUARD_READY}")`;
