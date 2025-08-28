import { useState, useCallback } from 'react';
import { toast } from 'sonner';

interface ChatMessage {
  type: 'feature-discussion' | 'feature-approval' | 'implementation-request' | 'dashboard-update';
  timestamp: string;
  data: any;
}

interface ChatBridgeHook {
  sendToChat: (message: ChatMessage) => boolean;
  getSessionSummary: () => string;
  exportForImplementation: (features: any[]) => string;
  notifyFeatureAction: (action: string, feature: any, comment?: string) => void;
}

export const useChatBridge = (): ChatBridgeHook => {
  const [sessionActions, setSessionActions] = useState<ChatMessage[]>([]);

  const sendToChat = useCallback((message: ChatMessage) => {
    try {
      // Add to session history
      setSessionActions(prev => [...prev, message]);
      
      // Format message for chat
      let chatText = '';
      switch (message.type) {
        case 'feature-discussion':
          chatText = `🔍 FEATURE DISCUSSION STARTED
Feature: ${message.data.feature.name}
Priority: ${message.data.feature.priority}
Category: ${message.data.feature.category}

Description: ${message.data.feature.description}

User Comment: ${message.data.comment}

Please discuss this feature and provide implementation guidance.`;
          break;
          
        case 'feature-approval':
          chatText = `✅ FEATURE APPROVED
Feature: ${message.data.feature.name}
Priority: ${message.data.feature.priority}

Ready for implementation. Please proceed with coding this feature.`;
          break;
          
        case 'implementation-request':
          chatText = `🚀 IMPLEMENTATION REQUEST
${message.data.features.length} features approved for implementation:

${message.data.features.map((f: any, i: number) => 
  `${i + 1}. ${f.name} (${f.priority} priority)
   ${f.description}
   ${f.comment ? `Comment: ${f.comment}` : ''}`
).join('\n\n')}

Please implement these features in priority order.`;
          break;
          
        case 'dashboard-update':
          chatText = `📊 DASHBOARD UPDATE
Action: ${message.data.action}
Feature: ${message.data.feature?.name || 'Multiple features'}
${message.data.comment ? `Comment: ${message.data.comment}` : ''}

Dashboard state updated. Please acknowledge and continue with workflow.`;
          break;
      }

      // Copy to clipboard
      navigator.clipboard.writeText(chatText);
      
      // Show success notification
      toast.success("Message sent to chat! 📋", {
        description: "Message copied to clipboard - paste in chat to continue workflow"
      });
      
      return true;
    } catch (error) {
      console.error('Failed to send to chat:', error);
      toast.error("Failed to send message to chat");
      return false;
    }
  }, []);

  const getSessionSummary = useCallback(() => {
    if (sessionActions.length === 0) {
      return "No actions taken in this session.";
    }

    const summary = `📊 FEATURE PLANNING SESSION SUMMARY
Generated: ${new Date().toLocaleString()}

Actions taken: ${sessionActions.length}

${sessionActions.map((action, i) => 
  `${i + 1}. ${action.type.toUpperCase()} at ${action.timestamp}
   ${action.data.feature?.name || action.data.action || 'Multiple features'}`
).join('\n')}

End of session summary.`;

    return summary;
  }, [sessionActions]);

  const exportForImplementation = useCallback((features: any[]) => {
    const implementationPlan = `🚀 IMPLEMENTATION PLAN
Generated: ${new Date().toLocaleString()}

Total Features: ${features.length}

HIGH PRIORITY FEATURES:
${features.filter(f => f.priority === 'High').map((f, i) => 
  `${i + 1}. ${f.name}
   Description: ${f.description}
   ${f.comment ? `Comment: ${f.comment}` : ''}
   Status: ${f.status}`
).join('\n\n') || 'None'}

MEDIUM PRIORITY FEATURES:
${features.filter(f => f.priority === 'Medium').map((f, i) => 
  `${i + 1}. ${f.name}
   Description: ${f.description}
   ${f.comment ? `Comment: ${f.comment}` : ''}
   Status: ${f.status}`
).join('\n\n') || 'None'}

LOW PRIORITY FEATURES:
${features.filter(f => f.priority === 'Low').map((f, i) => 
  `${i + 1}. ${f.name}
   Description: ${f.description}
   ${f.comment ? `Comment: ${f.comment}` : ''}
   Status: ${f.status}`
).join('\n\n') || 'None'}

Ready for implementation. Please proceed with coding in priority order.`;

    return implementationPlan;
  }, []);

  const notifyFeatureAction = useCallback((action: string, feature: any, comment?: string) => {
    const message: ChatMessage = {
      type: 'dashboard-update',
      timestamp: new Date().toISOString(),
      data: { action, feature, comment }
    };
    
    sendToChat(message);
  }, [sendToChat]);

  return {
    sendToChat,
    getSessionSummary,
    exportForImplementation,
    notifyFeatureAction
  };
};