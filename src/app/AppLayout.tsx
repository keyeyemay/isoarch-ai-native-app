import "./AppLayout.css";
import type { FC } from "react";
import { Outlet } from "react-router-dom";
import { useSignaturesLoading } from "../entities/isotopic-signature";
import { LoadingOverlay } from "../shared/ui/LoadingOverlay";
import { TabBar } from "../widgets/tab-bar";

export const AppLayout: FC = () => {
  const loading = useSignaturesLoading();

  return (
    <div className="app-shell">
      <Outlet />
      <TabBar />
      {loading && <LoadingOverlay />}
    </div>
  );
};
