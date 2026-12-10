import React, { useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Dashboard } from "./Dashboard";

/** Loads every month from Convex (seeding the sample data once) and filters on the client. */
export const ConvexDashboard: React.FC = () => {
  const initialize = useMutation(api.salesData.initializeSalesData);
  const rows = useQuery(api.salesData.getSalesData, {});

  useEffect(() => {
    initialize().catch((error) => console.error("Failed to initialize sales data:", error));
  }, [initialize]);

  if (rows === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading sales data">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-gray-200 border-t-blue-600" />
      </div>
    );
  }
  return <Dashboard rows={rows} />;
};
