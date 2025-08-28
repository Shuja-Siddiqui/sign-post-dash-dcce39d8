
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const ToolsStatus = () => {
  return (
    <Card className="shadow-lg border-0">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900">Equipment & Tools Status</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center p-6 bg-orange-50 rounded-lg">
            <div className="text-3xl mb-3">🔧</div>
            <div className="font-medium text-gray-900 mb-2">Tools Ready</div>
            <div className="text-sm text-gray-600">All equipment checked</div>
            <Badge className="mt-2 bg-green-100 text-green-800">Ready</Badge>
          </div>
          <div className="text-center p-6 bg-green-50 rounded-lg">
            <div className="text-3xl mb-3">🚐</div>
            <div className="font-medium text-gray-900 mb-2">Vehicle Status</div>
            <div className="text-sm text-gray-600">GPS active, fuel: 75%</div>
            <Badge className="mt-2 bg-green-100 text-green-800">Ready</Badge>
          </div>
          <div className="text-center p-6 bg-blue-50 rounded-lg">
            <div className="text-3xl mb-3">📍</div>
            <div className="font-medium text-gray-900 mb-2">Location Tracking</div>
            <div className="text-sm text-gray-600">Real-time updates enabled</div>
            <Badge className="mt-2 bg-blue-100 text-blue-800">Active</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ToolsStatus;
