import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, RotateCcw, CheckCircle2, Circle, Star, MessageSquare, AlertCircle, ArrowRight } from "lucide-react";
import { useFeatureSelection } from "@/hooks/useFeatureSelection";
import { useChatIntegration } from "@/hooks/useChatIntegration";
import { useChatBridge } from "@/hooks/useChatBridge";
import FeatureCategorySection from "./FeatureCategorySection";
import PlanSummary from "./PlanSummary";
import QuickAddFeature from "./QuickAddFeature";
import ReadyToImplement from "./ReadyToImplement";

const FeaturePlanningDashboard = () => {
  const {
    getSelectedFeatures,
    getApprovedFeatures,
    getDiscussingFeatures,
    getDoneFeatures,
    getCategories,
    resetAll,
    exportPlan,
    approveAllSelected,
    clearCompleted,
    updateChatContext,
    addToDiscussionHistory,
  } = useFeatureSelection();
  
  // Check if user is on the correct page
  const isOnCorrectPage = window.location.pathname === '/feature-planning';
  
  const { sendToChatInterface, updateFeatureFromChatDiscussion } = useChatIntegration();
  const { getSessionSummary, exportForImplementation } = useChatBridge();

  const selectedFeatures = getSelectedFeatures();
  const approvedFeatures = getApprovedFeatures();
  const discussingFeatures = getDiscussingFeatures();
  const doneFeatures = getDoneFeatures();
  const categories = getCategories();

  const priorityStats = {
    high: selectedFeatures.filter(f => f.priority === "High").length,
    medium: selectedFeatures.filter(f => f.priority === "Medium").length,
    low: selectedFeatures.filter(f => f.priority === "Low").length,
  };

  const handleDiscuss = (feature: any, comment: string) => {
    try {
      console.log("🔍 Feature Discussion Triggered:", { feature, comment });
      
      // Add to discussion history first
      addToDiscussionHistory(feature.id, `User initiated discussion: ${comment}`);
      
      // Update chat context with the initial comment
      updateChatContext(feature.id, {
        lastDiscussion: comment,
        requirements: comment.includes('requirement') || comment.includes('must') ? [comment] : [],
        clarifications: comment.includes('clarify') || comment.includes('question') ? [comment] : []
      });
      
      // Send feature discussion to chat interface
      const success = sendToChatInterface({
        type: 'feature-discussion',
        feature: {
          id: feature.id,
          name: feature.name,
          description: feature.description,
          priority: feature.priority,
          category: feature.category,
        },
        userComment: comment
      });

      console.log("💬 Chat Integration Result:", success);
      
      if (success) {
        // Show additional guidance
        import('sonner').then(({ toast }) => {
          toast.success("Discussion started! 💬", {
            description: "All context will be preserved when you approve this feature later"
          });
        });
      }
    } catch (error) {
      console.error("Error in handleDiscuss:", error);
    }
  };

  // Debug localStorage state
  React.useEffect(() => {
    const storedFeatures = localStorage.getItem('featurePlanningData');
    const storedComments = localStorage.getItem('categoryComments');
    console.log("🔧 DEBUG: localStorage features:", storedFeatures ? JSON.parse(storedFeatures).length : 'none');
    console.log("🔧 DEBUG: localStorage comments:", storedComments ? JSON.parse(storedComments) : 'none');
    console.log("🔧 DEBUG: Current approved features:", approvedFeatures.length);
    console.log("🔧 DEBUG: Current discussing features:", discussingFeatures.length);
  }, [approvedFeatures, discussingFeatures]);

  return (
    <div className="space-y-6">

      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-2xl font-bold text-green-600">{approvedFeatures.length}</p>
                <p className="text-sm text-muted-foreground">Approved</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Circle className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-2xl font-bold text-blue-600">{discussingFeatures.length}</p>
                <p className="text-sm text-muted-foreground">Discussing</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 text-purple-600" />
              <div>
                <p className="text-2xl font-bold text-purple-600">{doneFeatures.length}</p>
                <p className="text-sm text-muted-foreground">DONE</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Badge variant="destructive" className="w-3 h-3 p-0 rounded-full" />
              <div>
                <p className="text-2xl font-bold text-foreground">{priorityStats.high}</p>
                <p className="text-sm text-muted-foreground">High Priority</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="w-3 h-3 p-0 rounded-full" />
              <div>
                <p className="text-2xl font-bold text-foreground">{priorityStats.medium}</p>
                <p className="text-sm text-muted-foreground">Medium Priority</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="w-3 h-3 p-0 rounded-full" />
              <div>
                <p className="text-2xl font-bold text-foreground">{priorityStats.low}</p>
                <p className="text-sm text-muted-foreground">Low Priority</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-4">
        <QuickAddFeature />
        <Button onClick={approveAllSelected} variant="default" className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          Approve All Selected
        </Button>
        <Button onClick={exportPlan} className="flex items-center gap-2">
          <Download className="h-4 w-4" />
          Export Plan
        </Button>
        <Button 
          variant="outline" 
          onClick={() => {
            const summary = getSessionSummary();
            navigator.clipboard.writeText(summary);
            // Show toast notification
            import('sonner').then(({ toast }) => {
              toast.success("Session summary copied to clipboard! 📋", {
                description: "Paste in chat to share your dashboard actions"
              });
            });
          }}
          className="flex items-center gap-2"
        >
          <MessageSquare className="h-4 w-4" />
          Share Session
        </Button>
        <Button 
          onClick={() => {
            const plan = exportForImplementation(getApprovedFeatures());
            navigator.clipboard.writeText(plan);
            // Show toast notification
            import('sonner').then(({ toast }) => {
              toast.success("Implementation plan copied! 🚀", {
                description: "Paste in chat to request implementation"
              });
            });
          }}
          className="flex items-center gap-2"
        >
          <Star className="h-4 w-4" />
          Request Implementation
        </Button>
        <Button variant="outline" onClick={clearCompleted} className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          Clear Completed
        </Button>
        <Button variant="outline" onClick={resetAll} className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4" />
          Reset All
        </Button>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="features" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="features">Feature Selection</TabsTrigger>
          <TabsTrigger value="ready">Ready to Implement</TabsTrigger>
          <TabsTrigger value="summary">Implementation Plan</TabsTrigger>
        </TabsList>

        <TabsContent value="features" className="space-y-6">
          <div className="grid gap-6">
            {categories.map((category) => (
              <FeatureCategorySection
                key={category}
                category={category}
                onDiscuss={handleDiscuss}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="ready">
          <ReadyToImplement onDiscuss={handleDiscuss} />
        </TabsContent>

        <TabsContent value="summary">
          <PlanSummary />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default FeaturePlanningDashboard;