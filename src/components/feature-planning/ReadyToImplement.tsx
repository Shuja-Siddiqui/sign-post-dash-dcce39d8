import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, MessageCircle, ArrowRight, Clock } from "lucide-react";
import { useFeatureSelection, Feature } from "@/hooks/useFeatureSelection";
import FeatureItem from "./FeatureItem";

interface ReadyToImplementProps {
  onDiscuss?: (feature: any, comment: string) => void;
}

const ReadyToImplement = ({ onDiscuss }: ReadyToImplementProps) => {
  const { 
    getApprovedFeatures, 
    updateFeatureStatus, 
    getDiscussingFeatures,
    getDoneFeatures 
  } = useFeatureSelection();
  
  const approvedFeatures = getApprovedFeatures();
  const discussingFeatures = getDiscussingFeatures();
  const doneFeatures = getDoneFeatures();

  const handleMarkAsImplemented = (featureId: string) => {
    updateFeatureStatus(featureId, "done");
  };

  const handleStartImplementing = (featureId: string) => {
    updateFeatureStatus(featureId, "implementing");
  };

  return (
    <div className="space-y-6">
      {/* Implementation Queue */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRight className="h-5 w-5 text-green-600" />
            Ready to Implement ({approvedFeatures.length})
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            These features have been approved and are ready for implementation
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {approvedFeatures.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No features ready to implement yet.
              <br />
              Select and approve features from the Feature Selection tab.
            </div>
          ) : (
            approvedFeatures.map((feature) => (
              <div key={feature.id} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold">{feature.name}</h4>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant={feature.priority === "High" ? "destructive" : feature.priority === "Medium" ? "secondary" : "outline"}>
                        {feature.priority} Priority
                      </Badge>
                      <Badge variant="outline">{feature.category}</Badge>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <Button
                      size="sm"
                      onClick={() => handleStartImplementing(feature.id)}
                      className="flex items-center gap-1"
                    >
                      <Clock className="h-3 w-3" />
                      Start
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleMarkAsImplemented(feature.id)}
                      className="flex items-center gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Done
                    </Button>
                  </div>
                </div>
                
                {feature.comment && (
                  <div className="bg-muted/50 rounded p-3">
                    <p className="text-sm"><strong>Implementation Notes:</strong></p>
                    <p className="text-sm text-muted-foreground">{feature.comment}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Currently Discussing */}
      {discussingFeatures.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-blue-600" />
              Currently Discussing ({discussingFeatures.length})
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Features that need more discussion before approval
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {discussingFeatures.map((feature) => (
              <FeatureItem
                key={feature.id}
                feature={feature}
                onDiscuss={onDiscuss}
              />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recently Completed */}
      {doneFeatures.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-purple-600" />
              Recently Completed ({doneFeatures.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2">
              {doneFeatures.slice(0, 5).map((feature) => (
                <div key={feature.id} className="flex items-center gap-3 p-2 rounded border bg-muted/30">
                  <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                  <div className="flex-1">
                    <span className="text-sm font-medium">{feature.name}</span>
                    <Badge variant="outline" className="ml-2 text-xs">
                      {feature.category}
                    </Badge>
                  </div>
                </div>
              ))}
              {doneFeatures.length > 5 && (
                <p className="text-xs text-muted-foreground text-center mt-2">
                  ... and {doneFeatures.length - 5} more completed features
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ReadyToImplement;