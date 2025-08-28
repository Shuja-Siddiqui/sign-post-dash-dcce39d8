import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, X } from "lucide-react";

interface RiderInputProps {
  riders: string[];
  onRidersChange: (riders: string[]) => void;
  maxRiders?: number;
}

export const RiderInput: React.FC<RiderInputProps> = ({ 
  riders, 
  onRidersChange, 
  maxRiders = 5 
}) => {
  const [currentInput, setCurrentInput] = useState("");

  const addRider = () => {
    const trimmedInput = currentInput.trim();
    if (trimmedInput && !riders.includes(trimmedInput) && riders.length < maxRiders) {
      onRidersChange([...riders, trimmedInput]);
      setCurrentInput("");
    }
  };

  const removeRider = (indexToRemove: number) => {
    onRidersChange(riders.filter((_, index) => index !== indexToRemove));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addRider();
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Add small signs that go under the main sign (e.g., "Pool", "Garden", "For Rent")
      </p>
      
      <div className="flex gap-2">
        <Input
          value={currentInput}
          onChange={(e) => setCurrentInput(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Enter rider text (e.g., Pool, Garden)"
          className="flex-1"
          maxLength={50}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={addRider}
          disabled={!currentInput.trim() || riders.includes(currentInput.trim()) || riders.length >= maxRiders}
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>

      {riders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {riders.map((rider, index) => (
            <Badge key={index} variant="secondary" className="flex items-center gap-1">
              {rider}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto p-0 ml-1"
                onClick={() => removeRider(index)}
              >
                <X className="w-3 h-3" />
              </Button>
            </Badge>
          ))}
        </div>
      )}

      {riders.length >= maxRiders && (
        <p className="text-sm text-muted-foreground">
          Maximum {maxRiders} riders allowed
        </p>
      )}
    </div>
  );
};