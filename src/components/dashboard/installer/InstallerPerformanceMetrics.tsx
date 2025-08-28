import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Clock, TrendingUp, AlertCircle, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface PerformanceMetrics {
  total_jobs: number;
  jobs_scheduled_within_5min: number;
  average_scheduling_time_minutes: number;
  current_overdue_count: number;
  performance_percentage: number;
}

interface InstallerPerformanceMetricsProps {
  userId: string;
}

const InstallerPerformanceMetrics = ({ userId }: InstallerPerformanceMetricsProps) => {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMetrics();
  }, [userId]);

  const fetchMetrics = async () => {
    try {
      const { data, error } = await supabase.rpc('get_installer_performance_metrics', {
        installer_user_id: userId
      });

      if (error) throw error;
      if (data && data.length > 0) {
        setMetrics(data[0]);
      }
    } catch (error) {
      console.error('Error fetching performance metrics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !metrics) return null;

  const getPerformanceColor = (percentage: number) => {
    if (percentage >= 90) return 'text-green-600';
    if (percentage >= 75) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getPerformanceStatus = (percentage: number) => {
    if (percentage >= 90) return { label: 'Excellent', variant: 'default' as const };
    if (percentage >= 75) return { label: 'Good', variant: 'secondary' as const };
    return { label: 'Needs Improvement', variant: 'destructive' as const };
  };

  const status = getPerformanceStatus(metrics.performance_percentage);

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Your Performance Metrics
          <Badge variant={status.variant} className="ml-auto">
            {status.label}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-center mb-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
            </div>
            <div className="text-2xl font-bold text-green-600">
              {Math.round(metrics.performance_percentage)}%
            </div>
            <div className="text-xs text-muted-foreground">
              On-Time Scheduling
            </div>
          </div>

          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-center mb-2">
              <Clock className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-blue-600">
              {metrics.average_scheduling_time_minutes.toFixed(1)}min
            </div>
            <div className="text-xs text-muted-foreground">
              Avg. Schedule Time
            </div>
          </div>

          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-center mb-2">
              <AlertCircle className={`w-4 h-4 ${metrics.current_overdue_count > 0 ? 'text-red-600' : 'text-green-600'}`} />
            </div>
            <div className={`text-2xl font-bold ${metrics.current_overdue_count > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {metrics.current_overdue_count}
            </div>
            <div className="text-xs text-muted-foreground">
              Currently Overdue
            </div>
          </div>

          <div className="text-center p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-center mb-2">
              <TrendingUp className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl font-bold text-purple-600">
              {metrics.total_jobs}
            </div>
            <div className="text-xs text-muted-foreground">
              Jobs This Month
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Performance Score</span>
            <span className={`text-sm font-medium ${getPerformanceColor(metrics.performance_percentage)}`}>
              {Math.round(metrics.performance_percentage)}%
            </span>
          </div>
          <Progress 
            value={metrics.performance_percentage} 
            className="h-2"
          />
          <p className="text-xs text-muted-foreground mt-2">
            Based on jobs scheduled within 5 minutes (last 30 days)
          </p>
        </div>

        {metrics.current_overdue_count > 0 && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-800">
              <strong>Action Required:</strong> You have {metrics.current_overdue_count} job{metrics.current_overdue_count > 1 ? 's' : ''} 
              that need{metrics.current_overdue_count === 1 ? 's' : ''} to be scheduled immediately.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default InstallerPerformanceMetrics;