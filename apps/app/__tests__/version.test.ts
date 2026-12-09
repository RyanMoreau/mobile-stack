import packageJson from "../package.json";
import { appPackageVersion } from "../src/version";

describe("appPackageVersion", () => {
  it("is read from apps/app/package.json", () => {
    expect(appPackageVersion).toBe(packageJson.version);
    expect(appPackageVersion).toMatch(/^\d+\.\d+\.\d+(-[\w.]+)?$/);
  });
});
