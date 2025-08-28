import React, { useState, useEffect } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Camera, Loader2 } from 'lucide-react';
import { Profile, useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import ProfileImageCropper from './ProfileImageCropper';
import { cn } from '@/lib/utils';

interface ProfileAvatarProps {
  profile: Profile;
  onProfileUpdate: (updatedProfile: Profile) => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const ProfileAvatar = ({ 
  profile, 
  onProfileUpdate, 
  size = 'md',
  className 
}: ProfileAvatarProps) => {
  const [isCropperOpen, setIsCropperOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState(profile.avatar_url);
  const { toast } = useToast();
  const { refreshProfile } = useAuth();

  // Set up real-time subscription for profile updates
  useEffect(() => {
    if (!profile.user_id) return;
    
    const channel = supabase
      .channel(`profile-updates-${profile.user_id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `user_id=eq.${profile.user_id}`
        },
        (payload) => {
          const newProfile = payload.new as Profile;
          if (newProfile.avatar_url) {
            setCurrentAvatarUrl(newProfile.avatar_url);
            onProfileUpdate(newProfile);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile.user_id]); // Only depend on user_id to prevent unnecessary re-subscriptions

  // Update local state when profile prop changes
  useEffect(() => {
    if (profile.avatar_url !== currentAvatarUrl) {
      setCurrentAvatarUrl(profile.avatar_url);
    }
  }, [profile.avatar_url]);

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10', 
    lg: 'w-24 h-24'
  };

  const cameraIconSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-6 h-6'
  };

  const cameraBgSizes = {
    sm: 'w-6 h-6 -bottom-1 -right-1',
    md: 'w-7 h-7 -bottom-1.5 -right-1.5',
    lg: 'w-10 h-10 -bottom-2 -right-2'
  };

  const uploadAvatar = async (imageBlob: Blob) => {
    setIsUploading(true);
    
    try {
      // Convert blob to file
      const file = new File([imageBlob], 'avatar.jpg', { type: 'image/jpeg' });
      const fileName = `${profile.user_id}/avatar.jpg`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('profiles')
        .upload(fileName, file, { 
          upsert: true,
          contentType: 'image/jpeg'
        });

      if (uploadError) {
        throw uploadError;
      }

      // Get public URL with timestamp for cache busting
      const { data } = supabase.storage
        .from('profiles')
        .getPublicUrl(fileName);

      const avatarUrl = `${data.publicUrl}?t=${Date.now()}`;

      // Update profile in database - real-time subscription will handle UI update
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', profile.user_id);

      if (updateError) {
        throw updateError;
      }

      toast({
        title: "Profile picture updated",
        description: "Your profile picture has been successfully updated."
      });

    } catch (error) {
      toast({
        title: "Upload failed",
        description: `Failed to update profile picture: ${error.message || 'Unknown error'}`,
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleAvatarClick = () => {
    if (!isUploading) {
      setIsCropperOpen(true);
    }
  };

  const getInitials = () => {
    return profile.name.split(' ').map(n => n[0]).join('').toUpperCase();
  };


  return (
    <>
      <div 
        className={cn("relative cursor-pointer group", className)}
        onClick={handleAvatarClick}
      >
        <Avatar className={cn(
          sizeClasses[size],
          "transition-all duration-200",
          isUploading && "opacity-70"
        )}>
          <AvatarImage 
            src={currentAvatarUrl} 
            className="object-cover"
            key={`${profile.user_id}-${currentAvatarUrl}`} // Force re-render when URL changes
            onLoad={() => {}}
            onError={() => {}}
          />
          <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-medium">
            {getInitials()}
          </AvatarFallback>
        </Avatar>
        
        {/* Camera icon overlay */}
        <div className={cn(
          "absolute bg-primary/90 text-primary-foreground rounded-full flex items-center justify-center border-2 border-background transition-all duration-300 opacity-30 group-hover:opacity-80 group-hover:scale-110",
          cameraBgSizes[size],
          isUploading && "animate-pulse"
        )}>
          <Camera className={cameraIconSizes[size]} />
        </div>

        {/* Loading overlay */}
        {isUploading && (
          <div className={cn(
            "absolute inset-0 bg-background/80 rounded-full flex items-center justify-center backdrop-blur-sm",
            sizeClasses[size]
          )}>
            <Loader2 className={cn(
              "animate-spin text-primary",
              size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-6 h-6'
            )} />
          </div>
        )}
      </div>

      <ProfileImageCropper
        isOpen={isCropperOpen}
        onClose={() => setIsCropperOpen(false)}
        onSave={uploadAvatar}
      />
    </>
  );
};

export default ProfileAvatar;