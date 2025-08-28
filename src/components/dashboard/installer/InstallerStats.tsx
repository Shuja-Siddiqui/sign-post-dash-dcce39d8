
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

interface StatsCardProps {
  label: string;
  value: string;
  color: string;
}

const StatsCard = ({ label, value, color }: StatsCardProps) => (
  <Card className="overflow-hidden border-0 shadow-lg">
    <CardContent className="p-0">
      <div className={`bg-gradient-to-r ${color} p-4 text-white`}>
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-sm opacity-90">{label}</div>
      </div>
    </CardContent>
  </Card>
);

const InstallerStats = ({ userId }: { userId: string }) => {
  const [stats, setStats] = useState([
    { label: "Available Jobs", value: "0", color: "from-blue-400 to-blue-600" },
    { label: "Jobs Completed", value: "0", color: "from-green-400 to-green-600" },
    { label: "Total Earned", value: "$0", color: "from-purple-400 to-purple-600" },
    { label: "Active Jobs", value: "0", color: "from-orange-400 to-orange-600" }
  ]);

  useEffect(() => {
    fetchInstallerStats();
  }, [userId]);

  const fetchInstallerStats = async () => {
    try {
      // Get available jobs count
      const { data: availableJobs } = await supabase
        .from('available_jobs')
        .select('id')
        .eq('status', 'available');

      // Get user's completed jobs count and profile for rate calculation
      const { data: completedJobs } = await supabase
        .from('accepted_jobs')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'completed');

      // Get user's profile to access their rate
      const { data: profile } = await supabase
        .from('profiles')
        .select('rate_per_job')
        .eq('user_id', userId)
        .single();

      // Get user's active jobs
      const { data: activeJobs } = await supabase
        .from('accepted_jobs')
        .select('id')
        .eq('user_id', userId)
        .in('status', ['pending', 'scheduled', 'in_progress']);

      // Calculate earnings based on installer rate * completed jobs
      const completedJobsCount = completedJobs?.length || 0;
      const installerRate = profile?.rate_per_job || 0;
      const totalEarned = completedJobsCount * installerRate;

      setStats([
        { label: "Available Jobs", value: availableJobs?.length.toString() || "0", color: "from-blue-400 to-blue-600" },
        { label: "Jobs Completed", value: completedJobsCount.toString(), color: "from-green-400 to-green-600" },
        { label: "Total Earned", value: `$${totalEarned.toFixed(2)}`, color: "from-purple-400 to-purple-600" },
        { label: "Active Jobs", value: activeJobs?.length.toString() || "0", color: "from-orange-400 to-orange-600" }
      ]);
    } catch (error) {
      console.error('Error fetching installer stats:', error);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {stats.map((stat, index) => (
        <StatsCard key={index} {...stat} />
      ))}
    </div>
  );
};

export default InstallerStats;
