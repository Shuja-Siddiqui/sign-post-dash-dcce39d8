import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Phone, Mail } from 'lucide-react';

interface AdminContact {
  name: string;
  phone: string;
  email: string;
}

interface DeactivatedAccountModalProps {
  isOpen: boolean;
  onLogout: () => void;
}

const DeactivatedAccountModal = ({ isOpen, onLogout }: DeactivatedAccountModalProps) => {
  const [adminContacts, setAdminContacts] = useState<AdminContact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      fetchAdminContacts();
    }
  }, [isOpen]);

  const fetchAdminContacts = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('name, phone')
        .eq('role', 'admin')
        .eq('is_active', true);

      if (error) throw error;

      // Mock email addresses since we don't store them in profiles
      const contactsWithEmail = (data || []).map((admin, index) => ({
        name: admin.name || 'Admin',
        phone: admin.phone || 'N/A',
        email: `admin${index + 1}@signpostdash.com`
      }));

      setAdminContacts(contactsWithEmail);
    } catch (error) {
      console.error('Error fetching admin contacts:', error);
      // Fallback admin contact
      setAdminContacts([
        {
          name: 'SignPostDash Support',
          phone: '1-800-SIGNPOST',
          email: 'support@signpostdash.com'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2 text-red-600">
            <AlertTriangle className="h-6 w-6" />
            <span>Account Deactivated</span>
          </DialogTitle>
          <DialogDescription className="text-center space-y-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 my-4">
              <p className="text-gray-700 font-medium">
                Your installer account has been temporarily deactivated.
              </p>
              <p className="text-gray-600 text-sm mt-2">
                You cannot access any job management features until your account is reactivated.
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="font-semibold text-gray-900">Contact Administration</h4>
              <p className="text-sm text-gray-600">
                Please contact one of our administrators to reactivate your account:
              </p>

              {loading ? (
                <div className="text-center py-4">
                  <div className="text-sm text-gray-500">Loading admin contacts...</div>
                </div>
              ) : (
                <div className="space-y-3">
                  {adminContacts.map((admin, index) => (
                    <div key={index} className="bg-gray-50 rounded-lg p-3 text-left">
                      <div className="flex items-center justify-between mb-2">
                        <h5 className="font-medium text-gray-900">{admin.name}</h5>
                        <Badge variant="outline">Admin</Badge>
                      </div>
                      
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 text-sm">
                          <Phone className="h-3 w-3 text-gray-400" />
                          <a 
                            href={`tel:${admin.phone}`}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            {admin.phone}
                          </a>
                        </div>
                        <div className="flex items-center space-x-2 text-sm">
                          <Mail className="h-3 w-3 text-gray-400" />
                          <a 
                            href={`mailto:${admin.email}`}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            {admin.email}
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t pt-4 mt-6">
              <p className="text-xs text-gray-500 mb-4">
                For immediate assistance, please call during business hours (9 AM - 6 PM EST).
              </p>
              
              <Button 
                onClick={onLogout}
                variant="outline" 
                className="w-full"
              >
                Sign Out
              </Button>
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
};

export default DeactivatedAccountModal;