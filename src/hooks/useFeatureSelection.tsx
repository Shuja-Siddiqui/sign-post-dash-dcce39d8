import { useState, useEffect } from "react";

export interface Feature {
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

export interface CategoryComment {
  category: string;
  comment: string;
}

const INITIAL_FEATURES: Feature[] = [
  // 🎯 AI-Powered Customer Experience  
  { id: "smart-property-analysis", name: "Smart Property Analysis", description: "AI analyzes property photos/address to suggest optimal sign placement locations automatically", priority: "High", category: "🎯 AI-Powered Customer Experience", selected: false, status: "done" },
  { id: "dynamic-pricing-engine", name: "Dynamic Pricing Engine", description: "Real-time pricing based on location difficulty, soil conditions, and demand", priority: "High", category: "🎯 AI-Powered Customer Experience", selected: false, status: "pending" },
  { id: "predictive-scheduling", name: "Predictive Scheduling", description: "AI suggests best installation dates based on weather, installer availability, and logistics", priority: "High", category: "🎯 AI-Powered Customer Experience", selected: false, status: "pending" },
  { id: "instant-quotes", name: "Instant Quotes", description: "One-click pricing with property address input (no manual estimation needed)", priority: "High", category: "🎯 AI-Powered Customer Experience", selected: false, status: "pending" },

  // 🚀 Complete Installation Automation
  { id: "one-click-ordering", name: "One-Click Ordering", description: "Streamlined process - address → AI placement suggestions → instant booking", priority: "High", category: "🚀 Complete Installation Automation", selected: false, status: "pending" },
  { id: "automated-communications", name: "Automated Customer Communications", description: "SMS/email updates at each stage (scheduled, in-route, completed, etc.)", priority: "High", category: "🚀 Complete Installation Automation", selected: false, status: "pending" },
  { id: "instant-photo-verification", name: "Instant Photo Verification", description: "Installers take completion photos that auto-verify installation quality", priority: "Medium", category: "🚀 Complete Installation Automation", selected: false, status: "pending" },
  { id: "digital-completion-reports", name: "Digital Completion Reports", description: "Auto-generated reports with before/after photos, GPS coordinates, and completion certificates", priority: "Medium", category: "🚀 Complete Installation Automation", selected: false, status: "pending" },

  // 📱 Advanced Mobile & Field Technology
  { id: "offline-mobile-app", name: "Offline-Capable Mobile App", description: "Works without internet for remote installation sites", priority: "High", category: "📱 Advanced Mobile & Field Technology", selected: false, status: "pending" },
  { id: "gps-auto-checkin", name: "GPS Auto-Check-in", description: "Automatic arrival confirmation when installer reaches job site", priority: "Medium", category: "📱 Advanced Mobile & Field Technology", selected: false, status: "pending" },
  { id: "dig-safe-integration", name: "Dig-Safe Integration", description: "Automatic utility marking requests and clearance tracking", priority: "Medium", category: "📱 Advanced Mobile & Field Technology", selected: false, status: "pending" },
  { id: "weather-smart-rescheduling", name: "Weather-Smart Rescheduling", description: "Auto-reschedule installations based on weather conditions", priority: "Medium", category: "📱 Advanced Mobile & Field Technology", selected: false, status: "pending" },

  // 🎨 Computer Vision & AI Recognition
  { id: "property-assessment-ai", name: "Property Assessment AI", description: "Upload property photo → AI identifies best sign placement spots", priority: "High", category: "🎨 Computer Vision & AI Recognition", selected: false, status: "pending" },
  { id: "installation-quality-check", name: "Installation Quality Check", description: "AI verifies sign placement meets standards from completion photos", priority: "Medium", category: "🎨 Computer Vision & AI Recognition", selected: false, status: "pending" },
  { id: "damage-detection", name: "Damage Detection", description: "AI identifies existing signs needing replacement/repair from photos", priority: "Medium", category: "🎨 Computer Vision & AI Recognition", selected: false, status: "pending" },
  { id: "sign-type-recognition", name: "Sign Type Recognition", description: "AI suggests optimal sign types based on property characteristics", priority: "Low", category: "🎨 Computer Vision & AI Recognition", selected: false, status: "pending" },

  // 💼 Business Growth & Market Domination
  { id: "crm-integration-hub", name: "CRM Integration Hub", description: "Connect with major real estate platforms (MLS, Zillow, etc.)", priority: "High", category: "💼 Business Growth & Market Domination", selected: false, status: "pending" },
  { id: "automated-lead-generation", name: "Automated Lead Generation", description: "Integration with real estate listing platforms for instant job opportunities", priority: "High", category: "💼 Business Growth & Market Domination", selected: false, status: "pending" },
  { id: "referral-loyalty-system", name: "Referral & Loyalty System", description: "Automated agent/installer reward programs with performance tracking", priority: "Medium", category: "💼 Business Growth & Market Domination", selected: false, status: "pending" },
  { id: "white-label-platform", name: "White-Label Platform", description: "Allow real estate companies to brand the service as their own", priority: "Low", category: "💼 Business Growth & Market Domination", selected: false, status: "pending" },
  { id: "interactive-territory-map", name: "Interactive Territory Management Map", description: "Visual territory assignment system with interactive county/zip code selection, installer coverage visualization, territory conflict detection, and coverage gap analysis to inspire nationwide expansion and recruitment", priority: "High", category: "💼 Business Growth & Market Domination", selected: false, status: "pending" },

  // 📊 Advanced Analytics & Intelligence
  { id: "predictive-market-analysis", name: "Predictive Market Analysis", description: "Identify high-opportunity areas before competition", priority: "Medium", category: "📊 Advanced Analytics & Intelligence", selected: false, status: "pending" },
  { id: "installer-performance-ai", name: "Installer Performance AI", description: "Machine learning optimization of installer routes and assignments", priority: "Medium", category: "📊 Advanced Analytics & Intelligence", selected: false, status: "pending" },
  { id: "customer-behavior-prediction", name: "Customer Behavior Prediction", description: "Anticipate repeat business and upsell opportunities", priority: "Low", category: "📊 Advanced Analytics & Intelligence", selected: false, status: "pending" },
  { id: "competitive-intelligence", name: "Competitive Intelligence Dashboard", description: "Track market share and competitor pricing in real-time", priority: "Low", category: "📊 Advanced Analytics & Intelligence", selected: false, status: "pending" },

  // 🌟 Revolutionary Differentiators
  { id: "instant-sign-network", name: "Instant Sign Network Effect", description: "Connect property signs to create neighborhood visibility networks", priority: "Low", category: "🌟 Revolutionary Differentiators", selected: false, status: "pending" },
  { id: "smart-sign-technology", name: "Smart Sign Technology", description: "IoT-enabled signs that report damage, theft, or removal needs", priority: "Low", category: "🌟 Revolutionary Differentiators", selected: false, status: "pending" },
  { id: "ar-property-visualization", name: "AR Property Visualization", description: "Allow agents to see sign placement options through phone camera", priority: "Medium", category: "🌟 Revolutionary Differentiators", selected: false, status: "pending" },
  { id: "blockchain-verification", name: "Blockchain Installation Verification", description: "Immutable proof of installation for warranty/insurance purposes", priority: "Low", category: "🌟 Revolutionary Differentiators", selected: false, status: "pending" },

  // ⚡ Growth Acceleration Features
  { id: "viral-referral-engine", name: "Viral Referral Engine", description: "Built-in social sharing and referral incentives for explosive growth", priority: "Medium", category: "⚡ Growth Acceleration Features", selected: false, status: "pending" },
  { id: "franchise-territory-management", name: "Franchise/Territory Management", description: "Enable rapid geographic expansion with territory tools", priority: "Low", category: "⚡ Growth Acceleration Features", selected: false, status: "pending" },
  { id: "api-marketplace", name: "API Marketplace", description: "Allow third-party integrations to build ecosystem around SignPostDash", priority: "Low", category: "⚡ Growth Acceleration Features", selected: false, status: "pending" },
  { id: "multi-language-support", name: "Multi-Language Support", description: "Expand to diverse markets with automated translations", priority: "Low", category: "⚡ Growth Acceleration Features", selected: false, status: "pending" },
];

const STORAGE_KEY = "feature-planning-data";

export const useFeatureSelection = () => {
  const [features, setFeatures] = useState<Feature[]>(INITIAL_FEATURES);
  const [categoryComments, setCategoryComments] = useState<CategoryComment[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.features) setFeatures(data.features);
        if (data.categoryComments) setCategoryComments(data.categoryComments);
      } catch (error) {
        console.error("Error loading saved data:", error);
      }
    }
  }, []);

  // Save to localStorage whenever data changes
  useEffect(() => {
    const dataToSave = {
      features,
      categoryComments,
      lastUpdated: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
  }, [features, categoryComments]);

  const toggleFeature = (featureId: string) => {
    setFeatures(prev => 
      prev.map(feature => 
        feature.id === featureId 
          ? { ...feature, selected: !feature.selected }
          : feature
      )
    );
  };

  const updateFeaturePriority = (featureId: string, priority: Feature["priority"]) => {
    setFeatures(prev => 
      prev.map(feature => 
        feature.id === featureId 
          ? { ...feature, priority }
          : feature
      )
    );
  };

  const updateFeatureStatus = (featureId: string, status: Feature["status"]) => {
    setFeatures(prev => prev.map(feature => 
      feature.id === featureId 
        ? { ...feature, status, selected: status === "approved" }
        : feature
    ));
  };

  const updateFeatureComment = (featureId: string, comment: string) => {
    setFeatures(prev => prev.map(feature => 
      feature.id === featureId 
        ? { ...feature, comment }
        : feature
    ));
  };

  const addToDiscussionHistory = (featureId: string, message: string) => {
    setFeatures(prev => prev.map(feature => 
      feature.id === featureId 
        ? { 
            ...feature, 
            discussionHistory: [...(feature.discussionHistory || []), message],
            status: "discussing"
          }
        : feature
    ));
  };

  const updateChatContext = (featureId: string, context: {
    lastDiscussion?: string;
    requirements?: string[];
    clarifications?: string[];
  }) => {
    setFeatures(prev => prev.map(feature => 
      feature.id === featureId 
        ? { 
            ...feature, 
            chatContext: {
              ...feature.chatContext,
              ...context
            }
          }
        : feature
    ));
  };

  const updateCategoryComment = (category: string, comment: string) => {
    setCategoryComments(prev => {
      const existing = prev.find(c => c.category === category);
      if (existing) {
        return prev.map(c => 
          c.category === category ? { ...c, comment } : c
        );
      } else {
        return [...prev, { category, comment }];
      }
    });
  };

  const getCategoryComment = (category: string) => {
    return categoryComments.find(c => c.category === category)?.comment || "";
  };

  const getSelectedFeatures = () => {
    return features.filter(f => f.selected);
  };

  const getApprovedFeatures = () => {
    return features.filter(f => f.status === "approved");
  };

  const getDiscussingFeatures = () => {
    return features.filter(f => f.status === "discussing");
  };

  const getDoneFeatures = () => {
    return features.filter(f => f.status === "done");
  };

  const getFeaturesByStatus = (status: Feature["status"]) => {
    return features.filter(f => f.status === status);
  };

  const getFeaturesByCategory = (category: string) => {
    return features.filter(f => f.category === category);
  };

  const getCategories = () => {
    return Array.from(new Set(features.map(f => f.category)));
  };

  const resetAll = () => {
    setFeatures(INITIAL_FEATURES.map(f => ({ ...f, status: "pending" as const })));
    setCategoryComments([]);
  };

  const exportPlan = () => {
    const selectedFeatures = getSelectedFeatures();
    const data = {
      selectedFeatures,
      categoryComments,
      summary: {
        totalSelected: selectedFeatures.length,
        highPriority: selectedFeatures.filter(f => f.priority === "High").length,
        mediumPriority: selectedFeatures.filter(f => f.priority === "Medium").length,
        lowPriority: selectedFeatures.filter(f => f.priority === "Low").length,
      },
      exportedAt: new Date().toISOString(),
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `feature-plan-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Add new feature
  const addFeature = (newFeature: {
    name: string;
    description: string;
    category: string;
    priority: Feature["priority"];
  }) => {
    const feature: Feature = {
      id: Date.now().toString(),
      name: newFeature.name,
      description: newFeature.description,
      priority: newFeature.priority,
      category: newFeature.category,
      selected: false,
      status: "pending",
    };
    
    setFeatures(prev => [...prev, feature]);
  };

  // Bulk operations
  const approveAllSelected = () => {
    const selectedFeatures = features.filter(f => f.selected);
    
    setFeatures(prev => 
      prev.map(feature => 
        feature.selected 
          ? { ...feature, status: "approved" as const }
          : feature
      )
    );

    // Notify chat about bulk approval
    if (selectedFeatures.length > 0) {
      try {
        const implementationRequest = `🚀 IMPLEMENTATION REQUEST WITH CONTEXT
${selectedFeatures.length} features approved for implementation:

${selectedFeatures.map((f, i) => {
  const contextInfo = [];
  if (f.comment) contextInfo.push(`💬 Comment: ${f.comment}`);
  if (f.chatContext?.lastDiscussion) contextInfo.push(`🗨️ Last Discussion: ${f.chatContext.lastDiscussion}`);
  if (f.chatContext?.requirements?.length) contextInfo.push(`📋 Requirements: ${f.chatContext.requirements.join(', ')}`);
  if (f.chatContext?.clarifications?.length) contextInfo.push(`❓ Clarifications: ${f.chatContext.clarifications.join(', ')}`);
  if (f.discussionHistory?.length) contextInfo.push(`📝 Discussion History: ${f.discussionHistory.join(' | ')}`);
  
  return `${i + 1}. ${f.name} (${f.priority} priority)
   📄 Description: ${f.description}
   ${contextInfo.length > 0 ? contextInfo.join('\n   ') : ''}`;
}).join('\n\n')}

⚡ Please implement these features in priority order, considering all discussion context and requirements above.`;

        navigator.clipboard.writeText(implementationRequest);
        
        // Show toast notification using dynamic import
        import('sonner').then(({ toast }) => {
          toast.success(`${selectedFeatures.length} features ready for implementation! 🚀`, {
            description: "Implementation request copied to clipboard - paste in chat to proceed"
          });
        });
      } catch (error) {
        console.error('Failed to send implementation request:', error);
      }
    }
  };

  const clearCompleted = () => {
    setFeatures(prev => prev.filter(feature => feature.status !== "done"));
  };

  return {
    features,
    categoryComments,
    toggleFeature,
    updateFeaturePriority,
    updateCategoryComment,
    getCategoryComment,
    updateFeatureStatus,
    updateFeatureComment,
    addToDiscussionHistory,
    updateChatContext,
    getSelectedFeatures,
    getApprovedFeatures,
    getDiscussingFeatures,
    getDoneFeatures,
    getFeaturesByStatus,
    getFeaturesByCategory,
    getCategories,
    resetAll,
    exportPlan,
    addFeature,
    approveAllSelected,
    clearCompleted,
  };
};