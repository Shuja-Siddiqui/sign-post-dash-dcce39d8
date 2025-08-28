import React from "react";
import { toast } from "sonner";
import { useChatBridge } from "./useChatBridge";

interface ChatMessage {
  type: 'feature-discussion';
  feature: {
    id: string;
    name: string;
    description: string;
    priority: string;
    category: string;
  };
  userComment: string;
}

export const useChatIntegration = () => {
  const { sendToChat } = useChatBridge();
  
  const sendToChatInterface = (message: ChatMessage): boolean => {
    try {
      // Use the new chat bridge
      const chatMessage = {
        type: 'feature-discussion' as const,
        timestamp: new Date().toISOString(),
        data: {
          feature: message.feature,
          comment: message.userComment
        }
      };
      
      return sendToChat(chatMessage);
    } catch (error) {
      console.error("Failed to send to chat:", error);
      toast.error("Failed to start discussion");
      return false;
    }
  };

  const updateFeatureFromChatDiscussion = (featureId: string, discussionSummary: string) => {
    // This function can be called to update a feature's chat context 
    // when relevant discussion happens in chat
    const requirements = [];
    const clarifications = [];
    
    // Extract requirements from discussion
    if (discussionSummary.includes('requirement') || discussionSummary.includes('must')) {
      const reqMatches = discussionSummary.match(/(?:requirement|must)[^.]+/gi);
      if (reqMatches) requirements.push(...reqMatches);
    }
    
    // Extract clarifications
    if (discussionSummary.includes('clarify') || discussionSummary.includes('question')) {
      const clarMatches = discussionSummary.match(/(?:clarify|question)[^.]+/gi);
      if (clarMatches) clarifications.push(...clarMatches);
    }

    return {
      lastDiscussion: discussionSummary,
      requirements,
      clarifications
    };
  };

  return {
    sendToChatInterface,
    updateFeatureFromChatDiscussion,
  };
};