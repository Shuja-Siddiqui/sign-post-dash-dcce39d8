
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  Users, 
  UserCheck, 
  Clock, 
  Award,
  DollarSign
} from "lucide-react";
import { ReferralInvitation, ReferralCredits } from "@/types/affiliate";

interface AffiliateAnalyticsProps {
  installerId: string;
}

const AffiliateAnalytics = ({ installerId }: AffiliateAnalyticsProps) => {
  // Mock data - in real app this would come from the backend
  const referralStats = {
    totalClicks: 128,
    totalSignups: 34,
    totalApprovals: 22,
    pendingApprovals: 3,
    conversionRate: 26.6,
    approvalRate: 64.7
  };

  const credits: ReferralCredits = {
    installerId,
    totalCredits: 340,
    earnedCredits: 440,
    redeemedCredits: 100,
    pendingCredits: 60
  };

  const pendingInvitations: ReferralInvitation[] = [
    {
      id: "1",
      affiliateCode: "INST001_REF",
      installerId,
      installerName: "John Smith",
      agentEmail: "sarah.jones@realty.com",
      agentName: "Sarah Jones",
      status: "pending",
      createdAt: new Date("2024-06-01"),
      expiresAt: new Date("2024-06-08")
    },
    {
      id: "2", 
      affiliateCode: "INST001_REF",
      installerId,
      installerName: "John Smith",
      agentEmail: "mike.wilson@homes.com",
      agentName: "Mike Wilson",
      status: "pending",
      createdAt: new Date("2024-06-03"),
      expiresAt: new Date("2024-06-10")
    }
  ];

  const recentApprovals = [
    { agentName: "Emma Davis", approvedAt: new Date("2024-06-05"), creditsEarned: 20 },
    { agentName: "David Chen", approvedAt: new Date("2024-06-03"), creditsEarned: 20 },
    { agentName: "Lisa Rodriguez", approvedAt: new Date("2024-06-01"), creditsEarned: 20 }
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-yellow-100 text-yellow-800";
      case "approved": return "bg-green-100 text-green-800";
      case "declined": return "bg-red-100 text-red-800";
      case "expired": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getDaysUntilExpiry = (expiresAt: Date) => {
    const now = new Date();
    const diffTime = expiresAt.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Referrals</p>
                <p className="text-3xl font-bold text-blue-600">{referralStats.totalSignups}</p>
                <p className="text-sm text-gray-500">{referralStats.totalClicks} clicks</p>
              </div>
              <Users className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Approved Partners</p>
                <p className="text-3xl font-bold text-green-600">{referralStats.totalApprovals}</p>
                <p className="text-sm text-gray-500">{referralStats.approvalRate}% approval rate</p>
              </div>
              <UserCheck className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Conversion Rate</p>
                <p className="text-3xl font-bold text-purple-600">{referralStats.conversionRate}%</p>
                <p className="text-sm text-gray-500">Clicks to partnerships</p>
              </div>
              <TrendingUp className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Credits Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Award className="w-5 h-5 mr-2" />
            Referral Credits
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <DollarSign className="w-6 h-6 mx-auto mb-2 text-green-600" />
              <div className="text-2xl font-bold text-green-600">{credits.totalCredits}</div>
              <div className="text-sm text-gray-600">Available Credits</div>
            </div>
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <TrendingUp className="w-6 h-6 mx-auto mb-2 text-blue-600" />
              <div className="text-2xl font-bold text-blue-600">{credits.earnedCredits}</div>
              <div className="text-sm text-gray-600">Total Earned</div>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <Award className="w-6 h-6 mx-auto mb-2 text-purple-600" />
              <div className="text-2xl font-bold text-purple-600">{credits.redeemedCredits}</div>
              <div className="text-sm text-gray-600">Redeemed</div>
            </div>
            <div className="text-center p-4 bg-yellow-50 rounded-lg">
              <Clock className="w-6 h-6 mx-auto mb-2 text-yellow-600" />
              <div className="text-2xl font-bold text-yellow-600">{credits.pendingCredits}</div>
              <div className="text-sm text-gray-600">Pending</div>
            </div>
          </div>
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">
              <strong>How credits work:</strong> Earn 20 credits for each approved agent partnership. 
              Use credits for priority job notifications, profile boosts, or cash them out (100 credits = $10).
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Pending Approvals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Clock className="w-5 h-5 mr-2" />
              Pending Approvals ({pendingInvitations.length})
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pendingInvitations.length === 0 ? (
            <p className="text-gray-500 text-center py-4">No pending approvals</p>
          ) : (
            <div className="space-y-3">
              {pendingInvitations.map((invitation) => (
                <div key={invitation.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="font-medium">{invitation.agentName}</div>
                    <div className="text-sm text-gray-600">{invitation.agentEmail}</div>
                    <div className="text-xs text-gray-500">
                      Sent {invitation.createdAt.toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge className={getStatusColor(invitation.status)}>
                      {invitation.status}
                    </Badge>
                    <div className="text-xs text-gray-500 text-right">
                      {getDaysUntilExpiry(invitation.expiresAt)} days left
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Approvals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <UserCheck className="w-5 h-5 mr-2" />
            Recent Approvals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentApprovals.map((approval, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                <div>
                  <div className="font-medium text-green-800">{approval.agentName}</div>
                  <div className="text-sm text-green-600">
                    Approved {approval.approvedAt.toLocaleDateString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-green-600">+{approval.creditsEarned} credits</div>
                  <Badge className="bg-green-100 text-green-800 text-xs">
                    New Partner
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AffiliateAnalytics;
