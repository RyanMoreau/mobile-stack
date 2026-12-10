import { appPackageVersion } from "@/version";
import packageJson from "../package.json";

describe("appPackageVersion", () => {
  it("is read from apps/app/package.json", () => {
    expect(appPackageVersion).toBe(packageJson.version);
    expect(appPackageVersion).toMatch(/^\d+\.\d+\.\d+(-[\w.]+)?$/);
  });
});
