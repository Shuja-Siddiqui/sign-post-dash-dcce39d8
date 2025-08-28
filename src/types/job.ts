
export interface JobOpportunity {
  id: string;
  propertyAddress: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  signType: "For Sale" | "Sold" | "Open House" | "Coming Soon" | "Under Contract" | "Reduced";
  orderType: "installation" | "removal";
  estimatedTime: number; // in minutes
  distance: number; // in miles
  priority: "high" | "normal" | "low";
  deadline: Date;
  agentId: string;
  agentName: string;
  agentCompany: string;
  specialInstructions?: string;
  paymentAmount: number;
  createdAt: Date;
  status: "available" | "claimed" | "in_progress" | "completed";
  riders?: string[];
}

export interface InstallerLocation {
  installerId: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  isAvailable: boolean;
  lastUpdated: Date;
}
