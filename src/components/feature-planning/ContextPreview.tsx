import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, CheckCircle2, AlertCircle } from "lucide-react";
import { Feature } from "@/hooks/useFeatureSelection";

interface ContextPreviewProps {
  feature: Feature;
}

export const ContextPreview: React.FC<ContextPreviewProps> = ({ feature }) => {
  const hasContext = feature.chatContext || feature.discussionHistory?.length || feature.comment;

  if (!hasContext) {
    return (
      <div className="text-sm text-muted-foreground flex items-center gap-1">
        <AlertCircle className="h-3 w-3" />
        No discussion context available
      </div>
    );
  }

  return (
    <Card className="mt-2 border-l-4 border-l-blue-500">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-blue-500" />
          Discussion Context
          <Badge variant="secondary" className="text-xs">
            Preserved
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-2">
        {feature.comment && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Comment:</p>
            <p className="text-sm">{feature.comment}</p>
          </div>
        )}
        
        {feature.chatContext?.lastDiscussion && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Last Discussion:</p>
            <p className="text-sm">{feature.chatContext.lastDiscussion}</p>
          </div>
        )}
        
        {feature.chatContext?.requirements?.length && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Requirements:</p>
            <ul className="text-sm list-disc list-inside ml-2">
              {feature.chatContext.requirements.map((req, i) => (
                <li key={i}>{req}</li>
              ))}
            </ul>
          </div>
        )}
        
        {feature.chatContext?.clarifications?.length && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Clarifications:</p>
            <ul className="text-sm list-disc list-inside ml-2">
              {feature.chatContext.clarifications.map((clarification, i) => (
                <li key={i}>{clarification}</li>
              ))}
            </ul>
          </div>
        )}
        
        {feature.discussionHistory?.length && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Discussion History:</p>
            <div className="space-y-1 max-h-20 overflow-y-auto">
              {feature.discussionHistory.map((entry, i) => (
                <p key={i} className="text-xs bg-muted p-1 rounded">{entry}</p>
              ))}
            </div>
          </div>
        )}
        
        <div className="flex items-center gap-1 text-xs text-green-600">
          <CheckCircle2 className="h-3 w-3" />
          This context will be included in implementation requests
        </div>
      </CardContent>
    </Card>
  );
};