import React, { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import ProfileDialog from "@/components/profile/ProfileDialog";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { User, Menu, LogOut, Plus, BadgeCheck } from "lucide-react"; // Added BadgeCheck for premium user indicator

interface DashboardHeaderProps {
  user: {
    id: string;
    name: string;
    company?: string;
  };
  onLogout: () => void;
  onNewOrder?: () => void; // Optional for agents
  title?: string;
}

const DashboardHeader = ({ user, onLogout, onNewOrder, title }: DashboardHeaderProps) => {
  const { profile } = useAuth();
  const isMobile = useIsMobile();
  const [showProfileDialog, setShowProfileDialog] = useState(false);

  const handleProfileUpdate = (updatedProfile: any) => {
    // Profile updated successfully
  };

  return (
    <div className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 py-4">
        {isMobile ? (
          /* Mobile Header Layout */
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Avatar className="h-8 w-8">
                <AvatarImage src={profile?.avatar_url || undefined} alt={user.name} />
                <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-1">
                  <h1 className="text-lg font-semibold text-gray-900">{user.name.split(' ')[0]}</h1>
                  {/* Premium user badge indicator */}
                  {profile?.tier === 'premium' && (
                    <BadgeCheck className="h-4 w-4 text-blue-500" />
                  )}
                </div>
                <p className="text-xs text-gray-600">{user.company}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <NotificationBell />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon">
                    <Menu className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => setShowProfileDialog(true)}>
                    <User className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  {onNewOrder && (
                    <DropdownMenuItem onClick={onNewOrder}>
                      <Plus className="mr-2 h-4 w-4" />
                      <span>New Order</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={onLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ) : (
          /* Desktop Header Layout */
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={profile?.avatar_url || undefined} alt={user.name} />
                <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-semibold text-gray-900">
                    {title || `Welcome back, ${user.name.split(' ')[0]}!`}
                  </h1>
                  {/* Premium user badge indicator */}
                  {profile?.tier === 'premium' && (
                    <BadgeCheck className="h-5 w-5 text-blue-500" />
                  )}
                </div>
                <p className="text-sm text-gray-600">{user.company}</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <NotificationBell />
              <Button
                variant="outline"
                onClick={() => setShowProfileDialog(true)}
                className="flex items-center space-x-2"
              >
                <User className="w-4 h-4" />
                <span>Profile</span>
              </Button>
              {onNewOrder && (
                <Button onClick={onNewOrder} className="flex items-center space-x-2">
                  <Plus className="w-4 h-4" />
                  <span>New Order</span>
                </Button>
              )}
              <Button variant="outline" onClick={onLogout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <ProfileDialog
        profile={profile || {
          id: '',
          user_id: user.id,
          name: user.name,
          phone: '',
          company: user.company || '',
          role: 'agent',
          rate_per_job: 0,
          is_active: true,
          avatar_url: '',
          tier: 'basic',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }}
        onProfileUpdate={handleProfileUpdate}
        open={showProfileDialog}
        onOpenChange={setShowProfileDialog}
        showTrigger={false}
      />
    </div>
  );
};

export default DashboardHeader;