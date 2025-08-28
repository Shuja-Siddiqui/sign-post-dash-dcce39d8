import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useFeatureSelection, Feature } from "@/hooks/useFeatureSelection";
import FeatureItem from "./FeatureItem";

interface FeatureCategorySectionProps {
  category: string;
  onDiscuss?: (feature: any, comment: string) => void;
}

const FeatureCategorySection = ({ category, onDiscuss }: FeatureCategorySectionProps) => {
  const {
    getFeaturesByCategory,
    getCategoryComment,
    updateCategoryComment,
  } = useFeatureSelection();

  const [isOpen, setIsOpen] = React.useState(true);
  const features = getFeaturesByCategory(category);
  const approvedCount = features.filter(f => f.status === "approved").length;
  const discussingCount = features.filter(f => f.status === "discussing").length;
  const doneCount = features.filter(f => f.status === "done").length;
  const comment = getCategoryComment(category);

  const getPriorityVariant = (priority: Feature["priority"]) => {
    switch (priority) {
      case "High":
        return "destructive";
      case "Medium":
        return "secondary";
      case "Low":
        return "outline";
      default:
        return "outline";
    }
  };

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      "Core Platform": "⚡",
      "Agent Features": "🏠",
      "Installer Features": "🔧", 
      "Maker Features": "🏭",
      "Admin Features": "👑",
      "Maps & Location": "🗺️",
      "Communication": "💬",
      "Advanced Features": "🚀"
    };
    return icons[category] || "📋";
  };

  return (
    <Card className="w-full">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="text-2xl">{getCategoryIcon(category)}</div>
                <div>
                  <CardTitle className="text-lg">{category}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {approvedCount} approved • {discussingCount} discussing • {doneCount} done • {features.length} total
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {approvedCount > 0 && (
                  <Badge variant="secondary">
                    {approvedCount} approved
                  </Badge>
                )}
                {discussingCount > 0 && (
                  <Badge variant="outline">
                    {discussingCount} discussing
                  </Badge>
                )}
                {doneCount > 0 && (
                  <Badge variant="secondary" className="bg-purple-100 text-purple-700">
                    {doneCount} done
                  </Badge>
                )}
                {isOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="space-y-4">
            {/* Features List */}
            <div className="space-y-3">
              {features.map((feature) => (
                <FeatureItem 
                  key={feature.id} 
                  feature={feature} 
                  onDiscuss={onDiscuss}
                />
              ))}
            </div>

            {/* Category Comments */}
            <div className="border-t pt-4">
              <label className="text-sm font-medium text-foreground mb-2 block">
                Category Notes & Comments
              </label>
              <Textarea
                placeholder={`Add your thoughts about ${category} features...`}
                value={comment}
                onChange={(e) => updateCategoryComment(category, e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
};

export default FeatureCategorySection;