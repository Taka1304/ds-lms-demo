import { judge } from "./judge";

const run = { stdout: "3\n", stderr: "", isTimeout: false };

describe("judge", () => {
  it("前後の空白を無視して出力を比べる", () => {
    expect(judge(run, "3")).toBe("AC");
    expect(judge(run, "4")).toBe("WA");
  });

  it("エラーがあるときは、出力が合っていても RE にする", () => {
    expect(judge({ ...run, stderr: "NameError" }, "3")).toBe("RE");
  });

  it("何も出力しないときは RE にする", () => {
    expect(judge({ ...run, stdout: "" }, "3")).toBe("RE");
  });

  it("時間切れは、途中までの出力が合っていても TLE にする", () => {
    expect(judge({ ...run, isTimeout: true }, "3")).toBe("TLE");
  });
});
