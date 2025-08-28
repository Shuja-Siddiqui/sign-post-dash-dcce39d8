import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { MapPin, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Territory {
  id: string;
  county_fips: string;
  county_name: string;
  state_code: string;
  zip_codes: string[];
  territory_type: string;
}

interface InstallerTerritoryManagementProps {
  userId: string;
}

const InstallerTerritoryManagement = ({ userId }: InstallerTerritoryManagementProps) => {
  const [assignedTerritories, setAssignedTerritories] = useState<Territory[]>([]);
  const [assignedZipCodes, setAssignedZipCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchAssignedTerritories();
  }, [userId]);

  const fetchAssignedTerritories = async () => {
    setLoading(true);
    try {
      // Fetch current installer assignments with territory details
      const { data: assignments, error: assignmentsError } = await supabase
        .from('installer_territories')
        .select(`
          territories!inner(
            id,
            county_fips,
            county_name,
            state_code,
            zip_codes,
            territory_type
          )
        `)
        .eq('installer_id', userId);

      if (assignmentsError) throw assignmentsError;

      // Process assignments into territory format
      const territories: Territory[] = assignments?.map(a => ({
        id: a.territories.id,
        county_fips: a.territories.county_fips,
        county_name: a.territories.county_name,
        state_code: a.territories.state_code,
        zip_codes: a.territories.zip_codes || [],
        territory_type: a.territories.territory_type
      })) || [];

      // Extract all assigned zip codes
      const allZipCodes = assignments?.flatMap(a => a.territories.zip_codes || []).filter(Boolean) || [];

      setAssignedTerritories(territories);
      setAssignedZipCodes(allZipCodes);

    } catch (error) {
      console.error('Error fetching assigned territories:', error);
      toast({
        title: "Error",
        description: "Failed to load territory assignments",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading territory assignments...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          This displays your currently assigned territories. Contact an administrator to modify your territory assignments.
        </AlertDescription>
      </Alert>

      {/* Summary Statistics */}
      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <Card>
          <CardContent className="pt-3 md:pt-6 pb-3 md:pb-6">
            <div className="flex items-center gap-2 md:flex-col md:items-start">
              <MapPin className="w-4 h-4 md:hidden text-primary" />
              <div>
                <div className="text-lg md:text-2xl font-bold text-primary">{assignedTerritories.length}</div>
                <p className="text-xs md:text-sm text-muted-foreground">Counties</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 md:pt-6 pb-3 md:pb-6">
            <div className="flex items-center gap-2 md:flex-col md:items-start">
              <MapPin className="w-4 h-4 md:hidden text-primary" />
              <div>
                <div className="text-lg md:text-2xl font-bold text-primary">{assignedZipCodes.length}</div>
                <p className="text-xs md:text-sm text-muted-foreground">Zip Codes</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 md:pt-6 pb-3 md:pb-6">
            <div className="flex items-center gap-2 md:flex-col md:items-start">
              <MapPin className="w-4 h-4 md:hidden text-primary" />
              <div>
                <div className="text-lg md:text-2xl font-bold text-primary">
                  {assignedTerritories.length > 0 ? `${assignedTerritories[0].state_code}` : 'N/A'}
                </div>
                <p className="text-xs md:text-sm text-muted-foreground">State</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assigned Counties Display */}
      <div className="space-y-4">
        <h3 className="text-base md:text-lg font-semibold flex items-center gap-2">
          <MapPin className="w-4 h-4 md:w-5 md:h-5" />
          Your Assigned Territories
        </h3>
        
        {assignedTerritories.length > 0 ? (
          assignedTerritories.map((territory) => {
            const territoryZipCodes = territory.zip_codes || [];
            
            return (
              <Card key={territory.county_fips} className="border-primary bg-primary/5">
                <CardHeader className="pb-2 md:pb-3">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle className="text-sm md:text-base flex items-center gap-2">
                        <MapPin className="w-3 h-3 md:w-4 md:h-4" />
                        {territory.county_name}, {territory.state_code}
                      </CardTitle>
                      <p className="text-xs md:text-sm text-muted-foreground mt-1">
                        <span className="hidden md:inline">FIPS: {territory.county_fips} • </span>
                        {territoryZipCodes.length} zip codes
                        {territory.territory_type === 'custom' && (
                          <Badge variant="outline" className="ml-2 text-xs">Custom</Badge>
                        )}
                      </p>
                    </div>
                    
                    <Badge variant="secondary" className="text-xs md:text-sm self-start md:self-center">
                      {territoryZipCodes.length}
                    </Badge>
                  </div>
                </CardHeader>
                
                {territoryZipCodes.length > 0 && (
                  <CardContent className="pt-0">
                    <Separator className="mb-2 md:mb-3" />
                    <div className="space-y-1 md:space-y-2">
                      <h4 className="text-xs md:text-sm font-medium text-muted-foreground">Assigned Zip Codes:</h4>
                      <div className="flex flex-wrap gap-1">
                        {territoryZipCodes.slice(0, 10).map((zipCode) => (
                          <Badge key={zipCode} variant="outline" className="text-xs">
                            {zipCode}
                          </Badge>
                        ))}
                        {territoryZipCodes.length > 10 && (
                          <Badge variant="outline" className="text-xs bg-muted">
                            +{territoryZipCodes.length - 10} more
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Territories Assigned</h3>
              <p className="text-muted-foreground">
                You don't have any territories assigned yet. Contact an administrator to get assigned to territories.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default InstallerTerritoryManagement;