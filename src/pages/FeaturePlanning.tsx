import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import FeaturePlanningDashboard from "@/components/feature-planning/FeaturePlanningDashboard";
import DebugFeaturePlanning from "@/debug-feature-planning";

const FeaturePlanning = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50">
      <div className="container mx-auto p-6">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Feature Planning Dashboard</h1>
            <p className="text-muted-foreground">Select and prioritize features for implementation</p>
          </div>
        </div>

        <DebugFeaturePlanning />
        <div className="mt-6">
          <FeaturePlanningDashboard />
        </div>
      </div>
    </div>
  );
};

export default FeaturePlanning;