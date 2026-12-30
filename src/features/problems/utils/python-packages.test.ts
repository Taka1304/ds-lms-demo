import { findPreloadedPackages } from "./python-packages";

describe("findPreloadedPackages", () => {
  it.each([
    "import numpy as np",
    "from numpy import array",
    "def f():\n    import numpy.linalg",
    '__import__("numpy")',
    'exec("import numpy")',
    "NumPy配列を作成してください",
  ])("%s から numpy を見つける", (text) => {
    expect(findPreloadedPackages(text)).toEqual(["numpy"]);
  });

  it("使わないときは空にする", () => {
    expect(findPreloadedPackages("print(int(input()))")).toEqual([]);
  });
});
