
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Package, AlertTriangle, Plus, Eye, Truck, Archive, AlertCircle } from "lucide-react";
import { SignInventory, DeployedSign } from "@/types/sign";
import LostSignHandler from "./LostSignHandler";

const SignInventoryView = () => {
  const [showLostSignHandler, setShowLostSignHandler] = useState<DeployedSign | null>(null);

  // Mock data - in real app this would come from backend
  const inventory: SignInventory[] = [
    {
      id: "INV-001",
      signType: "For Sale",
      quantity: 12,
      location: "Main Office Storage",
      inStorage: 8,
      inUse: 4,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-002", 
      signType: "Sold",
      quantity: 8,
      location: "Main Office Storage",
      inStorage: 3,
      inUse: 4,
      lost: 1,
      damaged: 0
    },
    {
      id: "INV-003",
      signType: "Open House",
      quantity: 3,
      location: "Main Office Storage",
      inStorage: 2,
      inUse: 1,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-004",
      signType: "Under Contract",
      quantity: 5,
      location: "Main Office Storage",
      inStorage: 3,
      inUse: 2,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-005",
      signType: "Coming Soon",
      quantity: 2,
      location: "Main Office Storage",
      inStorage: 1,
      inUse: 1,
      lost: 0,
      damaged: 0
    },
    {
      id: "INV-006",
      signType: "Reduced",
      quantity: 1,
      location: "Main Office Storage",
      inStorage: 0,
      inUse: 1,
      lost: 0,
      damaged: 0
    }
  ];

  // Mock deployed signs with potential issues
  const deployedSigns: DeployedSign[] = [
    {
      id: "DEP-001",
      signInventoryId: "INV-002",
      propertyAddress: "1234 Biscayne Blvd, Miami, FL",
      signType: "Sold",
      deployedDate: new Date("2024-01-15"),
      status: "lost",
      agentId: "agent1",
      propertySignId: "PROP-001"
    }
  ];

  const getTotalSigns = () => {
    return inventory.reduce((total, item) => total + item.quantity, 0);
  };

  const getTotalInStorage = () => {
    return inventory.reduce((total, item) => total + item.inStorage, 0);
  };

  const getTotalInUse = () => {
    return inventory.reduce((total, item) => total + item.inUse, 0);
  };

  const getTotalLost = () => {
    return inventory.reduce((total, item) => total + item.lost, 0);
  };

  const getLowStockItems = () => {
    return inventory.filter(item => item.inStorage <= 2);
  };

  const getStockStatusColor = (inStorage: number) => {
    if (inStorage <= 0) return "text-red-600 bg-red-50";
    if (inStorage <= 2) return "text-yellow-600 bg-yellow-50";
    return "text-green-600 bg-green-50";
  };

  const getSignTypeColor = (signType: string) => {
    switch (signType) {
      case "For Sale": return "bg-blue-100 text-blue-800";
      case "Sold": return "bg-green-100 text-green-800";
      case "Open House": return "bg-purple-100 text-purple-800";
      case "Under Contract": return "bg-yellow-100 text-yellow-800";
      case "Reduced": return "bg-red-100 text-red-800";
      case "Coming Soon": return "bg-gray-100 text-gray-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const handleReplace = (signId: string, replacementType: string) => {
    console.log(`Replacing sign ${signId} with ${replacementType}`);
    // In real app, this would update the backend
    setShowLostSignHandler(null);
  };

  const handleMarkLost = (signId: string) => {
    console.log(`Marking sign ${signId} as lost`);
    // In real app, this would update the backend
    setShowLostSignHandler(null);
  };

  const lostSigns = deployedSigns.filter(sign => sign.status === "lost");

  return (
    <div className="relative">
  {/* Overlay Blur + Message */}
  <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/60 backdrop-blur-sm">
    <div className="text-3xl font-bold text-gray-700">Sign Manager Coming Soon</div>
  </div>
    <div className="space-y-6">
      {/* Lost Sign Handler */}
      {showLostSignHandler && (
        <LostSignHandler
          deployedSign={showLostSignHandler}
          onReplace={handleReplace}
          onMarkLost={handleMarkLost}
          availableInventory={inventory}
        />
      )}

      {/* Enhanced Inventory Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{getTotalSigns()}</div>
            <div className="text-sm text-gray-600">Total Signs</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{getTotalInStorage()}</div>
            <div className="text-sm text-gray-600">In Storage</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-orange-600">{getTotalInUse()}</div>
            <div className="text-sm text-gray-600">In Use</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-red-600">{getTotalLost()}</div>
            <div className="text-sm text-gray-600">Lost/Missing</div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md">
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-yellow-600">{getLowStockItems().length}</div>
            <div className="text-sm text-gray-600">Low Stock Items</div>
          </CardContent>
        </Card>
      </div>

      {/* Lost Signs Alert */}
      {lostSigns.length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                <div>
                  <h3 className="font-medium text-red-800">Lost Signs Require Attention</h3>
                  <p className="text-sm text-red-700">
                    {lostSigns.length} sign(s) have been reported as lost and need replacement.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowLostSignHandler(lostSigns[0])}
                className="bg-red-500 hover:bg-red-600 text-white"
              >
                Handle Lost Signs
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Low Stock Alert */}
      {getLowStockItems().length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-4">
            <div className="flex items-center">
              <AlertTriangle className="w-5 h-5 text-yellow-600 mr-2" />
              <div>
                <h3 className="font-medium text-yellow-800">Low Stock Alert</h3>
                <p className="text-sm text-yellow-700">
                  {getLowStockItems().length} sign type(s) are running low in storage. Consider reordering soon.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Enhanced Inventory Table */}
      <Card className="shadow-lg border-0">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
            <Package className="w-5 h-5 mr-2" />
            Sign Inventory Tracking
          </CardTitle>
          <Button className="bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white">
            <Plus className="w-4 h-4 mr-2" />
            Request Restock
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sign Type</TableHead>
                  <TableHead>In Storage</TableHead>
                  <TableHead>In Use</TableHead>
                  <TableHead>Lost/Missing</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inventory.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSignTypeColor(item.signType)}`}>
                        {item.signType}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center">
                        <Archive className="w-4 h-4 mr-1 text-green-500" />
                        <span className="font-semibold">{item.inStorage}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center">
                        <Truck className="w-4 h-4 mr-1 text-blue-500" />
                        <span className="font-semibold">{item.inUse}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center">
                        <AlertTriangle className="w-4 h-4 mr-1 text-red-500" />
                        <span className={`font-semibold ${item.lost > 0 ? 'text-red-600' : 'text-gray-600'}`}>
                          {item.lost}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-lg font-semibold">{item.quantity}</span>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStockStatusColor(item.inStorage)}>
                        {item.inStorage <= 0 ? "Out of Stock" : item.inStorage <= 2 ? "Low Stock" : "Good"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-blue-300 text-blue-600 hover:bg-blue-50"
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Details
                        </Button>
                        {item.inStorage <= 2 && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-orange-300 text-orange-600 hover:bg-orange-50"
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Reorder
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Inventory Status Chart */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">Inventory Status Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {inventory.map((item) => (
              <div key={item.id} className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-lg font-bold text-gray-900 mb-2">{item.signType}</div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-green-600">Storage:</span>
                    <span className="font-semibold">{item.inStorage}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-blue-600">In Use:</span>
                    <span className="font-semibold">{item.inUse}</span>
                  </div>
                  {item.lost > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-red-600">Lost:</span>
                      <span className="font-semibold">{item.lost}</span>
                    </div>
                  )}
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                  <div 
                    className="bg-gradient-to-r from-green-400 to-blue-500 h-2 rounded-full"
                    style={{ width: `${(item.inStorage / item.quantity) * 100}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
      
  );
};

export default SignInventoryView;
