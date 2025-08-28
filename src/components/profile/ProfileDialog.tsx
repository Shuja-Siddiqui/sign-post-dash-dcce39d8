import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { User } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import InstallerTerritoryManagement from './InstallerTerritoryManagement';
import ProfileAvatar from './ProfileAvatar';
import SubscriptionTab from '../subscription/SubscriptionTab';
import { WebPushSettings } from '../notifications/WebPushSettings';
import AccountsSection from '../accounts/AccountsSection';
import JobRateSettings from '../admin/JobRateSettings';

interface ProfileDialogProps {
  profile: Profile;
  onProfileUpdate: (updatedProfile: Profile) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}

const ProfileDialog = ({ profile, onProfileUpdate, open, onOpenChange, showTrigger = true }: ProfileDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  
  // Use external open control if provided, otherwise use internal state
  const dialogOpen = open !== undefined ? open : isOpen;
  const setDialogOpen = onOpenChange || setIsOpen;
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: profile.name || '',
    phone: profile.phone || '',
    company: profile.company || '',
    ratePerJob: profile.rate_per_job || 0,
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const { toast } = useToast();

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleProfileAvatarUpdate = (updatedProfile: Profile) => {
    onProfileUpdate(updatedProfile);
    // Update form data to reflect any profile changes
    setFormData(prev => ({
      ...prev,
      name: updatedProfile.name || '',
      phone: updatedProfile.phone || '',
      company: updatedProfile.company || '',
      ratePerJob: updatedProfile.rate_per_job || 0
    }));
  };

  const handleSaveProfile = async () => {
    setIsLoading(true);
    try {
      // Update profile
      const updateData: any = {
        name: formData.name,
        phone: formData.phone,
        company: profile.role === 'agent' ? formData.company : profile.company,
        updated_at: new Date().toISOString()
      };
      
      // Add rate_per_job for installers
      if (profile.role === 'installer') {
        updateData.rate_per_job = formData.ratePerJob;
      }

      const { error } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('user_id', profile.user_id);

      if (error) throw error;

      // Update password if provided
      if (formData.newPassword && formData.newPassword === formData.confirmPassword) {
        const { error: passwordError } = await supabase.auth.updateUser({
          password: formData.newPassword
        });
        if (passwordError) throw passwordError;
      }

      const updatedProfile = {
        ...profile,
        name: formData.name,
        phone: formData.phone,
        company: profile.role === 'agent' ? formData.company : profile.company,
        rate_per_job: profile.role === 'installer' ? formData.ratePerJob : profile.rate_per_job
      };
      onProfileUpdate(updatedProfile);
      setDialogOpen(false);
      setFormData(prev => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));

      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated."
      });

    } catch (error) {
      console.error('Profile update error:', error);
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isPasswordValid = formData.newPassword === formData.confirmPassword && 
    (!formData.newPassword || formData.newPassword.length >= 6);

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {showTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <User className="w-4 h-4 mr-2" />
            Profile
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto w-[95vw] sm:w-full">
        <DialogHeader>
          <DialogTitle>Manage Profile</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="profile" className="w-full">
          <TabsList className={`grid w-full ${
            profile.role === 'installer' ? 'grid-cols-2 md:grid-cols-4' : 
            profile.role === 'agent' ? 'grid-cols-2 md:grid-cols-4' : 
            'grid-cols-3'
          }`}>
            <TabsTrigger value="profile" className="text-xs sm:text-sm">Profile Settings</TabsTrigger>
            <TabsTrigger value="settings" className="text-xs sm:text-sm">Settings</TabsTrigger>
            <TabsTrigger value="accounts" className="text-xs sm:text-sm">Accounts</TabsTrigger>
            {profile.role === 'installer' && (
              <TabsTrigger value="territory" className="text-xs sm:text-sm">Territory</TabsTrigger>
            )}
            {profile.role === 'agent' && (
              <TabsTrigger value="subscription" className="text-xs sm:text-sm">Subscription</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            {/* Avatar Section */}
            <div className="flex flex-col items-center space-y-4">
              <ProfileAvatar
                profile={profile}
                onProfileUpdate={handleProfileAvatarUpdate}
                size="lg"
                className="mb-2"
              />
              <p className="text-sm text-muted-foreground text-center">
                Click on your profile picture to upload, crop, and resize your image
              </p>
            </div>

            {/* Rate Per Job for Installers - Prominent Display */}
            {profile.role === 'installer' && (
              <div className="relative z-10 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-4 mb-6 shadow-lg">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                    <span className="text-sm font-medium text-blue-700">Current Rate</span>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-900">
                      ${profile.rate_per_job || 0}
                    </div>
                    <div className="text-xs text-blue-600">per job</div>
                  </div>
                </div>
              </div>
            )}

            {/* Profile Information */}
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="Enter your full name"
                />
              </div>

              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  placeholder="Enter your phone number"
                />
              </div>

              {profile.role === 'agent' && (
                <div>
                  <Label htmlFor="company">Company Name</Label>
                  <Input
                    id="company"
                    value={formData.company}
                    onChange={(e) => handleInputChange('company', e.target.value)}
                    placeholder="Enter your company name"
                  />
                </div>
              )}

              <div className="flex items-center space-x-2">
                <Badge variant="secondary">{profile.role}</Badge>
                <span className="text-sm text-muted-foreground">Role</span>
              </div>
            </div>

            {/* Password Section */}
            <div className="space-y-4 border-t pt-4">
              <h3 className="text-lg font-medium">Change Password</h3>
              
              <div>
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={formData.newPassword}
                  onChange={(e) => handleInputChange('newPassword', e.target.value)}
                  placeholder="Enter new password (min 6 characters)"
                />
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                  placeholder="Confirm new password"
                />
              </div>

              {formData.newPassword && !isPasswordValid && (
                <p className="text-sm text-destructive">
                  {formData.newPassword.length < 6 
                    ? "Password must be at least 6 characters" 
                    : "Passwords do not match"}
                </p>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-4">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSaveProfile} 
                disabled={isLoading || (formData.newPassword && !isPasswordValid)}
              >
                {isLoading ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="settings" className="space-y-4">
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium mb-4">Notification Settings</h3>
                <WebPushSettings />
              </div>
              
              {profile.role === 'admin' && (
                <div>
                  <h3 className="text-lg font-medium mb-4">Job Rate Settings</h3>
                  <JobRateSettings userId={profile.user_id} />
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="accounts" className="space-y-4">
            <AccountsSection profile={profile} />
          </TabsContent>

          {profile.role === 'installer' && (
            <TabsContent value="territory" className="space-y-4">
              <InstallerTerritoryManagement userId={profile.user_id} />
            </TabsContent>
          )}

          {profile.role === 'agent' && (
            <TabsContent value="subscription" className="space-y-4">
              <SubscriptionTab userId={profile.user_id} currentTier={profile.tier || 'basic'} />
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileDialog;