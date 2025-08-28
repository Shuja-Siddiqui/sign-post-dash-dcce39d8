import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, Phone, Mail, User } from 'lucide-react';

interface AdminContact {
  name: string;
  phone: string;
  email: string;
}

interface DeactivatedAccountModalProps {
  isOpen: boolean;
  onLogout: () => void;
}

export const DeactivatedAccountModal = ({ isOpen, onLogout }: DeactivatedAccountModalProps) => {
  const [adminContacts, setAdminContacts] = useState<AdminContact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      fetchAdminContacts();
    }
  }, [isOpen]);

  const fetchAdminContacts = async () => {
    try {
      setLoading(true);
      
      const { data: adminProfiles, error } = await supabase
        .from('profiles')
        .select('user_id, name, phone')
        .eq('role', 'admin')
        .eq('is_active', true);

      if (error) throw error;

      const contacts: AdminContact[] = [];
      
      for (const profile of adminProfiles || []) {
        const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(profile.user_id);
        
        if (!authError && authUser.user?.email) {
          contacts.push({
            name: profile.name || 'Admin',
            phone: profile.phone || 'Not provided',
            email: authUser.user.email
          });
        }
      }

      if (contacts.length === 0) {
        // Fallback admin contact
        contacts.push({
          name: 'Admin Support',
          phone: 'Contact via email',
          email: 'shuja.ur.rehman0094@gmail.com'
        });
      }

      setAdminContacts(contacts);
    } catch (error) {
      console.error('Error fetching admin contacts:', error);
      // Fallback admin contact
      setAdminContacts([
        {
          name: 'Admin Support',
          phone: 'Contact via email',
          email: 'shuja.ur.rehman0094@gmail.com'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-5 w-5" />
            Account Deactivated
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-center p-4 bg-red-50 rounded-lg border border-red-200">
            <p className="text-red-800 mb-2">
              Your account has been deactivated and requires administrator approval.
            </p>
            <p className="text-sm text-red-600">
              Please contact an administrator to reactivate your account.
            </p>
          </div>

          {loading ? (
            <div className="text-center py-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
              <p className="text-sm text-muted-foreground mt-2">Loading admin contacts...</p>
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="font-semibold text-sm">Contact Administrator:</h3>
              
              {adminContacts.map((contact, index) => (
                <Card key={index} className="border border-gray-200">
                  <CardContent className="p-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{contact.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{contact.phone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <a 
                          href={`mailto:${contact.email}`}
                          className="text-sm text-blue-600 hover:text-blue-800 underline"
                        >
                          {contact.email}
                        </a>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="pt-4 border-t">
            <Button 
              onClick={onLogout}
              variant="outline" 
              className="w-full"
            >
              Sign Out
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};