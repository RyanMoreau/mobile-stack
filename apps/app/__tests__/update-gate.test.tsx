import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { UpdateGate } from "../src/features/app-update/update-gate";
import { makeCore } from "../test-utils/test-core";

describe("UpdateGate", () => {
  it("blocks the app when the API reports update_required", async () => {
    const { wrapper } = makeCore(async () =>
      Response.json({ apiVersion: "v1", status: "update_required", minimumSupportedBuild: 9 }),
    );
    await render(
      <UpdateGate>
        <Text>app content</Text>
      </UpdateGate>,
      { wrapper },
    );
    expect(await screen.findByText("Update required")).toBeTruthy();
    expect(screen.queryByText("app content")).toBeNull();
  });

  it("renders children for supported builds", async () => {
    const { wrapper } = makeCore(async () =>
      Response.json({ apiVersion: "v1", status: "supported", minimumSupportedBuild: 0 }),
    );
    await render(
      <UpdateGate>
        <Text>app content</Text>
      </UpdateGate>,
      { wrapper },
    );
    expect(await screen.findByText("app content")).toBeTruthy();
  });
});
