
export type SignType = "For Sale" | "Sold" | "Open House" | "Coming Soon" | "Under Contract" | "Reduced";

export type OrderStatus = "pending" | "scheduled" | "in_progress" | "completed" | "cancelled";

export interface SignOrder {
  id: string;
  propertyAddress: string;
  signType: SignType;
  orderType: "installation" | "removal";
  status: OrderStatus;
  specialInstructions?: string;
  scheduledDate?: Date;
  completedDate?: Date;
  agentId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PropertySign {
  id: string;
  propertyAddress: string;
  signType: SignType;
  installDate: Date;
  status: "active" | "removed" | "lost" | "damaged";
  agentId: string;
  signInventoryId?: string; // Links to which physical sign is used
}

export interface SignInventory {
  id: string;
  signType: SignType;
  quantity: number;
  location: string;
  inStorage: number; // Available in storage
  inUse: number; // Currently deployed
  lost: number; // Reported as lost/missing
  damaged: number; // Reported as damaged
}

export interface DeployedSign {
  id: string;
  signInventoryId: string;
  propertyAddress: string;
  signType: SignType;
  deployedDate: Date;
  status: "active" | "lost" | "damaged" | "returned";
  agentId: string;
  propertySignId: string;
}
