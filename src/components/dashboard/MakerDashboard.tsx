
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { User } from "@/types/auth";
import { supabase } from "@/integrations/supabase/client";
import ProfileDialog from "@/components/profile/ProfileDialog";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { Profile, useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/notifications/NotificationBell";

interface MakerDashboardProps {
  user: User;
  onLogout: () => void;
}

const MakerDashboard = ({ user, onLogout }: MakerDashboardProps) => {
  const { profile } = useAuth();
  const [stats, setStats] = useState([
    { label: "Orders in Queue", value: "0", color: "from-purple-400 to-purple-600" },
    { label: "In Production", value: "0", color: "from-orange-400 to-orange-600" },
    { label: "Ready to Ship", value: "0", color: "from-green-400 to-green-600" },
    { label: "This Month", value: "0", color: "from-blue-400 to-blue-600" }
  ]);

  const [productionQueue, setProductionQueue] = useState<any[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  const handleProfileUpdate = (updatedProfile: Profile) => {
    // Profile updated successfully
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Get production statistics from accepted jobs
      const { data: allJobs } = await supabase
        .from('accepted_jobs')
        .select('*')
        .order('created_at', { ascending: false });

      const queueJobs = allJobs?.filter(job => job.status === 'pending') || [];
      const inProgressJobs = allJobs?.filter(job => job.status === 'in_progress') || [];
      const completedJobs = allJobs?.filter(job => job.status === 'completed') || [];
      
      // Calculate this month's completed jobs
      const thisMonth = allJobs?.filter(job => {
        const jobDate = new Date(job.completed_at || job.created_at);
        const now = new Date();
        return jobDate.getMonth() === now.getMonth() && 
               jobDate.getFullYear() === now.getFullYear();
      }) || [];

      setStats([
        { label: "Orders in Queue", value: queueJobs.length.toString(), color: "from-purple-400 to-purple-600" },
        { label: "In Production", value: inProgressJobs.length.toString(), color: "from-orange-400 to-orange-600" },
        { label: "Ready to Ship", value: completedJobs.length.toString(), color: "from-green-400 to-green-600" },
        { label: "This Month", value: thisMonth.length.toString(), color: "from-blue-400 to-blue-600" }
      ]);

      // Set production queue (in progress jobs)
      const productionData = inProgressJobs.slice(0, 4).map(job => ({
        orderId: job.job_id,
        client: job.agent_company || job.agent_name,
        type: `${job.sign_type} Sign`,
        priority: job.priority,
        progress: Math.floor(Math.random() * 100) // Random progress for demo
      }));

      setProductionQueue(productionData);

      // Set recent orders (latest jobs)
      const recentData = allJobs?.slice(0, 3).map(job => ({
        id: job.job_id,
        client: job.agent_company || job.agent_name,
        status: job.status === 'completed' ? 'Shipped' : 
                job.status === 'in_progress' ? 'In Production' : 'Order Confirmed',
        time: new Date(job.created_at).toLocaleString()
      })) || [];

      setRecentOrders(recentData);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800";
      case "normal": return "bg-blue-100 text-blue-800";
      case "low": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <ProfileAvatar
                profile={profile || {
                  id: '',
                  user_id: user.id,
                  name: user.name,
                  company: user.company,
                  phone: user.phone,
                  role: user.role,
                  avatar_url: null,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                }}
                onProfileUpdate={handleProfileUpdate}
                size="md"
              />
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Welcome back, {user.name.split(' ')[0]}!</h1>
                <p className="text-sm text-gray-600">{user.company}</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <NotificationBell />
              <ProfileDialog
                profile={profile || {
                  id: '',
                  user_id: user.id,
                  name: user.name,
                  company: user.company,
                  phone: user.phone,
                  role: user.role,
                  avatar_url: null,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                }}
                onProfileUpdate={handleProfileUpdate}
              />
              <Button 
                onClick={onLogout}
                variant="outline"
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <Card key={index} className="overflow-hidden border-0 shadow-lg">
              <CardContent className="p-0">
                <div className={`bg-gradient-to-r ${stat.color} p-4 text-white`}>
                  <div className="text-2xl font-bold">{stat.value}</div>
                  <div className="text-sm opacity-90">{stat.label}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Production Queue */}
          <div className="lg:col-span-2">
            <Card className="shadow-lg border-0">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-gray-900">Production Queue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {productionQueue.map((order, index) => (
                    <div key={index} className="p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <div className="font-medium text-gray-900">{order.orderId}</div>
                          <div className="text-sm text-gray-600">{order.client}</div>
                        </div>
                        <Badge className={getPriorityColor(order.priority)}>
                          {order.priority}
                        </Badge>
                      </div>
                      <div className="mb-2">
                        <div className="text-sm font-medium text-gray-700">{order.type}</div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <Progress value={order.progress} className="flex-1" />
                        <span className="text-sm text-gray-600">{order.progress}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions & Recent Orders */}
          <div className="space-y-6">
            <Card className="shadow-lg border-0">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-gray-900">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white">
                  New Order
                </Button>
                <Button variant="outline" className="w-full border-purple-300 text-purple-600 hover:bg-purple-50">
                  Design Templates
                </Button>
                <Button variant="outline" className="w-full border-blue-300 text-blue-600 hover:bg-blue-50">
                  Inventory Check
                </Button>
                <Button variant="outline" className="w-full border-green-300 text-green-600 hover:bg-green-50">
                  Shipping Labels
                </Button>
              </CardContent>
            </Card>

            <Card className="shadow-lg border-0">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-gray-900">Recent Orders</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {recentOrders.map((order, index) => (
                    <div key={index} className="p-3 bg-gray-50 rounded-lg">
                      <div className="font-medium text-gray-900">{order.id}</div>
                      <div className="text-sm text-gray-600">{order.client}</div>
                      <div className="text-xs text-purple-600 mt-1">{order.status}</div>
                      <div className="text-xs text-gray-500">{order.time}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Manufacturing Overview */}
        <Card className="mt-6 shadow-lg border-0">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900">Manufacturing Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-purple-50 rounded-lg">
                <div className="text-2xl mb-2">🏭</div>
                <div className="font-medium text-gray-900">Production Line</div>
                <div className="text-sm text-gray-600">Operating at 85% capacity</div>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="text-2xl mb-2">📦</div>
                <div className="font-medium text-gray-900">Material Stock</div>
                <div className="text-sm text-gray-600">Well stocked</div>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl mb-2">⏰</div>
                <div className="font-medium text-gray-900">Avg. Turnaround</div>
                <div className="text-sm text-gray-600">2.5 days</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MakerDashboard;
