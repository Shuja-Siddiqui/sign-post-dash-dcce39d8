import { useState, useRef } from "react";
import { Label } from "@/components/ui/label";
import { Home } from "lucide-react";

interface PropertyLayoutSelectorProps {
  onLocationSelect: (positions: { x: number; y: number }[]) => void;
  selectedPositions?: { x: number; y: number }[];
  maxPosts: number;
}

const PropertyLayoutSelector = ({ onLocationSelect, selectedPositions, maxPosts }: PropertyLayoutSelectorProps) => {
  const [clickPositions, setClickPositions] = useState<{ x: number; y: number }[]>(selectedPositions || []);
  const [isDragging, setIsDragging] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (clickPositions.length >= maxPosts || isDragging !== null) return;
    
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    
    const position = { x, y };
    const newPositions = [...clickPositions, position];
    setClickPositions(newPositions);
    onLocationSelect(newPositions);
  };

  const handleMouseDown = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDragging(index);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging === null || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    
    const newPositions = [...clickPositions];
    newPositions[isDragging] = { x, y };
    setClickPositions(newPositions);
    onLocationSelect(newPositions);
  };

  const handleMouseUp = () => {
    setIsDragging(null);
  };

  const removePosition = (index: number) => {
    const newPositions = clickPositions.filter((_, i) => i !== index);
    setClickPositions(newPositions);
    onLocationSelect(newPositions);
  };

  return (
    <div className="space-y-3">
      <Label className="text-base font-medium flex items-center">
        <Home className="w-4 h-4 mr-2" />
        Post Placement Location
      </Label>
      <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
        <p className="text-sm text-gray-600 mb-3">
          Click on the property layout below to place up to {maxPosts} post{maxPosts > 1 ? 's' : ''} (drag posts to move them, click to remove them):
        </p>
        
        {/* Property Layout */}
        <div 
          ref={containerRef}
          className="relative w-full h-48 bg-green-100 border-2 border-green-300 rounded-lg cursor-crosshair select-none"
          onClick={handleClick}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Property boundaries */}
          <div className="absolute inset-2 border-2 border-dashed border-gray-400 rounded">
            
            {/* House representation */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <div className="w-16 h-12 bg-gray-300 border-2 border-gray-500 rounded shadow-md relative">
                {/* Front door indicator */}
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-2 h-3 bg-brown-600 border border-brown-800"></div>
                {/* Windows */}
                <div className="absolute top-1 left-1 w-2 h-2 bg-blue-200 border border-blue-400"></div>
                <div className="absolute top-1 right-1 w-2 h-2 bg-blue-200 border border-blue-400"></div>
              </div>
              
              {/* Front yard indicator */}
              <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 text-xs text-gray-600 font-medium">
                FRONT
              </div>
            </div>

            {/* Street representation */}
            <div className="absolute bottom-0 left-0 right-0 h-4 bg-gray-400 border-t-2 border-gray-600">
              <div className="flex items-center justify-center h-full">
                <div className="w-full h-0.5 bg-yellow-300"></div>
              </div>
            </div>

            {/* Post placement dots */}
            {clickPositions.map((position, index) => (
              <div 
                key={index}
                className={`absolute w-3 h-3 bg-red-500 border-2 border-red-700 rounded-full transform -translate-x-1/2 -translate-y-1/2 shadow-lg hover:bg-red-600 ${
                  isDragging === index ? 'cursor-grabbing z-10' : 'cursor-grab'
                }`}
                style={{ 
                  left: `${position.x}%`, 
                  top: `${position.y}%` 
                }}
                onMouseDown={(e) => handleMouseDown(index, e)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isDragging === null) {
                    removePosition(index);
                  }
                }}
              >
                <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs text-red-700 font-medium whitespace-nowrap pointer-events-none">
                  Post {index + 1}
                </div>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="absolute bottom-2 right-2 text-xs text-gray-500">
            <div className="bg-white p-2 rounded border shadow-sm">
              <div className="flex items-center space-x-1 mb-1">
                <div className="w-2 h-2 bg-gray-300 border border-gray-500"></div>
                <span>House</span>
              </div>
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-gray-400 border border-gray-600"></div>
                <span>Street</span>
              </div>
            </div>
          </div>
        </div>

        {clickPositions.length > 0 && (
          <p className="text-sm text-green-700 mt-2 font-medium">
            ✓ {clickPositions.length} post placement{clickPositions.length > 1 ? 's' : ''} selected
          </p>
        )}
      </div>
    </div>
  );
};

export default PropertyLayoutSelector;