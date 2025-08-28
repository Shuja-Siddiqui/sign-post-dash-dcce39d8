import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Profile } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import CardsPaymentMethods from './CardsPaymentMethods';
import SubscriptionManagement from './SubscriptionManagement';
import PayoutManagement from './PayoutManagement';
import AdminAccountOverview from './AdminAccountOverview';

interface AccountsSectionProps {
  profile: Profile;
}

const AccountsSection = ({ profile }: AccountsSectionProps) => {
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState('cards');

  const getTabsConfig = () => {
    const baseTabs = [
      { value: 'cards', label: 'Cards & Payment' }
    ];

    if (profile.role === 'agent') {
      baseTabs.push({ value: 'subscriptions', label: 'Subscriptions' });
    }

    if (profile.role === 'installer') {
      baseTabs.push({ value: 'payouts', label: 'Payouts' });
    }

    if (profile.role === 'admin') {
      baseTabs.push(
        { value: 'payouts', label: 'Payouts' },
        { value: 'overview', label: 'Admin Overview' }
      );
    }

    return baseTabs;
  };

  const tabs = getTabsConfig();

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-4">Account Management</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Manage your payment methods, subscriptions, and payout settings
        </p>
      </div>

      {isMobile ? (
        <div className="space-y-4">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select account section" />
            </SelectTrigger>
            <SelectContent>
              {tabs.map((tab) => (
                <SelectItem key={tab.value} value={tab.value}>
                  {tab.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="mt-6">
            {activeTab === 'cards' && (
              <CardsPaymentMethods userId={profile.user_id} />
            )}
            
            {activeTab === 'subscriptions' && profile.role === 'agent' && (
              <SubscriptionManagement userId={profile.user_id} userRole={profile.role} />
            )}
            
            {activeTab === 'payouts' && (profile.role === 'installer' || profile.role === 'admin') && (
              <PayoutManagement userId={profile.user_id} userRole={profile.role} />
            )}
            
            {activeTab === 'overview' && profile.role === 'admin' && (
              <AdminAccountOverview userId={profile.user_id} userRole={profile.role} />
            )}
          </div>
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className={`grid w-full grid-cols-${tabs.length}`}>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="cards" className="space-y-4">
            <CardsPaymentMethods userId={profile.user_id} />
          </TabsContent>

          {profile.role === 'agent' && (
            <TabsContent value="subscriptions" className="space-y-4">
              <SubscriptionManagement userId={profile.user_id} userRole={profile.role} />
            </TabsContent>
          )}

          {(profile.role === 'installer' || profile.role === 'admin') && (
            <TabsContent value="payouts" className="space-y-4">
              <PayoutManagement userId={profile.user_id} userRole={profile.role} />
            </TabsContent>
          )}

          {profile.role === 'admin' && (
            <TabsContent value="overview" className="space-y-4">
              <AdminAccountOverview userId={profile.user_id} userRole={profile.role} />
            </TabsContent>
          )}
        </Tabs>
      )}
    </div>
  );
};

export default AccountsSection;