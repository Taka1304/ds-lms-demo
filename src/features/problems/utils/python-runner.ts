import { type Remote, proxy, wrap } from "comlink";
import { networkGuardCode } from "./network-guard";
import { createLoadPackagesCode, findPreloadedPackages } from "./python-packages";

const SERVICE_WORKER_TIMEOUT_MS = 5_000;
const FLUSH_TIMEOUT_MS = 1_000;

/** react-py の Worker が公開している関数のうち、ここで使うもの */
type PythonWorker = {
  init: (
    onStdout: (message: string) => void,
    onLoad: (info: { id: string; version: string }) => void,
    mode: "standard",
    packages: [official: string[], micropip: string[]],
  ) => Promise<void>;
  run: (code: string, autoImportPackages: boolean) => Promise<void>;
};

/** 通信の失敗などで、コードを実行する前に止まったことを表す */
export class PythonLoadError extends Error {}

export type PythonRunResult = {
  stdout: string;
  stderr: string;
  isTimeout: boolean;
};

// 1つの Worker を複数の実行で使い回すため、前の実行で作られた変数を消せるようにしておく
const DEFINE_RESET = `
def __lms_make_reset():
    import builtins, sys
    namespace, builtin_input = globals(), builtins.input
    initial = dict(namespace)
    def reset():
        namespace.clear()
        namespace.update(initial)
        namespace["__lms_reset"] = reset
        builtins.input = builtin_input
        sys.stdout = sys.__stdout__
    return reset
__lms_reset = __lms_make_reset()
`;

/** input() に値を渡すための Service Worker を登録し、有効になるまで待つ。初回アクセスでは少し時間がかかる */
export const registerServiceWorker = async () => {
  try {
    await navigator.serviceWorker.register("/react-py-sw.js");
  } catch (error) {
    console.error("Service Worker registration failed: ", error);
    return;
  }
  const deadline = Date.now() + SERVICE_WORKER_TIMEOUT_MS;
  while (!navigator.serviceWorker.controller && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

/**
 * react-py の Worker で Python を実行する。
 * 読み込みに時間がかかるため、1つの Worker を試し実行と採点で共有する。
 * react-py の usePython は、1回の表示で Pyodide を2回読み込み、画面を離れるたびに破棄するため使わない。
 */
export class PythonRunner {
  private runtime: Promise<Remote<PythonWorker>> | null = null;
  private isReady = false;
  private listeners = new Set<() => void>();
  private lastRun: Promise<unknown> = Promise.resolve();
  private stdout: string[] = [];
  private onStdout: (() => void) | null = null;
  private inputs: string[] = [];
  private stopRuntime: (() => void) | null = null;
  private preloadedKey = "";

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getIsReady = () => this.isReady;

  /** 読み込みを始める。読み込み済み、または読み込み中なら同じものを返す */
  start(): Promise<Remote<PythonWorker>> {
    if (!this.runtime) {
      const runtime = this.load();
      this.runtime = runtime;
      runtime.then(
        () => this.runtime === runtime && this.setIsReady(true),
        // 失敗したら、次の start で読み込み直す
        () => this.runtime === runtime && this.stop(),
      );
    }
    return this.runtime;
  }

  stop() {
    this.stopRuntime?.();
    this.stopRuntime = null;
    this.runtime = null;
    this.setIsReady(false);
  }

  /** 問題文や入力中のコードに NumPy や Pandas が出てきたら、実行を待たせないように先に読み込む */
  preload(text: string) {
    const packages = findPreloadedPackages(text);
    const key = packages.join();
    if (key === "" || this.preloadedKey === key) return;
    this.preloadedKey = key;
    this.start()
      .then((python) => python.run(createLoadPackagesCode(packages), false))
      .catch((error) => console.error("Error preloading packages:", error)); // 実行するときに読み込み直す
  }

  /** 実行は1つずつ順に行う。時間制限は、順番が来て実行を始めてから数える */
  run(code: string, inputs: string[], timeLimit: number): Promise<PythonRunResult> {
    const result = this.lastRun.then(() => this.execute(code, inputs, timeLimit));
    this.lastRun = result.catch(() => {});
    return result;
  }

  private async execute(code: string, inputs: string[], timeLimit: number): Promise<PythonRunResult> {
    const runtime = this.start();
    const python = await runtime.catch((cause) => {
      throw new PythonLoadError("Failed to load Python", { cause });
    });
    await python.run("__lms_reset()", false);
    // 読み込みにかかる時間を、時間制限に含めない
    const packages = findPreloadedPackages([code, ...inputs].join("\n"));
    await python.run(createLoadPackagesCode(packages, code), false).catch((cause) => {
      throw new PythonLoadError("Failed to load packages", { cause });
    });
    await python.run("__lms_reset()", false);
    this.stdout = [];
    this.inputs = [...inputs];

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<"timeout">((resolve) => {
      timer = setTimeout(() => resolve("timeout"), timeLimit);
    });
    const finished = python.run(code, false).then(
      () => "",
      (error) => `Traceback (most recent call last):\n${error instanceof Error ? error.message : String(error)}`,
    );
    const stderr = await Promise.race([finished, timeout]);
    clearTimeout(timer);

    if (stderr === "timeout") {
      const stdout = this.stdout.join("\n");
      // 実行中の Python は止められないので、Worker を作り直す
      if (this.runtime === runtime) {
        this.stop();
        this.start().catch(() => {});
      }
      return { stdout, stderr: "", isTimeout: true };
    }
    return { stdout: await this.flushStdout(python), stderr, isTimeout: false };
  }

  /**
   * 標準出力は実行結果とは別の経路で届く。最後に目印を出力し、それが届いた時点で出力がそろったと判断する。
   */
  private async flushStdout(python: Remote<PythonWorker>): Promise<string> {
    const marker = `__lms_end_${crypto.randomUUID()}__`;
    const arrived = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, FLUSH_TIMEOUT_MS);
      this.onStdout = () => {
        if (!this.stdout.at(-1)?.endsWith(marker)) return;
        clearTimeout(timer);
        resolve();
      };
    });
    await python.run(`__lms_reset()\nprint("${marker}")`, false);
    await arrived;
    this.onStdout = null;

    // 改行なしで終わった出力は、目印と同じ行に届く
    const lastLine = this.stdout.pop()?.replace(marker, "");
    if (lastLine) this.stdout.push(lastLine);
    return this.stdout.join("\n");
  }

  private load(): Promise<Remote<PythonWorker>> {
    return new Promise((resolve, reject) => {
      let isStopped = false;
      let cleanup = () => {};
      this.stopRuntime = () => {
        isStopped = true;
        cleanup();
        reject(new Error("Python runtime was stopped"));
      };

      const initialize = async () => {
        // Service Worker が有効になる前に作った Worker では、input() の値を受け取れない
        await registerServiceWorker();
        if (isStopped) return;

        const worker = new Worker(new URL("react-py/dist/workers/python-worker", import.meta.url));
        worker.addEventListener("error", (event) => reject(new Error(event.message || "Failed to load Python")));
        let workerId = "";
        // input() が呼ばれると、Service Worker から通知が届く
        const handleInputRequest = ({ data, source }: MessageEvent) => {
          if (data?.type !== "REACT_PY_AWAITING_INPUT" || data.id !== workerId) return;
          source?.postMessage({ type: "REACT_PY_INPUT", id: workerId, value: this.inputs.shift() ?? "" });
        };
        navigator.serviceWorker.addEventListener("message", handleInputRequest);
        navigator.serviceWorker.startMessages();
        cleanup = () => {
          worker.terminate();
          navigator.serviceWorker.removeEventListener("message", handleInputRequest);
        };

        const python = wrap<PythonWorker>(worker);
        await python.init(
          proxy((message) => {
            this.stdout.push(message);
            this.onStdout?.();
          }),
          proxy((info) => {
            workerId = info.id;
          }),
          "standard",
          [[], []],
        );
        // 提出されたコードより先に、Worker ごとに必ず実行する。失敗したときは例外になり、この Worker は使われない
        await python.run(networkGuardCode, false);
        await python.run(DEFINE_RESET, false);
        resolve(python);
      };
      initialize().catch(reject);
    });
  }

  private setIsReady(isReady: boolean) {
    if (this.isReady === isReady) return;
    this.isReady = isReady;
    for (const listener of this.listeners) listener();
  }
}
