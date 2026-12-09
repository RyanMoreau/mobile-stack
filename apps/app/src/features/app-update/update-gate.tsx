import { type ReactNode, useEffect } from "react";
import { useSnapshot } from "valtio";
import { useClientCore } from "../../core/client-core-context";
import { UpdateRequiredScreen } from "./update-required-screen";

export function UpdateGate({ children }: { children: ReactNode }) {
  const { appUpdate } = useClientCore();
  const state = useSnapshot(appUpdate.state);

  useEffect(() => {
    // Best effort: any later 426 response also flips this state centrally.
    appUpdate.check().catch(() => undefined);
  }, [appUpdate]);

  return state.status === "update_required" ? <UpdateRequiredScreen /> : children;
}
