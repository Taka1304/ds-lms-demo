import { getProblemPosition } from ".";

const problems = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("getProblemPosition", () => {
  it("前後の問題と位置を返す", () => {
    expect(getProblemPosition(problems, "b")).toEqual({ number: 2, total: 3, prev: { id: "a" }, next: { id: "c" } });
  });

  it("最初の問題には前の問題がない", () => {
    expect(getProblemPosition(problems, "a")).toMatchObject({ number: 1, prev: null, next: { id: "b" } });
  });

  it("最後の問題には次の問題がない", () => {
    expect(getProblemPosition(problems, "c")).toMatchObject({ number: 3, prev: { id: "b" }, next: null });
  });

  it("コースに含まれない問題では null を返す", () => {
    expect(getProblemPosition(problems, "x")).toBeNull();
  });
});
