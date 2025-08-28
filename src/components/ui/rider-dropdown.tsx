import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChevronDown, X } from "lucide-react";

interface RiderDropdownProps {
  riders: string[];
  onRidersChange: (riders: string[]) => void;
  maxRiders?: number;
}

const RIDER_OPTIONS = [
  "POOL",
  "FOR RENT", 
  "CONTRACT PENDING",
  "SALE or RENT",
  "LAKEFRONT",
  "Garden"
];

export const RiderDropdown: React.FC<RiderDropdownProps> = ({ 
  riders, 
  onRidersChange, 
  maxRiders = 3 
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleRider = (rider: string) => {
    if (riders.includes(rider)) {
      onRidersChange(riders.filter(r => r !== rider));
    } else if (riders.length < maxRiders) {
      onRidersChange([...riders, rider]);
    }
  };

  const removeRider = (riderToRemove: string) => {
    onRidersChange(riders.filter(r => r !== riderToRemove));
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Add small signs that go under the main sign (e.g., "Pool", "Garden", "For Rent")
      </p>
      
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between bg-white"
            disabled={riders.length >= maxRiders}
          >
            <span>
              {riders.length === 0 
                ? "Select rider options..." 
                : `${riders.length} rider${riders.length > 1 ? 's' : ''} selected`
              }
            </span>
            <ChevronDown className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          className="w-80 p-4 bg-white border shadow-lg z-50"
          align="start"
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-gray-700">
              Select up to {maxRiders} riders:
            </div>
            {RIDER_OPTIONS.map((option) => {
              const isSelected = riders.includes(option);
              const isDisabled = !isSelected && riders.length >= maxRiders;
              
              return (
                <div 
                  key={option}
                  className={`flex items-center space-x-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer ${
                    isDisabled ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                  onClick={() => !isDisabled && toggleRider(option)}
                >
                  <Checkbox
                    id={`rider-${option}`}
                    checked={isSelected}
                    onCheckedChange={() => !isDisabled && toggleRider(option)}
                    disabled={isDisabled}
                  />
                  <Label 
                    htmlFor={`rider-${option}`}
                    className={`flex-1 cursor-pointer ${
                      isDisabled ? 'cursor-not-allowed' : ''
                    }`}
                  >
                    {option}
                  </Label>
                </div>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {riders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {riders.map((rider) => (
            <Badge key={rider} variant="secondary" className="flex items-center gap-1">
              {rider}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto p-0 ml-1"
                onClick={() => removeRider(rider)}
              >
                <X className="w-3 h-3" />
              </Button>
            </Badge>
          ))}
        </div>
      )}

      {riders.length >= maxRiders && (
        <p className="text-sm text-muted-foreground">
          Maximum {maxRiders} riders selected
        </p>
      )}
    </div>
  );
};