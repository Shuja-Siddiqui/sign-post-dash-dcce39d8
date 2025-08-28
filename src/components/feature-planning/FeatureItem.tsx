import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, XCircle, MessageCircle, ChevronDown, ChevronUp, CheckCircle2, MessageSquare } from "lucide-react";
import { useFeatureSelection } from "@/hooks/useFeatureSelection";
import { useChatIntegration } from "@/hooks/useChatIntegration";
import { ContextPreview } from "./ContextPreview";

interface Feature {
  id: string;
  name: string;
  description: string;
  priority: "High" | "Medium" | "Low";
  category: string;
  selected: boolean;
  status: "pending" | "approved" | "disapproved" | "discussing" | "implementing" | "done";
  comment?: string;
  discussionHistory?: string[];
  chatContext?: {
    lastDiscussion?: string;
    requirements?: string[];
    clarifications?: string[];
  };
}

interface FeatureItemProps {
  feature: Feature;
  onDiscuss?: (feature: Feature, comment: string) => void;
}

const FeatureItem: React.FC<FeatureItemProps> = ({ feature, onDiscuss }) => {
  const { updateFeatureStatus, updateFeatureComment, addToDiscussionHistory, updateChatContext } = useFeatureSelection();
  const { updateFeatureFromChatDiscussion } = useChatIntegration();
  const [comment, setComment] = useState(feature.comment || "");
  const [showDiscussion, setShowDiscussion] = useState(false);
  const [showContext, setShowContext] = useState(false);

  const getPriorityVariant = (priority: string) => {
    switch (priority) {
      case "High": return "destructive";
      case "Medium": return "secondary";
      case "Low": return "outline";
      default: return "outline";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved": return "text-green-600 bg-green-50";
      case "disapproved": return "text-red-600 bg-red-50";
      case "discussing": return "text-blue-600 bg-blue-50";
      case "done": return "text-purple-600 bg-purple-50";
      default: return "text-gray-600 bg-gray-50";
    }
  };

  const handleApprove = () => {
    console.log("🎯 DEBUG: Approving feature:", feature.name);
    console.log("🎯 DEBUG: Current comment:", comment);
    console.log("🎯 DEBUG: Feature before approval:", feature);
    
    // Always include current comment if available
    if (comment.trim()) {
      updateFeatureComment(feature.id, comment);
      console.log("🎯 DEBUG: Updated feature comment to:", comment);
    }
    
    // Build comprehensive context from all sources
    const discussionContext = feature.discussionHistory?.join('\n') || '';
    const fullContext = [discussionContext, comment].filter(Boolean).join('\n');
    
    // Update chat context with comprehensive discussion
    if (fullContext.trim()) {
      const contextUpdate = updateFeatureFromChatDiscussion(feature.id, fullContext);
      updateChatContext(feature.id, contextUpdate);
      console.log("🎯 DEBUG: Updated chat context:", contextUpdate);
    }
    
    updateFeatureStatus(feature.id, "approved");
    console.log("🎯 DEBUG: Feature approved, status updated");
  };

  const handleDisapprove = () => {
    if (!comment.trim()) {
      updateFeatureStatus(feature.id, "disapproved");
    } else {
      updateFeatureStatus(feature.id, "disapproved");
      updateFeatureComment(feature.id, comment);
    }
  };

  const handleDiscuss = () => {
    if (comment.trim()) {
      updateFeatureStatus(feature.id, "discussing");
      addToDiscussionHistory(feature.id, `User: ${comment}`);
      updateFeatureComment(feature.id, comment);
      
      // Trigger chat discussion
      if (onDiscuss) {
        onDiscuss(feature, comment);
      }
    }
  };

  const handleCommentChange = (value: string) => {
    setComment(value);
    updateFeatureComment(feature.id, value);
    console.log("💬 DEBUG: Comment updated for", feature.name, ":", value);
  };

  const handleMarkDone = () => {
    updateFeatureStatus(feature.id, "done");
  };

  return (
    <Card className={`border-l-4 ${getStatusColor(feature.status)}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h4 className="font-medium">{feature.name}</h4>
              <Badge variant={getPriorityVariant(feature.priority)}>
                {feature.priority}
              </Badge>
              <Badge variant="outline" className={getStatusColor(feature.status)}>
                {feature.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-3">{feature.description}</p>
            
            {/* Chat Context Preview */}
            {(feature.chatContext?.lastDiscussion || feature.chatContext?.requirements?.length || feature.chatContext?.clarifications?.length) && (
              <div className="mb-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowContext(!showContext)}
                  className="flex items-center gap-1 p-0 h-auto text-blue-600"
                >
                  <MessageSquare className="h-3 w-3" />
                  {showContext ? "Hide" : "Show"} Chat Context
                </Button>
                {showContext && (
                  <div className="mt-2">
                    <ContextPreview feature={feature} />
                  </div>
                )}
              </div>
            )}
            
            {/* Action Buttons */}
            <div className="flex gap-2 mb-3">
              <Button
                size="sm"
                variant={feature.status === "approved" ? "default" : "outline"}
                onClick={handleApprove}
                className="flex items-center gap-1"
              >
                <CheckCircle className="h-3 w-3" />
                Approve
              </Button>
              <Button
                size="sm"
                variant={feature.status === "disapproved" ? "destructive" : "outline"}
                onClick={handleDisapprove}
                className="flex items-center gap-1"
              >
                <XCircle className="h-3 w-3" />
                Disapprove
              </Button>
              {comment.trim() && (
                <Button
                  size="sm"
                  variant={feature.status === "discussing" ? "default" : "outline"}
                  onClick={handleDiscuss}
                  className="flex items-center gap-1"
                >
                  <MessageCircle className="h-3 w-3" />
                  Discuss
                </Button>
              )}
              {(feature.status === "discussing" || feature.status === "approved" || feature.status === "done") && (
                <Button
                  size="sm"
                  variant={feature.status === "done" ? "default" : "outline"}
                  onClick={handleMarkDone}
                  className="flex items-center gap-1"
                  disabled={feature.status === "done"}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {feature.status === "done" ? "DONE" : "Mark DONE"}
                </Button>
              )}
            </div>

            {/* Comment Section */}
            <Textarea
              placeholder="Add your comments or feedback about this feature..."
              value={comment}
              onChange={(e) => handleCommentChange(e.target.value)}
              className="min-h-[60px] mb-2"
            />

            {/* Discussion History */}
            {feature.discussionHistory && feature.discussionHistory.length > 0 && (
              <div className="mt-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDiscussion(!showDiscussion)}
                  className="flex items-center gap-1 p-0 h-auto"
                >
                  {showDiscussion ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  Discussion History ({feature.discussionHistory.length})
                </Button>
                {showDiscussion && (
                  <div className="mt-2 space-y-2 pl-4 border-l-2 border-muted">
                    {feature.discussionHistory.map((message, index) => (
                      <div key={index} className="text-sm p-2 bg-muted rounded">
                        {message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default FeatureItem;