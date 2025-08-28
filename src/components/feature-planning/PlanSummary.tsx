import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFeatureSelection } from "@/hooks/useFeatureSelection";

const PlanSummary = () => {
  const {
    getApprovedFeatures,
    getDiscussingFeatures,
    getDoneFeatures
  } = useFeatureSelection();

  const approvedFeatures = getApprovedFeatures();
  const discussingFeatures = getDiscussingFeatures();
  const doneFeatures = getDoneFeatures();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Implementation Plan Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{approvedFeatures.length}</div>
              <div className="text-sm text-muted-foreground">Approved Features</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{discussingFeatures.length}</div>
              <div className="text-sm text-muted-foreground">Under Discussion</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{doneFeatures.length}</div>
              <div className="text-sm text-muted-foreground">Completed</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feature Lists */}
      <div className="space-y-4">
        {approvedFeatures.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Approved Features ({approvedFeatures.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {approvedFeatures.map((feature) => (
                  <div key={feature.id} className="border rounded p-2">
                    <h4 className="font-medium">{feature.name}</h4>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {discussingFeatures.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Under Discussion ({discussingFeatures.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {discussingFeatures.map((feature) => (
                  <div key={feature.id} className="border rounded p-2">
                    <h4 className="font-medium">{feature.name}</h4>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {doneFeatures.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Completed Features ({doneFeatures.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {doneFeatures.map((feature) => (
                  <div key={feature.id} className="border rounded p-2">
                    <h4 className="font-medium">{feature.name}</h4>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default PlanSummary;