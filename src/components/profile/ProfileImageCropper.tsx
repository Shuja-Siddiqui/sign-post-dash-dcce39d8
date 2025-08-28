import React, { useState, useRef, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Upload, RotateCw, ZoomIn, ZoomOut, Move, Save, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProfileImageCropperProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (croppedImageBlob: Blob) => void;
}

const ProfileImageCropper = ({ isOpen, onClose, onSave }: ProfileImageCropperProps) => {
  const [image, setImage] = useState<string | null>(null);
  const [scale, setScale] = useState([1]);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setImage(e.target?.result as string);
        setScale([1]);
        setRotation(0);
        setPosition({ x: 0, y: 0 });
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          setImage(e.target?.result as string);
          setScale([1]);
          setRotation(0);
          setPosition({ x: 0, y: 0 });
        };
        reader.readAsDataURL(file);
      }
    }
  }, []);

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  }, [position]);

  const handleDragMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  }, [isDragging, dragStart]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  const getCroppedImage = useCallback((): Promise<Blob> => {
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      const img = imageRef.current;
      if (!canvas || !img) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = 300; // Output size
      canvas.width = size;
      canvas.height = size;

      // Clear canvas
      ctx.clearRect(0, 0, size, size);

      // Create circular clipping path
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, 2 * Math.PI);
      ctx.clip();

      // Calculate image dimensions and positioning
      const imgSize = Math.min(img.naturalWidth, img.naturalHeight);
      const scaleFactor = scale[0];
      const drawSize = (size * scaleFactor);

      // Apply rotation and positioning
      ctx.translate(size / 2, size / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.translate(position.x * scaleFactor, position.y * scaleFactor);

      // Draw image
      ctx.drawImage(
        img,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize
      );

      ctx.restore();

      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
      }, 'image/jpeg', 0.9);
    });
  }, [scale, rotation, position]);

  const handleSave = async () => {
    const croppedBlob = await getCroppedImage();
    onSave(croppedBlob);
    onClose();
  };

  const handleClose = () => {
    setImage(null);
    setScale([1]);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit Profile Picture</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {!image ? (
            // Upload area
            <div 
              className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-12 text-center cursor-pointer hover:border-primary/50 transition-colors bg-muted/10 hover:bg-muted/20"
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onDragEnter={(e) => e.preventDefault()}
            >
              <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-lg font-medium mb-2">Upload Profile Picture</p>
              <p className="text-muted-foreground">
                Drag and drop an image here, or click to select
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Supports: JPG, PNG, GIF (max 10MB)
              </p>
            </div>
          ) : (
            // Editor
            <div className="space-y-4">
              {/* Preview area */}
              <div className="relative">
                <div 
                  className="w-80 h-80 mx-auto bg-gray-100 rounded-full overflow-hidden relative cursor-move border-4 border-primary"
                  onMouseDown={handleDragStart}
                  onMouseMove={handleDragMove}
                  onMouseUp={handleDragEnd}
                  onMouseLeave={handleDragEnd}
                >
                  {image && (
                    <img
                      ref={imageRef}
                      src={image}
                      alt="Preview"
                      className="absolute inset-0 w-full h-full object-cover"
                      style={{
                        transform: `scale(${scale[0]}) rotate(${rotation}deg) translate(${position.x}px, ${position.y}px)`,
                        transformOrigin: 'center'
                      }}
                      draggable={false}
                    />
                  )}
                  
                  {/* Crosshair */}
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute top-1/2 left-1/2 w-6 h-6 -mt-3 -ml-3">
                      <Move className="w-6 h-6 text-white drop-shadow-lg" />
                    </div>
                  </div>
                </div>

                {/* Hidden canvas for cropping */}
                <canvas ref={canvasRef} className="hidden" />
              </div>

              {/* Controls */}
              <div className="space-y-4 bg-muted/30 p-4 rounded-lg">
                {/* Zoom */}
                <div className="flex items-center space-x-4">
                  <ZoomOut className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <Slider
                      value={scale}
                      onValueChange={setScale}
                      min={0.5}
                      max={3}
                      step={0.1}
                      className="flex-1"
                    />
                  </div>
                  <ZoomIn className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm font-medium min-w-[3rem]">
                    {Math.round(scale[0] * 100)}%
                  </span>
                </div>

                {/* Rotation */}
                <div className="flex items-center space-x-4">
                  <RotateCw className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <Slider
                      value={[rotation]}
                      onValueChange={(value) => setRotation(value[0])}
                      min={-180}
                      max={180}
                      step={1}
                    />
                  </div>
                  <span className="text-sm font-medium min-w-[3rem]">
                    {rotation}°
                  </span>
                </div>

                {/* Reset button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setScale([1]);
                    setRotation(0);
                    setPosition({ x: 0, y: 0 });
                  }}
                  className="w-full"
                >
                  Reset
                </Button>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={!image}
            >
              <Upload className="w-4 h-4 mr-2" />
              {image ? 'Change Photo' : 'Select Photo'}
            </Button>

            <div className="flex space-x-2">
              <Button variant="outline" onClick={handleClose}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              {image && (
                <Button onClick={handleSave} className="bg-primary hover:bg-primary/90">
                  <Save className="w-4 h-4 mr-2" />
                  Save
                </Button>
              )}
            </div>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleFileSelect}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileImageCropper;