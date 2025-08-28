import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Calendar } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { 
  TrendingUp, 
  Calendar as CalendarIcon, 
  DollarSign, 
  Users, 
  CheckCircle, 
  Clock,
  Award,
  Target
} from 'lucide-react';
import { format, startOfWeek, endOfWeek, eachDayOfInterval, subWeeks, startOfDay, endOfDay } from 'date-fns';

interface TeamMember {
  id: string;
  name: string;
  role: string;
  rate_per_job?: number;
}

interface InstallerStats {
  installerId: string;
  installerName: string;
  role: string;
  dailyStats: {
    date: string;
    completedJobs: number;
    totalEarnings: number;
    averageTime: number;
  }[];
  weeklyStats: {
    week: string;
    totalJobs: number;
    totalEarnings: number;
    successRate: number;
  }[];
  totalStats: {
    totalJobs: number;
    totalEarnings: number;
    averageSuccessRate: number;
    averageJobTime: number;
  };
}

interface InstallerStatsTabProps {
  teamMembers: TeamMember[];
}

export function InstallerStatsTab({ teamMembers }: InstallerStatsTabProps) {
  const [installerStats, setInstallerStats] = useState<InstallerStats[]>([]);
  const [selectedWeek, setSelectedWeek] = useState(new Date());
  const [selectedInstaller, setSelectedInstaller] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);

  useEffect(() => {
    fetchInstallerStats();
  }, [teamMembers, selectedWeek]);

  const fetchInstallerStats = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Get the current week's date range
    const weekStart = startOfWeek(selectedWeek);
    const weekEnd = endOfWeek(selectedWeek);
    
    // First, get installer rates for team members
    const teamMemberIds = teamMembers.map(member => member.id);
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, rate_per_job')
      .in('user_id', teamMemberIds);

    // Create a map of installer rates
    const ratesMap = new Map<string, number>();
    profiles?.forEach(profile => {
      ratesMap.set(profile.user_id, profile.rate_per_job || 0);
    });
    
    // Fetch completed jobs for all team members
    const { data: completedJobs, error } = await supabase
      .from('accepted_jobs')
      .select(`
        *,
        team_members!assigned_installer (
          id,
          name,
          role
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .gte('completed_at', format(subWeeks(weekStart, 4), 'yyyy-MM-dd'))
      .lte('completed_at', format(weekEnd, 'yyyy-MM-dd'));

    if (error) {
      console.error('Error fetching installer stats:', error);
      setLoading(false);
      return;
    }

    // Process the data into installer stats
    const statsMap = new Map<string, InstallerStats>();

    // Initialize stats for all team members
    teamMembers.forEach(member => {
      statsMap.set(member.id, {
        installerId: member.id,
        installerName: member.name,
        role: member.role,
        dailyStats: [],
        weeklyStats: [],
        totalStats: {
          totalJobs: 0,
          totalEarnings: 0,
          averageSuccessRate: 0,
          averageJobTime: 0
        }
      });
    });

    // Process completed jobs
    completedJobs?.forEach(job => {
      if (!job.assigned_installer || !job.completed_at) return;

      const installerId = job.assigned_installer;
      const stats = statsMap.get(installerId);
      if (!stats) return;

      const completedDate = new Date(job.completed_at);
      const dateStr = format(completedDate, 'yyyy-MM-dd');

      // Update daily stats
      let dayStats = stats.dailyStats.find(d => d.date === dateStr);
      if (!dayStats) {
        dayStats = {
          date: dateStr,
          completedJobs: 0,
          totalEarnings: 0,
          averageTime: 0
        };
        stats.dailyStats.push(dayStats);
      }

      dayStats.completedJobs += 1;
      // Use installer rate instead of payment amount
      const installerRate = ratesMap.get(job.assigned_installer) || 0;
      dayStats.totalEarnings += installerRate;
      dayStats.averageTime = job.estimated_time; // In a real app, calculate actual time

      // Update total stats
      stats.totalStats.totalJobs += 1;
      stats.totalStats.totalEarnings += installerRate;
      stats.totalStats.averageJobTime = job.estimated_time;
    });

    // Calculate weekly stats for each installer
    statsMap.forEach(stats => {
      const weeks = [];
      for (let i = 0; i < 4; i++) {
        const weekStart = startOfWeek(subWeeks(selectedWeek, i));
        const weekEnd = endOfWeek(weekStart);
        
        const weekJobs = stats.dailyStats.filter(day => {
          const dayDate = new Date(day.date);
          return dayDate >= weekStart && dayDate <= weekEnd;
        });

        const totalJobs = weekJobs.reduce((sum, day) => sum + day.completedJobs, 0);
        const totalEarnings = weekJobs.reduce((sum, day) => sum + day.totalEarnings, 0);

        weeks.push({
          week: format(weekStart, 'MMM dd'),
          totalJobs,
          totalEarnings,
          successRate: totalJobs > 0 ? 95 : 0 // Mock success rate
        });
      }
      stats.weeklyStats = weeks.reverse();
      
      // Calculate average success rate
      stats.totalStats.averageSuccessRate = stats.weeklyStats.reduce((sum, week) => sum + week.successRate, 0) / stats.weeklyStats.length || 0;
    });

    setInstallerStats(Array.from(statsMap.values()));
    setLoading(false);
  };

  const handlePaymentProcessing = async (installerId: string, weekData: any) => {
    // In a real implementation, this would process payments through Stripe or another payment provider
    console.log('Processing payment for installer:', installerId, 'Week data:', weekData);
    setPaymentDialogOpen(false);
  };

  const getPerformanceColor = (value: number, threshold: number) => {
    if (value >= threshold) return 'text-green-600';
    if (value >= threshold * 0.7) return 'text-yellow-600';
    return 'text-red-600';
  };

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2" />
          <p className="text-muted-foreground">Loading installer statistics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Week Selector */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Installer Performance Stats</h2>
          <p className="text-muted-foreground">
            Week of {format(startOfWeek(selectedWeek), 'MMM dd')} - {format(endOfWeek(selectedWeek), 'MMM dd, yyyy')}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedWeek(subWeeks(selectedWeek, 1))}
          >
            Previous Week
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedWeek(new Date())}
          >
            Current Week
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedWeek(subWeeks(selectedWeek, -1))}
            disabled={selectedWeek >= new Date()}
          >
            Next Week
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Installations</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {installerStats.reduce((sum, stats) => sum + stats.totalStats.totalJobs, 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Across all installers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
            <DollarSign className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${installerStats.reduce((sum, stats) => sum + stats.totalStats.totalEarnings, 0).toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              Combined team earnings
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Installers</CardTitle>
            <Users className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamMembers.length}</div>
            <p className="text-xs text-muted-foreground">
              Team members
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Success Rate</CardTitle>
            <Target className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.round(installerStats.reduce((sum, stats) => sum + stats.totalStats.averageSuccessRate, 0) / installerStats.length || 0)}%
            </div>
            <p className="text-xs text-muted-foreground">
              Team average
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Individual Installer Stats */}
      <div className="grid gap-6 lg:grid-cols-2">
        {installerStats.map((stats) => (
          <Card key={stats.installerId}>
            <CardHeader>
              <div className="flex items-center space-x-3">
                <Avatar>
                  <AvatarFallback>
                    {stats.installerName.split(' ').map(n => n[0]).join('')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <CardTitle className="text-lg">{stats.installerName}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {stats.role.replace('_', ' ')}
                  </p>
                </div>
                <Badge variant="outline">
                  {stats.totalStats.totalJobs} jobs
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Performance Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <div className={`text-2xl font-bold ${getPerformanceColor(stats.totalStats.totalJobs, 10)}`}>
                    {stats.totalStats.totalJobs}
                  </div>
                  <p className="text-xs text-muted-foreground">Completed Jobs</p>
                </div>
                <div className="text-center">
                  <div className={`text-2xl font-bold ${getPerformanceColor(stats.totalStats.totalEarnings, 1000)}`}>
                    ${stats.totalStats.totalEarnings.toLocaleString()}
                  </div>
                  <p className="text-xs text-muted-foreground">Total Earnings</p>
                </div>
              </div>

              {/* Weekly Performance Chart */}
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.weeklyStats}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="week" fontSize={10} />
                    <YAxis fontSize={10} />
                    <Tooltip />
                    <Bar dataKey="totalJobs" fill="#0088FE" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Actions */}
              <div className="flex space-x-2">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="flex-1">
                      <DollarSign className="w-4 h-4 mr-1" />
                      Process Payment
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Process Payment - {stats.installerName}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="grid gap-4">
                        {stats.weeklyStats.map((week, index) => (
                          <div key={index} className="flex items-center justify-between p-3 border rounded">
                            <div>
                              <h4 className="font-medium">Week of {week.week}</h4>
                              <p className="text-sm text-muted-foreground">
                                {week.totalJobs} jobs completed
                              </p>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-bold">${week.totalEarnings}</div>
                              <Button
                                size="sm"
                                onClick={() => handlePaymentProcessing(stats.installerId, week)}
                              >
                                Pay Now
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
                
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setSelectedInstaller(stats.installerId)}
                >
                  View Details
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Team Performance Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Team Performance Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={installerStats[0]?.weeklyStats || []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="week" />
                <YAxis />
                <Tooltip />
                {installerStats.map((stats, index) => (
                  <Line
                    key={stats.installerId}
                    type="monotone"
                    dataKey="totalJobs"
                    stroke={COLORS[index % COLORS.length]}
                    strokeWidth={2}
                    name={stats.installerName}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}