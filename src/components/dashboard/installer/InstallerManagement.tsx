import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { User, Shield, ShieldCheck, Trash2, Eye, TrendingUp, TrendingDown, AlertTriangle, Edit, Check, X, DollarSign, Search, Clock } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { InstallerRequestsModal } from './InstallerRequestsModal';


interface Installer {
  user_id: string;
  name: string;
  company: string;
  phone: string;
  is_active: boolean;
  tier: 'basic' | 'premium';
  rate_per_job: number;
  avatar_url?: string;
  created_at: string;
}

interface TierSuggestion {
  installer_id: string;
  installer_name: string;
  current_tier: string;
  suggested_tier: string;
  reason: string;
  performance_percentage: number;
  total_jobs: number;
  current_overdue_count: number;
}

interface JobsOverview {
  installer_jobs_count: number;
  installer_jobs: any[];
  missed_opportunities_count: number;
  missed_opportunities: any[];
  installer_territories: string[];
}

const InstallerManagement = () => {
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [filteredInstallers, setFilteredInstallers] = useState<Installer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [tierSuggestions, setTierSuggestions] = useState<TierSuggestion[]>([]);
  const [selectedInstaller, setSelectedInstaller] = useState<Installer | null>(null);
  const [jobsOverview, setJobsOverview] = useState<JobsOverview | null>(null);
  const [showJobsModal, setShowJobsModal] = useState(false);
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [tempRate, setTempRate] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  useEffect(() => {
    fetchInstallers();
    fetchTierSuggestions();
    fetchPendingRequestCount();
  }, []);

  const fetchPendingRequestCount = async () => {
    try {
      const { count, error } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'installer')
        .eq('is_active', false);

      if (error) throw error;
      setPendingRequestCount(count || 0);
    } catch (error) {
      console.error('Error fetching pending request count:', error);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    
    if (!query.trim()) {
      setFilteredInstallers(installers);
      return;
    }

    const filtered = installers.filter(installer =>
      installer.name.toLowerCase().includes(query.toLowerCase()) ||
      installer.company?.toLowerCase().includes(query.toLowerCase()) ||
      installer.phone?.includes(query)
    );
    
    setFilteredInstallers(filtered);
  };

  useEffect(() => {
    setFilteredInstallers(installers);
  }, [installers]);

  const fetchInstallers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, name, company, phone, is_active, tier, rate_per_job, avatar_url, created_at')
        .eq('role', 'installer')
        .order('name');

      if (error) throw error;
      const installersData = (data || []) as Installer[];
      setInstallers(installersData);
      setFilteredInstallers(installersData);
    } catch (error) {
      console.error('Error fetching installers:', error);
      toast({
        title: "Error",
        description: "Failed to fetch installers",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchTierSuggestions = async () => {
    try {
      const { data, error } = await supabase.rpc('get_installer_tier_suggestions');
      if (error) throw error;
      
      // Filter out suggestions where current tier equals suggested tier
      const filteredSuggestions = (data || []).filter(
        (suggestion: TierSuggestion) => suggestion.current_tier !== suggestion.suggested_tier
      );
      setTierSuggestions(filteredSuggestions);
    } catch (error) {
      console.error('Error fetching tier suggestions:', error);
    }
  };

  const fetchInstallerJobs = async (installerId: string) => {
    try {
      // Get ALL installer jobs (regardless of status) - Left side
      const { data: installerJobs, error: installerError } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('user_id', installerId)
        .order('accepted_at', { ascending: false });

      if (installerError) throw installerError;

      // Get installer territories
      const { data: territories, error: territoriesError } = await supabase
        .from('installer_territories')
        .select(`
          territories (
            zip_codes
          )
        `)
        .eq('installer_id', installerId);

      if (territoriesError) throw territoriesError;

      // Flatten zip codes from all territories
      const allZipCodes = territories?.flatMap(t => t.territories?.zip_codes || []) || [];

      // Get all accepted jobs that were claimed by OTHER installers in this installer's territory - Right side
      const { data: missedJobs, error: missedError } = await supabase
        .from('accepted_jobs')
        .select(`
          *,
          available_jobs!inner(territory_zip_codes, agent_name, agent_company)
        `)
        .neq('user_id', installerId)
        .order('accepted_at', { ascending: false });

      if (missedError) throw missedError;

      // Filter missed jobs by territory zip codes
      const missedOpportunities = missedJobs?.filter(job => 
        job.available_jobs?.territory_zip_codes?.some((zip: string) => allZipCodes.includes(zip))
      ) || [];

      setJobsOverview({
        installer_jobs_count: installerJobs?.length || 0,
        installer_jobs: installerJobs || [],
        missed_opportunities_count: missedOpportunities.length,
        missed_opportunities: missedOpportunities,
        installer_territories: allZipCodes
      });
    } catch (error) {
      console.error('Error fetching installer jobs:', error);
      toast({
        title: "Error",
        description: "Failed to fetch installer jobs",
        variant: "destructive"
      });
    }
  };

  const updateInstallerStatus = async (installerId: string, isActive: boolean) => {
    try {
      const { error } = await supabase.rpc('admin_update_installer', {
        p_installer_id: installerId,
        p_is_active: isActive
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: `Installer ${isActive ? 'activated' : 'deactivated'} successfully`
      });

      fetchInstallers();
    } catch (error) {
      console.error('Error updating installer status:', error);
      toast({
        title: "Error",
        description: "Failed to update installer status",
        variant: "destructive"
      });
    }
  };

  const updateInstallerTier = async (installerId: string, tier: 'basic' | 'premium') => {
    try {
      const { error } = await supabase.rpc('admin_update_installer', {
        p_installer_id: installerId,
        p_tier: tier
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: `Installer tier updated to ${tier}`
      });

      fetchInstallers();
      fetchTierSuggestions();
    } catch (error) {
      console.error('Error updating installer tier:', error);
      toast({
        title: "Error",
        description: "Failed to update installer tier",
        variant: "destructive"
      });
    }
  };

  const deleteInstaller = async (installerId: string) => {
    try {
      const { error } = await supabase.rpc('admin_delete_installer', {
        p_installer_id: installerId
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Installer permanently deleted"
      });

      fetchInstallers();
      fetchTierSuggestions();
    } catch (error) {
      console.error('Error deleting installer:', error);
      toast({
        title: "Error",
        description: "Failed to delete installer",
        variant: "destructive"
      });
    }
  };

  const viewInstallerJobs = async (installer: Installer) => {
    setSelectedInstaller(installer);
    await fetchInstallerJobs(installer.user_id);
    setShowJobsModal(true);
  };

  const startEditingRate = (installer: Installer) => {
    setEditingRateId(installer.user_id);
    setTempRate(installer.rate_per_job || 0);
  };

  const cancelEditingRate = () => {
    setEditingRateId(null);
    setTempRate(0);
  };

  const updateInstallerRate = async (installerId: string) => {
    try {
      const { error } = await supabase.rpc('admin_update_installer_rate', {
        p_installer_id: installerId,
        p_rate: tempRate
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: `Rate updated to $${tempRate} per job`
      });

      setEditingRateId(null);
      setTempRate(0);
      fetchInstallers();
    } catch (error) {
      console.error('Error updating installer rate:', error);
      toast({
        title: "Error",
        description: "Failed to update installer rate",
        variant: "destructive"
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500';
      case 'claimed': return 'bg-blue-500';
      case 'scheduled': return 'bg-purple-500';
      case 'in_progress': return 'bg-orange-500';
      case 'completed': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-500';
      case 'normal': return 'bg-blue-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-lg">Loading installers...</div>
      </div>
    );
  }

  return (
    <div className={`${isMobile ? 'p-3' : 'p-6'} space-y-6`}>
      <div className="space-y-2">
        <h1 className={`font-bold ${isMobile ? 'text-lg' : 'text-3xl'}`}>Installer Management</h1>
        <p className={`text-muted-foreground ${isMobile ? 'text-xs' : 'text-sm'}`}>Manage installer accounts, view performance, and control access</p>
      </div>

      <div className="space-y-6">
        {/* Search Filter with Requests Button */}
        <div className={`flex items-center gap-3 ${isMobile ? 'flex-col' : 'flex-row'}`}>
          <div className={`relative ${isMobile ? 'w-full' : 'flex-1 max-w-md'}`}>
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder={isMobile ? "Search installers..." : "Search installers by name, company, or phone..."}
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button
            onClick={() => setShowRequestsModal(true)}
            variant="outline"
            className="flex items-center gap-2 flex-shrink-0"
          >
            <Clock className="h-4 w-4" />
            Requests
            {pendingRequestCount > 0 && (
              <Badge variant="destructive" className="ml-1">
                {pendingRequestCount}
              </Badge>
            )}
          </Button>
        </div>

        <div className="grid gap-6">
          {filteredInstallers.map((installer) => (
            <Card key={installer.user_id} className="overflow-hidden border-l-4 border-l-blue-500">
              <CardContent className={`${isMobile ? 'p-4' : 'p-6'}`}>
                {isMobile ? (
                  /* Mobile Layout */
                  <div className="space-y-4">
                    {/* Header Row */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                        {/* Profile Image */}
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center flex-shrink-0">
                          {installer.avatar_url ? (
                            <img 
                              src={installer.avatar_url} 
                              alt={installer.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-sm font-semibold text-gray-600">
                              {installer.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base font-semibold text-gray-900 truncate">{installer.name}</h3>
                          <p className="text-sm text-gray-600 truncate">{installer.company}</p>
                          <p className="text-xs text-gray-500">{installer.phone}</p>
                        </div>
                      </div>
                      
                      {/* Status Badges */}
                      <div className="flex flex-col space-y-1 flex-shrink-0 ml-2">
                        <Badge 
                          variant={installer.is_active ? "default" : "destructive"}
                          className="text-xs px-2 py-1"
                        >
                          {installer.is_active ? "Active" : "Inactive"}
                        </Badge>
                        <Badge 
                          variant={installer.tier === 'premium' ? "default" : "secondary"}
                          className="text-xs px-2 py-1"
                        >
                          {installer.tier === 'premium' ? (
                            <><ShieldCheck className="h-3 w-3 mr-1" />Premium</>
                          ) : (
                            <><Shield className="h-3 w-3 mr-1" />Basic</>
                          )}
                        </Badge>
                      </div>
                    </div>

                    {/* Rate Per Job Section */}
                    <div className="p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <DollarSign className="h-4 w-4 text-green-600" />
                          <span className="text-xs font-medium text-green-700">Rate per Job</span>
                        </div>
                        
                        {editingRateId === installer.user_id ? (
                          <div className="flex items-center space-x-1">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={tempRate}
                              onChange={(e) => setTempRate(parseFloat(e.target.value) || 0)}
                              className="w-20 h-7 text-xs"
                              autoFocus
                            />
                            <Button
                              size="sm"
                              onClick={() => updateInstallerRate(installer.user_id)}
                              className="h-7 w-7 p-0"
                            >
                              <Check className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={cancelEditingRate}
                              className="h-7 w-7 p-0"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2">
                            <span className="text-sm font-bold text-green-900">
                              ${installer.rate_per_job || 0}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => startEditingRate(installer)}
                              className="h-7 w-7 p-0 hover:bg-green-100"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => viewInstallerJobs(installer)}
                        className="flex items-center space-x-1 text-xs px-2 py-1 h-7"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Jobs</span>
                      </Button>

                      <div className="flex items-center space-x-2">
                        {/* Active Toggle */}
                        <div className="flex items-center space-x-1">
                          <span className="text-xs text-gray-600">Active:</span>
                          <Switch
                            checked={installer.is_active}
                            onCheckedChange={(checked) => updateInstallerStatus(installer.user_id, checked)}
                            className="scale-75"
                          />
                        </div>

                        {/* Tier Select */}
                        <Select
                          value={installer.tier}
                          onValueChange={(tier: 'basic' | 'premium') => updateInstallerTier(installer.user_id, tier)}
                        >
                          <SelectTrigger className="w-20 h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="basic">Basic</SelectItem>
                            <SelectItem value="premium">Premium</SelectItem>
                          </SelectContent>
                        </Select>

                        {/* Delete Button */}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 w-7 p-0 border-red-300 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This action cannot be undone. This will permanently delete the installer account for <strong>{installer.name}</strong>.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteInstaller(installer.user_id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Desktop Layout */
                  <>
                    {/* Header Row */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-4">
                        {/* Profile Image */}
                        <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200 flex items-center justify-center">
                          {installer.avatar_url ? (
                            <img 
                              src={installer.avatar_url} 
                              alt={installer.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-lg font-semibold text-gray-600">
                              {installer.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div>
                          <h3 className="text-xl font-semibold text-gray-900">{installer.name}</h3>
                          <p className="text-gray-600">{installer.company}</p>
                          <p className="text-sm text-gray-500">{installer.phone}</p>
                        </div>
                      </div>
                      
                      {/* Status Badges */}
                      <div className="flex flex-col items-end space-y-2">
                        <Badge 
                          variant={installer.is_active ? "default" : "destructive"}
                          className="text-xs"
                        >
                          {installer.is_active ? "Active" : "Inactive"}
                        </Badge>
                        <Badge 
                          variant={installer.tier === 'premium' ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {installer.tier === 'premium' ? (
                            <><ShieldCheck className="h-3 w-3 mr-1" />Premium</>
                          ) : (
                            <><Shield className="h-3 w-3 mr-1" />Basic</>
                          )}
                        </Badge>
                      </div>
                    </div>

                    {/* Rate Per Job Section */}
                    <div className="mb-4 p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <DollarSign className="h-5 w-5 text-green-600" />
                          <span className="text-sm font-medium text-green-700">Rate per Job</span>
                        </div>
                        
                        {editingRateId === installer.user_id ? (
                          <div className="flex items-center space-x-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={tempRate}
                              onChange={(e) => setTempRate(parseFloat(e.target.value) || 0)}
                              className="w-24 h-8 text-sm"
                              autoFocus
                            />
                            <Button
                              size="sm"
                              onClick={() => updateInstallerRate(installer.user_id)}
                              className="h-8 px-3"
                            >
                              <Check className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={cancelEditingRate}
                              className="h-8 px-3"
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-3">
                            <span className="text-lg font-bold text-green-900">
                              ${installer.rate_per_job || 0}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => startEditingRate(installer)}
                              className="h-8 w-8 p-0 hover:bg-green-100"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <div className="flex items-center space-x-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => viewInstallerJobs(installer)}
                          className="flex items-center space-x-2"
                        >
                          <Eye className="h-4 w-4" />
                          <span>View Jobs</span>
                        </Button>
                      </div>

                      <div className="flex items-center space-x-4">
                        {/* Active Toggle */}
                        <div className="flex items-center space-x-2">
                          <span className="text-sm text-gray-600">Active:</span>
                          <Switch
                            checked={installer.is_active}
                            onCheckedChange={(checked) => updateInstallerStatus(installer.user_id, checked)}
                          />
                        </div>

                        {/* Tier Select */}
                        <Select
                          value={installer.tier}
                          onValueChange={(tier: 'basic' | 'premium') => updateInstallerTier(installer.user_id, tier)}
                        >
                          <SelectTrigger className="w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="basic">Basic</SelectItem>
                            <SelectItem value="premium">Premium</SelectItem>
                          </SelectContent>
                        </Select>

                        {/* Delete Button */}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-red-300 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This action cannot be undone. This will permanently delete the installer account for <strong>{installer.name}</strong>.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteInstaller(installer.user_id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* No Results Message */}
        {filteredInstallers.length === 0 && searchQuery && (
          <div className="text-center py-8">
            <p className="text-gray-500">No installers found matching "{searchQuery}"</p>
            <Button
              variant="outline"
              onClick={() => handleSearch('')}
              className="mt-2"
            >
              Clear Search
            </Button>
          </div>
        )}

        {/* No Installers Message */}
        {installers.length === 0 && !loading && (
          <div className="text-center py-8">
            <p className="text-gray-500">No installers found</p>
          </div>
        )}
      </div>

      {/* Jobs Overview Modal */}
      <Dialog open={showJobsModal} onOpenChange={setShowJobsModal}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Jobs Overview - {selectedInstaller?.name}</DialogTitle>
            <DialogDescription>
              View installer's complete job history vs all jobs in their territory
            </DialogDescription>
          </DialogHeader>

          {jobsOverview && (
            <div className="grid grid-cols-2 gap-6">
              {/* Installer Jobs */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Installer's Jobs</h3>
                  <Badge>{jobsOverview.installer_jobs_count} jobs</Badge>
                </div>
                
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {jobsOverview.installer_jobs.map((job) => (
                    <Card key={job.id} className="p-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{job.property_address}</p>
                          <Badge className={getStatusColor(job.status)} variant="secondary">
                            {job.status}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{job.sign_type} - {job.order_type}</span>
                          <Badge className={getPriorityColor(job.priority)} variant="outline">
                            {job.priority}
                          </Badge>
                          <span>${job.payment_amount}</span>
                        </div>
                        {job.accepted_at && (
                          <p className="text-xs text-muted-foreground">
                            Accepted: {new Date(job.accepted_at).toLocaleDateString()}
                          </p>
                        )}
                        {job.completed_at && (
                          <p className="text-xs text-green-600">
                            Completed: {new Date(job.completed_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </Card>
                  ))}
                  
                  {jobsOverview.installer_jobs.length === 0 && (
                    <p className="text-center text-muted-foreground py-4">No jobs claimed by this installer</p>
                  )}
                </div>
              </div>

              {/* Missed Opportunities */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Missed Opportunities</h3>
                  <Badge variant="outline">{jobsOverview.missed_opportunities_count} jobs</Badge>
                </div>
                
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {jobsOverview.missed_opportunities.map((job) => (
                    <Card key={job.id} className="p-3 border-amber-200">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{job.property_address}</p>
                          <Badge className={getStatusColor(job.status)} variant="secondary">
                            {job.status}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{job.sign_type} - {job.order_type}</span>
                          <Badge className={getPriorityColor(job.priority)} variant="outline">
                            {job.priority}
                          </Badge>
                          <span>${job.payment_amount}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span>Agent: {job.available_jobs?.agent_name || job.agent_name}</span>
                          <span>Claimed: {new Date(job.accepted_at).toLocaleDateString()}</span>
                        </div>
                        {job.completed_at && (
                          <p className="text-xs text-green-600">
                            Completed by others: {new Date(job.completed_at).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </Card>
                  ))}
                  
                  {jobsOverview.missed_opportunities.length === 0 && (
                    <p className="text-center text-muted-foreground py-4">
                      No missed opportunities in installer's territory
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setShowJobsModal(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Installer Requests Modal */}
      <InstallerRequestsModal
        isOpen={showRequestsModal}
        onClose={() => setShowRequestsModal(false)}
        onRequestProcessed={fetchPendingRequestCount}
      />
    </div>
  );
};

export default InstallerManagement;