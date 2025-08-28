import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  CheckCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Target,
  MapPin,
  Star
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface InstallerMetrics {
  installer_id: string;
  installer_name: string;
  installer_company: string;
  avatar_url?: string;
  response_time_score: number;
  reliability_index: number;
  territory_coverage: number;
  overall_score: number;
  trend_direction: 'improving' | 'declining' | 'stable';
  current_overdue_count: number;
  // New territory job metrics
  territory_jobs_total: number;
  territory_jobs_claimed: number;
  territory_claim_percentage: number;
}

interface AdminPerformanceDashboardProps {
  user: any;
}

const AdminPerformanceDashboard = ({ user }: AdminPerformanceDashboardProps) => {
  const [installerMetrics, setInstallerMetrics] = useState<InstallerMetrics[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInstallerMetrics();
    // Refresh every 2 minutes for real-time monitoring
    const interval = setInterval(fetchInstallerMetrics, 120000);
    return () => clearInterval(interval);
  }, []);

  const fetchInstallerMetrics = async () => {
    try {
      // Get all installers first
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, name, company, avatar_url')
        .eq('role', 'installer')
        .eq('is_active', true);

      if (profileError) throw profileError;

      // Fetch metrics for each installer
      const metricsPromises = profiles.map(async (profile) => {
        const { data: metrics, error: metricsError } = await supabase
          .rpc('get_installer_overall_performance', { installer_user_id: profile.user_id });

        // Get territory job statistics
        const territoryJobStats = await fetchTerritoryJobStats(profile.user_id);

        if (metricsError) {
          console.error(`Error fetching metrics for ${profile.name}:`, metricsError);
          return {
            installer_id: profile.user_id,
            installer_name: profile.name,
            installer_company: profile.company,
            avatar_url: profile.avatar_url,
            response_time_score: 0,
            reliability_index: 0,
            territory_coverage: 0,
            overall_score: 0,
            trend_direction: 'stable' as const,
            current_overdue_count: 0,
            territory_jobs_total: territoryJobStats.total,
            territory_jobs_claimed: territoryJobStats.claimed,
            territory_claim_percentage: territoryJobStats.percentage
          };
        }

        const metric = metrics?.[0] || {
          response_time_score: 0,
          reliability_index: 0,
          territory_coverage: 0,
          overall_score: 0,
          trend_direction: 'stable'
        };
        
        // Get current overdue count
        const { data: overdueJobs } = await supabase
          .rpc('get_overdue_unscheduled_jobs', { installer_user_id: profile.user_id });

        return {
          installer_id: profile.user_id,
          installer_name: profile.name,
          installer_company: profile.company,
          avatar_url: profile.avatar_url,
          response_time_score: Math.round(metric.response_time_score || 0),
          reliability_index: Math.round(metric.reliability_index || 0),
          territory_coverage: Math.round(metric.territory_coverage || 0),
          overall_score: Math.round(metric.overall_score || 0),
          trend_direction: (metric.trend_direction === 'improving' || metric.trend_direction === 'declining' ? metric.trend_direction : 'stable') as 'improving' | 'declining' | 'stable',
          current_overdue_count: overdueJobs?.length || 0,
          territory_jobs_total: territoryJobStats.total,
          territory_jobs_claimed: territoryJobStats.claimed,
          territory_claim_percentage: territoryJobStats.percentage
        };
      });

      const results = await Promise.all(metricsPromises);
      setInstallerMetrics(results);
    } catch (error) {
      console.error('Error fetching installer metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTerritoryJobStats = async (installerId: string) => {
    try {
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

      if (allZipCodes.length === 0) {
        return { total: 0, claimed: 0, percentage: 0 };
      }

      // Get all jobs in installer's territory (from accepted_jobs table)
      const { data: allTerritoryJobs, error: allJobsError } = await supabase
        .from('accepted_jobs')
        .select(`
          id,
          user_id,
          available_jobs!inner(territory_zip_codes)
        `);

      if (allJobsError) throw allJobsError;

      // Filter jobs by territory zip codes
      const jobsInTerritory = allTerritoryJobs?.filter(job => 
        job.available_jobs?.territory_zip_codes?.some((zip: string) => allZipCodes.includes(zip))
      ) || [];

      // Count total jobs in territory
      const totalJobs = jobsInTerritory.length;

      // Count jobs claimed by this installer
      const claimedJobs = jobsInTerritory.filter(job => job.user_id === installerId).length;

      // Calculate percentage
      const percentage = totalJobs > 0 ? Math.round((claimedJobs / totalJobs) * 100) : 0;

      return {
        total: totalJobs,
        claimed: claimedJobs,
        percentage: percentage
      };
    } catch (error) {
      console.error('Error fetching territory job stats:', error);
      return { total: 0, claimed: 0, percentage: 0 };
    }
  };

  const getPerformanceColor = (score: number) => {
    if (score >= 90) return 'hsl(var(--primary))';
    if (score >= 75) return 'hsl(var(--warning))';
    return 'hsl(var(--destructive))';
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 75) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'declining':
        return <TrendingDown className="w-4 h-4 text-red-600" />;
      default:
        return <Minus className="w-4 h-4 text-gray-500" />;
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };


  if (loading) {
    return (
      <div className="space-y-4">
        <Card className="animate-pulse">
          <CardContent className="pt-6">
            <div className="h-8 bg-muted rounded w-1/2 mb-4"></div>
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-muted rounded"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            Performance Monitor Dashboard
          </CardTitle>
          <p className="text-sm text-muted-foreground">Real-time performance metrics and territory job claims for all active installers</p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {installerMetrics.map((installer) => (
              <Card
                key={installer.installer_id}
                className={`relative transition-all duration-200 hover:shadow-lg ${
                  installer.current_overdue_count > 0 
                    ? 'border-destructive/30 bg-destructive/5' 
                    : installer.overall_score >= 90
                    ? 'border-primary/30 bg-primary/5'
                    : 'border-border bg-card'
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      {installer.avatar_url ? (
                        <AvatarImage src={installer.avatar_url} alt={installer.installer_name} />
                      ) : (
                        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                          {getInitials(installer.installer_name)}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm truncate">{installer.installer_name}</h3>
                      {installer.installer_company && (
                        <p className="text-xs text-muted-foreground truncate">
                          {installer.installer_company}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {getTrendIcon(installer.trend_direction)}
                      <div className={`text-lg font-bold ${getScoreColor(installer.overall_score)}`}>
                        {installer.overall_score}
                      </div>
                    </div>
                  </div>
                  
                  {installer.current_overdue_count > 0 && (
                    <Badge variant="destructive" className="absolute top-2 right-2">
                      {installer.current_overdue_count} Overdue
                    </Badge>
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Response Time Score */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-blue-600" />
                        <span className="font-medium">Response Time</span>
                      </div>
                      <span className={`font-semibold ${getScoreColor(installer.response_time_score)}`}>
                        {installer.response_time_score}%
                      </span>
                    </div>
                    <Progress 
                      value={installer.response_time_score} 
                      className="h-2"
                      style={{
                        '--progress-background': getPerformanceColor(installer.response_time_score)
                      } as React.CSSProperties}
                    />
                  </div>

                  {/* Reliability Index */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Target className="w-4 h-4 text-green-600" />
                        <span className="font-medium">Reliability</span>
                      </div>
                      <span className={`font-semibold ${getScoreColor(installer.reliability_index)}`}>
                        {installer.reliability_index}%
                      </span>
                    </div>
                    <Progress 
                      value={installer.reliability_index} 
                      className="h-2"
                      style={{
                        '--progress-background': getPerformanceColor(installer.reliability_index)
                      } as React.CSSProperties}
                    />
                  </div>

                  {/* Territory Coverage */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-purple-600" />
                        <span className="font-medium">Territory Job Claims</span>
                      </div>
                      <span className={`font-semibold ${getScoreColor(installer.territory_claim_percentage)}`}>
                        {installer.territory_claim_percentage}%
                      </span>
                    </div>
                    <Progress 
                      value={installer.territory_claim_percentage} 
                      className="h-2"
                      style={{
                        '--progress-background': getPerformanceColor(installer.territory_claim_percentage)
                      } as React.CSSProperties}
                    />
                    <div className="text-xs text-muted-foreground text-center">
                      {installer.territory_jobs_claimed} of {installer.territory_jobs_total} jobs in area
                    </div>
                  </div>

                  {/* Overall Performance */}
                  <div className="pt-2 border-t border-border/50">
                    <div className="flex items-center justify-between text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <Star className="w-4 h-4 text-yellow-600" />
                        <span>Overall Performance</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {getTrendIcon(installer.trend_direction)}
                        <span className={`text-lg font-bold ${getScoreColor(installer.overall_score)}`}>
                          {installer.overall_score}%
                        </span>
                      </div>
                    </div>
                    <Progress 
                      value={installer.overall_score} 
                      className="h-3 mt-2"
                      style={{
                        '--progress-background': getPerformanceColor(installer.overall_score)
                      } as React.CSSProperties}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {installerMetrics.length === 0 && !loading && (
            <div className="text-center py-8 text-muted-foreground">
              <p>No active installers found</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminPerformanceDashboard;