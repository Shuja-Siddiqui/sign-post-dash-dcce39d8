
import { User } from "@/types/auth";
import AgentDashboard from "./AgentDashboard";
import InstallerDashboard from "./InstallerDashboard";
import MakerDashboard from "./MakerDashboard";
import AdminDashboard from "./installer/AdminDashboard";
import { useAuth } from "@/hooks/useAuth";

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

const Dashboard = ({ user, onLogout }: DashboardProps) => {
  const { signOut } = useAuth();
  
  const handleLogout = async () => {
    await signOut();
  };

  switch (user.role) {
    case "agent":
      return <AgentDashboard user={user} onLogout={handleLogout} />;
    case "installer":
      return <InstallerDashboard user={user} onLogout={handleLogout} />;
    case "maker":
      return <MakerDashboard user={user} onLogout={handleLogout} />;
    case "admin":
      return <AdminDashboard user={user} onLogout={handleLogout} />;
    default:
      return null;
  }
};

export default Dashboard;
