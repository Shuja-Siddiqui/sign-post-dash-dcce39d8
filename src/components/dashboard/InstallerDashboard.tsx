import { User } from "@/types/auth";
import SimplifiedInstallerDashboard from "./installer/SimplifiedInstallerDashboard";

interface InstallerDashboardProps {
  user: User;
  onLogout: () => void;
}

const InstallerDashboard = ({ user, onLogout }: InstallerDashboardProps) => {
  // All installers now use the simplified dashboard for SignPostDash contractor model
  return <SimplifiedInstallerDashboard user={user} onLogout={onLogout} />;
};

export default InstallerDashboard;