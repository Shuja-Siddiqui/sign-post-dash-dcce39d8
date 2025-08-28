import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { User, Phone, Mail, Building2, Check, X, Clock } from 'lucide-react';

interface PendingInstaller {
  user_id: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
  created_at: string;
}

interface InstallerRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestProcessed: () => void;
}

export const InstallerRequestsModal = ({ isOpen, onClose, onRequestProcessed }: InstallerRequestsModalProps) => {
  const [pendingInstallers, setPendingInstallers] = useState<PendingInstaller[]>([]);
  const [loading, setLoading] = useState(false);
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      fetchPendingInstallers();
    }
  }, [isOpen]);

  const fetchPendingInstallers = async () => {
    try {
      setLoading(true);
      
      // Get pending installers (inactive with installer role)
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, name, phone, company, created_at')
        .eq('role', 'installer')
        .eq('is_active', false)
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Get email addresses from auth.users for each profile
      const installersWithEmails: PendingInstaller[] = [];
      
      for (const profile of profiles || []) {
        const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(profile.user_id);
        
        if (!authError && authUser.user?.email) {
          installersWithEmails.push({
            ...profile,
            email: authUser.user.email
          });
        }
      }

      setPendingInstallers(installersWithEmails);
    } catch (error) {
      console.error('Error fetching pending installers:', error);
      toast({
        title: "Error",
        description: "Failed to fetch pending installer requests",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const processRequest = async (userId: string, action: 'approve' | 'reject') => {
    try {
      setProcessingIds(prev => new Set(prev).add(userId));

      const { data, error } = await supabase.functions.invoke('process-installer-request', {
        body: {
          userId,
          action
        }
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: data.message,
        variant: action === 'approve' ? "default" : "destructive"
      });

      // Remove the processed installer from the list
      setPendingInstallers(prev => prev.filter(installer => installer.user_id !== userId));
      onRequestProcessed();

    } catch (error) {
      console.error(`Error ${action}ing installer:`, error);
      toast({
        title: "Error",
        description: `Failed to ${action} installer request`,
        variant: "destructive"
      });
    } finally {
      setProcessingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(userId);
        return newSet;
      });
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Installer Account Requests
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
              <p className="text-muted-foreground">Loading requests...</p>
            </div>
          </div>
        ) : pendingInstallers.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-muted-foreground mb-2">
              <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
            </div>
            <h3 className="text-lg font-medium mb-2">No Pending Requests</h3>
            <p className="text-muted-foreground">
              All installer account requests have been processed.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-muted-foreground">
              {pendingInstallers.length} installer{pendingInstallers.length !== 1 ? 's' : ''} waiting for approval
            </p>

            {pendingInstallers.map((installer) => (
              <Card key={installer.user_id} className="border-l-4 border-l-orange-500">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-3">
                      {/* Header */}
                      <div className="flex items-center gap-2">
                        <User className="h-5 w-5 text-muted-foreground" />
                        <h3 className="font-semibold text-lg">{installer.name}</h3>
                        <Badge variant="outline" className="ml-auto">
                          Pending
                        </Badge>
                      </div>

                      {/* Contact Info */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="flex items-center gap-2 text-sm">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          <span>{installer.email}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Phone className="h-4 w-4 text-muted-foreground" />
                          <span>{installer.phone || 'Not provided'}</span>
                        </div>
                        {installer.company && (
                          <div className="flex items-center gap-2 text-sm md:col-span-2">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                            <span>{installer.company}</span>
                          </div>
                        )}
                      </div>

                      {/* Timestamp */}
                      <div className="text-xs text-muted-foreground">
                        Requested: {formatDate(installer.created_at)}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2 min-w-[100px]">
                      <Button
                        size="sm"
                        onClick={() => processRequest(installer.user_id, 'approve')}
                        disabled={processingIds.has(installer.user_id)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        {processingIds.has(installer.user_id) ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          <>
                            <Check className="h-4 w-4 mr-1" />
                            Approve
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => processRequest(installer.user_id, 'reject')}
                        disabled={processingIds.has(installer.user_id)}
                      >
                        {processingIds.has(installer.user_id) ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          <>
                            <X className="h-4 w-4 mr-1" />
                            Reject
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {installer !== pendingInstallers[pendingInstallers.length - 1] && (
                    <Separator className="mt-4" />
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};