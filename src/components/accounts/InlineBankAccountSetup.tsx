import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Building2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface InlineBankAccountSetupProps {
  userId: string;
  onBack: () => void;
  onAccountCreated: () => void;
}

const InlineBankAccountSetup = ({ userId, onBack, onAccountCreated }: InlineBankAccountSetupProps) => {
  const [formData, setFormData] = useState({
    businessType: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    businessName: '',
    taxId: '',
    address: {
      line1: '',
      city: '',
      state: '',
      postalCode: ''
    },
    dob: {
      day: '',
      month: '',
      year: ''
    }
  });
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleInputChange = (field: string, value: string) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent as keyof typeof prev] as any,
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Create the connect account first
      const { data: createData, error: createError } = await supabase.functions.invoke('create-connect-account', {
        body: { 
          userId,
          accountData: formData
        }
      });

      if (createError) throw createError;

      // Get Stripe onboarding URL
      const { data: onboardingData, error: onboardingError } = await supabase.functions.invoke('complete-connect-onboarding', {
        body: { userId }
      });

      if (onboardingError) throw onboardingError;

      if (onboardingData?.onboardingUrl) {
        // Open Stripe's hosted onboarding in popup window
        const popup = window.open(
          onboardingData.onboardingUrl, 
          'stripe-onboarding',
          'width=600,height=700,scrollbars=yes,resizable=yes'
        );

        toast({
          title: "Complete Setup",
          description: "Please complete your bank account setup in the popup window.",
        });

        // Listen for postMessage from popup
        const handleMessage = async (event: MessageEvent) => {
          if (event.data === 'stripe_onboarding_return') {
            window.removeEventListener('message', handleMessage);
            
            // Refresh account status
            try {
              const { data: refreshData } = await supabase.functions.invoke('refresh-connect-account', {
                body: { userId }
              });
              
              if (refreshData?.account?.payouts_enabled) {
                toast({
                  title: "Success!",
                  description: "Bank account setup completed and payouts enabled!",
                });
              } else {
                const requirements = refreshData?.account?.requirements?.currently_due || [];
                toast({
                  title: "Setup Incomplete",
                  description: requirements.length > 0 
                    ? `Please complete: ${requirements.join(', ')}`
                    : "Please complete all required information in Stripe to enable payouts.",
                  variant: "destructive"
                });
              }
              onAccountCreated();
            } catch (error) {
              console.error('Error refreshing account:', error);
              onAccountCreated();
            }
          } else if (event.data === 'stripe_onboarding_refresh') {
            window.removeEventListener('message', handleMessage);
            toast({
              title: "Setup Issue",
              description: "There was an issue with your setup. Please try again.",
              variant: "destructive"
            });
          }
        };

        window.addEventListener('message', handleMessage);

        // Fallback: Monitor popup for completion
        const checkClosed = setInterval(() => {
          if (popup?.closed) {
            clearInterval(checkClosed);
            window.removeEventListener('message', handleMessage);
            
            // Fallback refresh after popup closes (in case postMessage failed)
            setTimeout(async () => {
              try {
                const { data: refreshData } = await supabase.functions.invoke('refresh-connect-account', {
                  body: { userId }
                });
                
                if (refreshData?.account?.payouts_enabled) {
                  toast({
                    title: "Success!",
                    description: "Bank account setup completed and payouts enabled!",
                  });
                } else {
                  toast({
                    title: "Setup Status",
                    description: "Please check if your setup is complete. You may need to provide additional information.",
                  });
                }
                onAccountCreated();
              } catch (error) {
                console.error('Error refreshing account:', error);
                onAccountCreated();
              }
            }, 1000);
          }
        }, 1000);

        // Cleanup if popup doesn't close within 10 minutes
        setTimeout(() => {
          clearInterval(checkClosed);
          window.removeEventListener('message', handleMessage);
          if (popup && !popup.closed) {
            popup.close();
          }
        }, 600000);
      }
    } catch (error: any) {
      console.error('Error creating connect account:', error);
      const message = error?.message || error?.error?.message || error?.toString?.() || 'Failed to create bank account. Please try again.';
      toast({
        title: "Error",
        description: message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center space-x-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <CardTitle className="flex items-center space-x-2">
            <Building2 className="w-5 h-5" />
            <span>Bank Account Setup</span>
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Business Type */}
          <div className="space-y-2">
            <Label htmlFor="businessType">Business Type</Label>
            <Select value={formData.businessType} onValueChange={(value) => handleInputChange('businessType', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select business type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="company">Company</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Personal Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) => handleInputChange('firstName', e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) => handleInputChange('lastName', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                required
              />
            </div>
          </div>

          {/* Date of Birth */}
          <div className="space-y-2">
            <Label>Date of Birth</Label>
            <div className="grid grid-cols-3 gap-2">
              <Select value={formData.dob.month} onValueChange={(value) => handleInputChange('dob.month', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => (
                    <SelectItem key={i + 1} value={(i + 1).toString().padStart(2, '0')}>
                      {new Date(0, i).toLocaleDateString('en', { month: 'long' })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={formData.dob.day} onValueChange={(value) => handleInputChange('dob.day', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Day" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 31 }, (_, i) => (
                    <SelectItem key={i + 1} value={(i + 1).toString().padStart(2, '0')}>
                      {i + 1}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={formData.dob.year} onValueChange={(value) => handleInputChange('dob.year', value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 80 }, (_, i) => {
                    const year = new Date().getFullYear() - 18 - i;
                    return (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Business Information (if company) */}
          {formData.businessType === 'company' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="businessName">Business Name</Label>
                <Input
                  id="businessName"
                  value={formData.businessName}
                  onChange={(e) => handleInputChange('businessName', e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="taxId">Tax ID (EIN)</Label>
                <Input
                  id="taxId"
                  value={formData.taxId}
                  onChange={(e) => handleInputChange('taxId', e.target.value)}
                  required
                />
              </div>
            </>
          )}

          {/* Address */}
          <div className="space-y-4">
            <Label className="text-base font-medium">Address</Label>
            <div className="space-y-2">
              <Input
                placeholder="Street Address"
                value={formData.address.line1}
                onChange={(e) => handleInputChange('address.line1', e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                placeholder="City"
                value={formData.address.city}
                onChange={(e) => handleInputChange('address.city', e.target.value)}
                required
              />
              <Input
                placeholder="State"
                value={formData.address.state}
                onChange={(e) => handleInputChange('address.state', e.target.value)}
                required
              />
              <Input
                placeholder="ZIP Code"
                value={formData.address.postalCode}
                onChange={(e) => handleInputChange('address.postalCode', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">
              Next step: Bank account and tax information will be collected securely through Stripe's hosted onboarding process.
            </p>
          </div>

          <div className="flex space-x-4">
            <Button type="button" variant="outline" onClick={onBack} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Creating Account...' : 'Continue to Bank Setup'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default InlineBankAccountSetup;