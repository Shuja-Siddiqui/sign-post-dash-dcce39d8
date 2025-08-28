// Quick debug component to test feature planning functionality
import React from 'react';
import { Button } from "@/components/ui/button";
import { useFeatureSelection } from "@/hooks/useFeatureSelection";

const DebugFeaturePlanning = () => {
  const { features, getCategories, getSelectedFeatures } = useFeatureSelection();
  
  return (
    <div className="p-4 border rounded">
      <h3 className="font-bold mb-2">Feature Planning Debug</h3>
      <p>Total features: {features.length}</p>
      <p>Categories: {getCategories().length}</p>
      <p>Selected: {getSelectedFeatures().length}</p>
      
      <div className="mt-2">
        <Button onClick={() => alert("Feature debugging disabled for security")}>
          Debug Features
        </Button>
      </div>
      
      {features.length === 0 && (
        <div className="text-red-500 mt-2">
          ⚠️ No features loaded! Check useFeatureSelection hook
        </div>
      )}
    </div>
  );
};

export default DebugFeaturePlanning;