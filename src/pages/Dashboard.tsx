import React, { useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useRoleBasedSubtopics } from "../hooks/useRoleBasedSubtopics";
import { RefreshCw } from "lucide-react";
import { useUser } from "../contexts/UserContext";

import DefaultDashboardPage from "../mainTopics/Dashboard/DefaultDashboardPage";
import AnalyticsDashboardPage from "../mainTopics/Dashboard/AnalyticsDashboardPage";
import FinancialDashboardPage from "../mainTopics/Dashboard/FinancialDashboardPage";
import DgmDashboardPage from "../mainTopics/Dashboard/DgmDashboardPage";
import AreaEngineerDashboardPage from "../mainTopics/Dashboard/AreaEngineerDashboardPage";
import OperationsDashboardPage from "../mainTopics/Dashboard/OperationsDashboardPage";
import SolarDashboardPage from "../mainTopics/Dashboard/SolarDashboardPage";
import CollectionsDashboardPage from "../mainTopics/Dashboard/CollectionsDashboardPage";
import ExecutiveDashboardPage from "../mainTopics/Dashboard/ExecutiveDashboardPage";
import InventoryDashboardPage from "../mainTopics/Dashboard/InventoryDashboardPage";
import IntegratedDashboardPage from "../mainTopics/Dashboard/IntegratedDashboardPage";

const secondaryDashboardPages: Record<string, React.ComponentType> = {
  analytics: AnalyticsDashboardPage,
  financial: FinancialDashboardPage,
  dgm: DgmDashboardPage,
  areaengineer: AreaEngineerDashboardPage,
  operations: OperationsDashboardPage,
  solar: SolarDashboardPage,
  collections: CollectionsDashboardPage,
  executive: ExecutiveDashboardPage,
  inventory: InventoryDashboardPage,
  integrated: IntegratedDashboardPage,
};

const getDashboardKey = (name: string): string => {
  const norm = name.toLowerCase();
  if (norm.includes("financial")) return "financial";
  if (norm.includes("areaengineer") || norm.includes("area engineer") || norm.includes("agm") || norm.includes("area")) return "areaengineer";
  if (norm.includes("dgm") || norm.includes("construction")) return "dgm";
  if (norm.includes("operations") || norm.includes("field")) return "operations";
  if (norm.includes("analytics")) return "analytics";
  if (norm.includes("solar")) return "solar";
  if (norm.includes("collections") || norm.includes("payment")) return "collections";
  if (norm.includes("executive") || norm.includes("kpi")) return "executive";
  if (norm.includes("inventory") || norm.includes("procurement")) return "inventory";
  if (norm.includes("integrated") || norm.includes("combination")) return "integrated";
  return "default";
};

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { dashboardId } = useParams<{ dashboardId?: string }>();
  const { user } = useUser();

  const { subtopics, loading } = useRoleBasedSubtopics([
    "Dashboard",
    "DashBoard",
    "Main Dashboard",
    "DB-Dashboard",
    "DB-DASHBOARD",
    "Dashboards",
  ]);

  const filteredSubtopics = useMemo(() => {
    return subtopics.filter((subtopic) => {
      const key = getDashboardKey(subtopic.name);
      if (key === "default" && (!user?.Level || user.Level < 50)) {
        return false;
      }
      return true;
    });
  }, [subtopics, user?.Level]);

  useEffect(() => {
    if (loading) return;

    // No dashboard assigned to this user: send them to the Report Catalog,
    // which every user can access.
    if (filteredSubtopics.length === 0) {
      navigate("/report/report-catalog", { replace: true });
      return;
    }

    const allowedKeys = filteredSubtopics.map((s) => getDashboardKey(s.name));
    const firstAllowedKey = allowedKeys[0];

    // If no dashboardId in URL, OR if the URL dashboardId is not allowed for this role
    // (this includes /dashboard/areaEngineer for roles without the Area Engineer dashboard):
    if (!dashboardId || !allowedKeys.includes(dashboardId.toLowerCase())) {
      navigate(`/dashboard/${firstAllowedKey}`, { replace: true });
    }
  }, [dashboardId, filteredSubtopics, loading, navigate]);

  // Render smooth spinner while checking permissions (and for the instant
  // before a user with no dashboards is redirected to the Report Catalog)
  if (loading || filteredSubtopics.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-8">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-stone-200/80 bg-white/80 px-8 py-6 shadow-sm backdrop-blur">
          <RefreshCw className="h-8 w-8 animate-spin text-[#7A0000]" />
          <p className="text-sm font-medium text-stone-600">Loading authorized dashboards...</p>
        </div>
      </div>
    );
  }

  const allowedKeys = filteredSubtopics.map((s) => getDashboardKey(s.name));
  const activeDashboard =
    dashboardId && allowedKeys.includes(dashboardId.toLowerCase()) ? dashboardId.toLowerCase() : allowedKeys[0];

  const SecondaryDashboardPage = secondaryDashboardPages[activeDashboard];

  if (activeDashboard === "default") {
    return <DefaultDashboardPage />;
  }

  if (SecondaryDashboardPage) {
    return <SecondaryDashboardPage />;
  }

  return (
    <div className="p-8">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Dashboard Not Found</h1>
        <p className="text-gray-500 mb-4">The selected dashboard is not available.</p>
        <button
          onClick={() => navigate("/dashboard")}
          className="px-4 py-2 rounded-lg bg-[var(--ceb-maroon)] text-white text-sm font-medium"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
};

export default Dashboard;
