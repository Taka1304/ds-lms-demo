const PRELOADED_PACKAGES = ["numpy", "pandas"];

/**
 * NumPy と Pandas のうち、読み込んでおくべきものを返す。
 * exec や __import__ を使う書き方は import 文の解析では見つからないため、名前が出てくるかどうかで広めに判断する。
 */
export const findPreloadedPackages = (text: string) => {
  const lowerText = text.toLowerCase();
  return PRELOADED_PACKAGES.filter((name) => lowerText.includes(name));
};

/** import されるパッケージを読み込む Python のコード。失敗すると Python の例外になる */
export const createLoadPackagesCode = (packages: string[], code = "") => `
import importlib.util as __util, pyodide_js as __js
from pyodide.ffi import to_js as __to_js
await __js.loadPackage(__to_js(${JSON.stringify(packages)}))
await __js.loadPackagesFromImports(${JSON.stringify(code)})
if not all(__util.find_spec(name) for name in ${JSON.stringify(packages)}):
    raise RuntimeError("Failed to load packages")
`;
