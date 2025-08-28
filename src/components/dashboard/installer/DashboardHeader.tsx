
import { Button } from "@/components/ui/button";
import { User } from "@/types/auth";
import { Profile, useAuth } from "@/hooks/useAuth";
import ProfileDialog from "@/components/profile/ProfileDialog";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { Crown } from "lucide-react";
import { useState, useEffect } from "react";

interface DashboardHeaderProps {
  user: User;
  onLogout: () => void;
}

const DashboardHeader = ({ user, onLogout }: DashboardHeaderProps) => {
  const { profile } = useAuth();

  const handleSignOut = async () => {
    console.log('Dashboard header sign out clicked');
    onLogout();
  };

  const handleProfileUpdate = (updatedProfile: Profile) => {
    // Profile will be refreshed by useAuth hook automatically
  };

  return (
    <div className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {profile && (
              <ProfileAvatar
                profile={profile}
                onProfileUpdate={handleProfileUpdate}
                size="md"
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-gray-900">Welcome back, {user.name.split(' ')[0]}!</h1>
                {profile?.role === 'agent' && (
                  <div title={`${profile?.tier || 'basic'} Agent`} className="flex items-center gap-1">
                    <Crown className={profile?.tier === 'premium' ? "text-blue-500" : "text-gray-400"} size={18} />
                    <span className="text-xs text-gray-500">({profile?.tier || 'basic'})</span>
                  </div>
                )}
              </div>
              <p className="text-sm text-gray-600">{user.company}</p>
              <p className="text-xs text-gray-500">Role: {user.role}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {profile && (
              <ProfileDialog
                profile={profile}
                onProfileUpdate={handleProfileUpdate}
              />
            )}
            <Button
              onClick={handleSignOut}
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardHeader;
