
export interface AffiliateLink {
  id: string;
  installerId: string;
  installerName: string;
  code: string;
  url: string;
  customMessage?: string;
  createdAt: Date;
  isActive: boolean;
  analytics: {
    clicks: number;
    signups: number;
    approvals: number;
    conversions: number;
  };
}

export interface ReferralInvitation {
  id: string;
  affiliateCode: string;
  installerId: string;
  installerName: string;
  agentEmail: string;
  agentName?: string;
  status: 'pending' | 'approved' | 'declined' | 'expired';
  createdAt: Date;
  respondedAt?: Date;
  expiresAt: Date;
}

export interface InstallerPartnership {
  id: string;
  installerId: string;
  agentId: string;
  installerName: string;
  agentName: string;
  isDefault: boolean;
  priorityLevel: number;
  establishedAt: Date;
  referralSource?: string;
}

export interface ReferralCredits {
  installerId: string;
  totalCredits: number;
  earnedCredits: number;
  redeemedCredits: number;
  pendingCredits: number;
}
