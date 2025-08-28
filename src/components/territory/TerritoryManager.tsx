import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  MapPin, 
  Users, 
  AlertTriangle, 
  Settings, 
  FileText,
  Eye,
  EyeOff,
  Save,
  CheckSquare,
  Square
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import CountySelector from "./CountySelector";
import CoverageMap from "./CoverageMap";


interface Installer {
  id: string;
  name: string;
  company: string;
  phone: string;
  is_active: boolean;
}

interface TerritoryAssignment {
  installer_id: string;
  territory_id: string;
  is_primary: boolean;
  installer_name: string;
  county_name: string;
  state_code: string;
  territory_type: string;
}

interface ConflictData {
  county_fips: string;
  county_name: string;
  state_code: string;
  installers: { id: string; name: string }[];
}

interface ZipCode {
  zip_code: string;
  county_fips: string;
  quadrant: string;
  coordinates?: any;
  isAssigned: boolean;
}

const TerritoryManager = () => {
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [assignments, setAssignments] = useState<TerritoryAssignment[]>([]);
  const [conflicts, setConflicts] = useState<ConflictData[]>([]);
  const [selectedInstaller, setSelectedInstaller] = useState<string>("");
  const [installerCounties, setInstallerCounties] = useState<string[]>([]);
  const [zipCodes, setZipCodes] = useState<ZipCode[]>([]);
  const [selectedZipCodes, setSelectedZipCodes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingZips, setLoadingZips] = useState(false);
  const [savingZips, setSavingZips] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [activeTab, setActiveTab] = useState("assignments");
  const { toast } = useToast();

  useEffect(() => {
    fetchInstallers();
    fetchAssignments();
    detectConflicts();
  }, []);

  const fetchInstallers = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'installer')
      .order('name');

    if (!error && data) {
      setInstallers(data.map(profile => ({
        id: profile.user_id,
        name: profile.name,
        company: profile.company || '',
        phone: profile.phone || '',
        is_active: profile.is_active || false
      })));
    }
    setLoading(false);
  };

  const fetchAssignments = async () => {
    const { data, error } = await supabase
      .from('installer_territories')
      .select(`
        installer_id,
        territory_id,
        is_primary,
        territories!inner(
          county_name,
          state_code,
          territory_type,
          county_fips
        )
      `);

    if (!error && data) {
      // Fetch installer names separately
      const installerIds = [...new Set(data.map(item => item.installer_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', installerIds);

      const installerMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      setAssignments(data.map(item => ({
        installer_id: item.installer_id,
        territory_id: item.territory_id,
        is_primary: item.is_primary,
        installer_name: installerMap.get(item.installer_id) || 'Unknown',
        county_name: item.territories.county_name,
        state_code: item.territories.state_code,
        territory_type: item.territories.territory_type
      })));
    }
  };

  const detectConflicts = async () => {
    // No more conflicts - multiple installers can work in same county
    // Only prevent duplicate zip code assignments within same installer
    setConflicts([]);
  };

  const handleInstallerSelect = async (installerId: string) => {
    setSelectedInstaller(installerId);
    
    // Fetch current counties for this installer
    const { data, error } = await supabase
      .from('installer_territories')
      .select(`
        territories!inner(county_fips)
      `)
      .eq('installer_id', installerId);

    if (!error && data) {
      const countyFips = data.map(item => item.territories.county_fips);
      setInstallerCounties(countyFips);
      
      // Fetch zip codes for the installer's territories
      if (countyFips.length > 0) {
        fetchZipCodesForInstaller(installerId, countyFips);
      } else {
        setZipCodes([]);
        setSelectedZipCodes([]);
      }
    }
  };

  const fetchZipCodesForInstaller = async (installerId: string, countyFips: string[]) => {
    if (countyFips.length === 0) {
      setZipCodes([]);
      setSelectedZipCodes([]);
      return;
    }

    setLoadingZips(true);
    try {
      // Fetch all zip codes for the installer's counties
      const { data: zipData, error: zipError } = await supabase
        .from('zip_code_quadrants')
        .select('*')
        .in('county_fips', countyFips)
        .order('zip_code');

      if (zipError) throw zipError;

      // Check which zip codes are already assigned to THIS SPECIFIC installer
      const { data: assignedData, error: assignedError } = await supabase
        .from('installer_territories')
        .select(`
          territories!inner(
            zip_codes
          )
        `)
        .eq('installer_id', installerId);

      if (assignedError) throw assignedError;

      // Flatten assigned zip codes for THIS installer only
      const assignedZipCodes = assignedData
        ?.flatMap(item => item.territories.zip_codes || [])
        .filter(Boolean) || [];

      // Mark zip codes as assigned for THIS installer only
      const zipCodesWithStatus: ZipCode[] = zipData?.map(zip => ({
        zip_code: zip.zip_code,
        county_fips: zip.county_fips,
        quadrant: zip.quadrant,
        coordinates: zip.coordinates,
        isAssigned: assignedZipCodes.includes(zip.zip_code) // Only for this installer
      })) || [];

      setZipCodes(zipCodesWithStatus);
      setSelectedZipCodes(assignedZipCodes);

    } catch (error) {
      console.error('Error fetching zip codes:', error);
      toast({
        title: "Error",
        description: "Failed to fetch zip codes",
        variant: "destructive"
      });
    } finally {
      setLoadingZips(false);
    }
  };

  const handleCountyAssignmentChange = async (counties: string[]) => {
    if (!selectedInstaller) return;

    try {
      // Remove existing assignments for this installer
      await supabase
        .from('installer_territories')
        .delete()
        .eq('installer_id', selectedInstaller);

      if (counties.length > 0) {
        // Get territory IDs for the selected counties
        const { data: territories, error: territoryError } = await supabase
          .from('territories')
          .select('id, county_fips')
          .in('county_fips', counties)
          .eq('territory_type', 'county');

        if (territoryError) throw territoryError;

        // Use admin function to assign territories
        for (const territory of territories) {
          const { error: assignError } = await supabase.rpc('admin_assign_installer_territory', {
            p_installer_id: selectedInstaller,
            p_territory_id: territory.id,
            p_is_primary: false
          });

          if (assignError) throw assignError;
        }
      }

      setInstallerCounties(counties);
      fetchAssignments();
      detectConflicts();
      
      // Refresh zip codes for the new counties
      fetchZipCodesForInstaller(selectedInstaller, counties);
      
      toast({
        title: "Success",
        description: `Territory assignments updated for installer`
      });

    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update territory assignments",
        variant: "destructive"
      });
    }
  };

  const handleZipCodeToggle = (zipCode: string, checked: boolean) => {
    if (checked) {
      setSelectedZipCodes(prev => [...prev, zipCode]);
    } else {
      setSelectedZipCodes(prev => prev.filter(z => z !== zipCode));
    }
  };

  const handleSelectAllZips = () => {
    const allUnassignedZips = zipCodes.filter(z => !z.isAssigned).map(z => z.zip_code);
    const currentlyAssigned = zipCodes.filter(z => z.isAssigned).map(z => z.zip_code);
    setSelectedZipCodes([...currentlyAssigned, ...allUnassignedZips]);
  };

  const handleSelectNoneZips = () => {
    const currentlyAssigned = zipCodes.filter(z => z.isAssigned).map(z => z.zip_code);
    setSelectedZipCodes(currentlyAssigned);
  };

  const saveZipAssignments = async () => {
    if (!selectedInstaller) return;

    setSavingZips(true);
    try {
      // Get territories assigned to THIS installer only
      const { data: installerTerritories } = await supabase
        .from('installer_territories')
        .select(`
          territory_id,
          territories!inner(
            id,
            county_fips
          )
        `)
        .eq('installer_id', selectedInstaller);

      if (installerTerritories && installerTerritories.length > 0) {
        // Update each territory with the zip codes belonging to its county for THIS installer
        for (const assignment of installerTerritories) {
          const territory = assignment.territories;
          const territoryZipCodes = selectedZipCodes.filter(zipCode => 
            zipCodes.some(z => z.zip_code === zipCode && z.county_fips === territory.county_fips)
          );

          // Create installer-specific territory record if it doesn't exist
          const { data: existingTerritory } = await supabase
            .from('territories')
            .select('id')
            .eq('county_fips', territory.county_fips)
            .eq('territory_type', 'custom')
            .like('name', `%${selectedInstaller}%`)
            .maybeSingle();

          if (existingTerritory) {
            // Update existing installer-specific territory
            const { error: updateError } = await supabase
              .from('territories')
              .update({
                zip_codes: territoryZipCodes,
                updated_at: new Date().toISOString()
              })
              .eq('id', existingTerritory.id);

            if (updateError) throw updateError;
          } else {
            // Create new installer-specific territory
            const { data: newTerritory, error: createError } = await supabase
              .from('territories')
              .insert({
                name: `${territory.county_fips}_installer_${selectedInstaller}`,
                territory_type: 'custom',
                county_fips: territory.county_fips,
                zip_codes: territoryZipCodes,
                parent_territory_id: territory.id
              })
              .select('id')
              .single();

            if (createError) throw createError;

            // Update installer territory assignment to point to new territory
            const { error: assignError } = await supabase
              .from('installer_territories')
              .update({ territory_id: newTerritory.id })
              .eq('installer_id', selectedInstaller)
              .eq('territory_id', territory.id);

            if (assignError) throw assignError;
          }
        }
      }

      toast({
        title: "Success",
        description: `Zip code assignments updated successfully`,
      });

      // Refresh zip codes to show updated assignment status
      fetchZipCodesForInstaller(selectedInstaller, installerCounties);

    } catch (error) {
      console.error('Error saving zip assignments:', error);
      toast({
        title: "Error",
        description: "Failed to save zip code assignments",
        variant: "destructive"
      });
    } finally {
      setSavingZips(false);
    }
  };

  const resolveConflict = async (conflictData: ConflictData, keepInstallerId: string) => {
    try {
      // Remove assignments for all other installers in this county
      const { data: territories } = await supabase
        .from('territories')
        .select('id')
        .eq('county_fips', conflictData.county_fips);

      if (territories && territories.length > 0) {
        await supabase
          .from('installer_territories')
          .delete()
          .eq('territory_id', territories[0].id)
          .neq('installer_id', keepInstallerId);

        fetchAssignments();
        detectConflicts();

        toast({
          title: "Conflict Resolved",
          description: `County assigned exclusively to selected installer`
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to resolve conflict",
        variant: "destructive"
      });
    }
  };

  const toggleInstallerStatus = async (installerId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('profiles')
      .update({ is_active: !currentStatus })
      .eq('user_id', installerId);

    if (!error) {
      fetchInstallers();
      toast({
        title: "Success",
        description: `Installer ${!currentStatus ? 'activated' : 'deactivated'}`
      });
    }
  };

  const activeInstallers = installers.filter(i => showInactive || i.is_active);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading territory management...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3 md:pb-6">
          <CardTitle className="text-base md:text-xl flex items-center gap-2">
            <MapPin className="w-4 h-4 md:w-5 md:h-5" />
            Territory Management
          </CardTitle>
          <p className="text-xs md:text-sm text-muted-foreground">
            Manage installer territory assignments and coverage
          </p>
          
          {/* Mobile: Stats in grid, Desktop: horizontal */}
          <div className="grid grid-cols-3 gap-2 md:flex md:items-center md:gap-4 mt-3 md:mt-4">
            <div className="flex items-center gap-1 md:gap-2">
              <Users className="w-3 h-3 md:w-4 md:h-4 text-primary" />
              <div className="md:flex md:items-center md:gap-1">
                <span className="text-sm md:text-base font-semibold">{installers.length}</span>
                <span className="text-xs md:text-sm text-muted-foreground">Installers</span>
              </div>
            </div>
            <div className="flex items-center gap-1 md:gap-2">
              <MapPin className="w-3 h-3 md:w-4 md:h-4 text-primary" />
              <div className="md:flex md:items-center md:gap-1">
                <span className="text-sm md:text-base font-semibold">{assignments.length}</span>
                <span className="text-xs md:text-sm text-muted-foreground">Assignments</span>
              </div>
            </div>
            <div className="flex items-center gap-1 md:gap-2">
              <AlertTriangle className="w-3 h-3 md:w-4 md:h-4 text-primary" />
              <div className="md:flex md:items-center md:gap-1">
                <span className="text-sm md:text-base font-semibold">{conflicts.length}</span>
                <span className="text-xs md:text-sm text-muted-foreground">Conflicts</span>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Tabs defaultValue="assignments" className="w-full" onValueChange={(value) => setActiveTab(value)}>
        <TabsList className="grid w-full grid-cols-3 h-auto">
          <TabsTrigger value="assignments" className="text-xs md:text-sm px-2 md:px-3 py-2">
            <span className="md:hidden">Assign</span>
            <span className="hidden md:inline">Territory Assignments</span>
          </TabsTrigger>
          <TabsTrigger value="conflicts" className="text-xs md:text-sm px-2 md:px-3 py-2">
            <span className="md:hidden">Conflicts</span>
            <span className="hidden md:inline">Conflict Resolution</span>
          </TabsTrigger>
          <TabsTrigger value="overview" className="text-xs md:text-sm px-2 md:px-3 py-2">
            <span className="md:hidden">Overview</span>
            <span className="hidden md:inline">Coverage Overview</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="space-y-4">
            <Card>
              <CardHeader className="pb-3 md:pb-6">
                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3">
                  <div>
                    <CardTitle className="text-base md:text-lg flex items-center gap-2">
                      <Users className="w-4 h-4 md:w-5 md:h-5" />
                      Territory Assignment
                    </CardTitle>
                    <p className="text-xs md:text-sm text-muted-foreground mt-1">
                      Assign territories to installers
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowInactive(!showInactive)}
                    className="flex items-center gap-2 self-start md:self-center"
                  >
                    {showInactive ? <EyeOff className="w-3 h-3 md:w-4 md:h-4" /> : <Eye className="w-3 h-3 md:w-4 md:h-4" />}
                    <span className="text-xs md:text-sm">
                      {showInactive ? 'Hide Inactive' : 'Show Inactive'}
                    </span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 md:space-y-4">
                <div>
                  <Label htmlFor="installer-select" className="text-xs md:text-sm">Select Installer</Label>
                  <select
                    id="installer-select"
                    value={selectedInstaller}
                    onChange={(e) => handleInstallerSelect(e.target.value)}
                    className="w-full px-2 md:px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Choose an installer...</option>
                    {activeInstallers.map(installer => (
                      <option key={installer.id} value={installer.id}>
                        <span className="md:hidden">{installer.name}</span>
                        <span className="hidden md:inline">{installer.name} - {installer.company}</span>
                        {!installer.is_active && ' (Inactive)'}
                      </option>
                    ))}
                  </select>
                </div>

              {selectedInstaller && (
                <>
                  {/* Display Current Assignments */}
                  <Card className="bg-blue-50 border-blue-200">
                    <CardHeader className="pb-2 md:pb-4">
                      <CardTitle className="text-sm md:text-lg text-blue-800">
                        Current Assignments - {installers.find(i => i.id === selectedInstaller)?.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {assignments.filter(a => a.installer_id === selectedInstaller).length > 0 ? (
                        <div className="space-y-2 md:space-y-4">
                          <div>
                            <h4 className="text-xs md:text-sm font-semibold text-blue-700 mb-1 md:mb-2">Counties:</h4>
                            <div className="flex flex-wrap gap-1 md:gap-2">
                              {assignments
                                .filter(a => a.installer_id === selectedInstaller)
                                .map(assignment => (
                                  <Badge key={assignment.territory_id} className="bg-blue-100 text-blue-800 border-blue-300 text-xs">
                                    <span className="md:hidden">{assignment.county_name}</span>
                                    <span className="hidden md:inline">{assignment.county_name}, {assignment.state_code}</span>
                                    {assignment.territory_type === 'custom' && (
                                      <span className="ml-1 text-xs">(Custom)</span>
                                    )}
                                  </Badge>
                                ))}
                            </div>
                          </div>
                          {selectedZipCodes.length > 0 && (
                            <div>
                              <h4 className="text-xs md:text-sm font-semibold text-blue-700 mb-1 md:mb-2">
                                Zip Codes ({selectedZipCodes.length}):
                              </h4>
                              <div className="flex flex-wrap gap-1 max-h-16 md:max-h-20 overflow-y-auto">
                                {selectedZipCodes.slice(0, 15).map(zip => (
                                  <Badge key={zip} variant="outline" className="text-xs">
                                    {zip}
                                  </Badge>
                                ))}
                                {selectedZipCodes.length > 15 && (
                                  <Badge variant="outline" className="text-xs bg-muted">
                                    +{selectedZipCodes.length - 15}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs md:text-sm text-blue-600">No territories currently assigned to this installer.</p>
                      )}
                    </CardContent>
                  </Card>

                  <CountySelector
                    selectedCounties={installerCounties}
                    onCountyChange={handleCountyAssignmentChange}
                    installerId={selectedInstaller}
                    showQuadrants={true}
                  />

                  {/* Zip Code Assignment Section */}
                  {zipCodes.length > 0 && (
                    <Card className="mt-3 md:mt-4">
                      <CardHeader className="pb-2 md:pb-4">
                        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-2 md:gap-4">
                          <div>
                            <CardTitle className="text-sm md:text-base flex items-center gap-2">
                              <MapPin className="w-4 h-4 md:w-5 md:h-5" />
                              Zip Code Assignment
                            </CardTitle>
                            <p className="text-xs md:text-sm text-muted-foreground mt-1">
                              {zipCodes.length} available zip codes
                            </p>
                          </div>
                          {zipCodes.filter(z => !z.isAssigned).length > 0 && (
                            <div className="flex gap-1 md:gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleSelectAllZips}
                                className="flex items-center gap-1 md:gap-2 px-2 md:px-3"
                              >
                                <CheckSquare className="w-3 h-3 md:w-4 md:h-4" />
                                <span className="text-xs md:text-sm">Select All</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleSelectNoneZips}
                                className="flex items-center gap-1 md:gap-2 px-2 md:px-3"
                              >
                                <Square className="w-3 h-3 md:w-4 md:h-4" />
                                <span className="text-xs md:text-sm">Clear</span>
                              </Button>
                            </div>
                          )}
                        </div>
                        <div className="text-xs md:text-sm text-muted-foreground mt-2">
                          Selected: {selectedZipCodes.length} | 
                          Available: {zipCodes.filter(z => !z.isAssigned).length} | 
                          Assigned: {zipCodes.filter(z => z.isAssigned).length}
                        </div>
                      </CardHeader>
                      <CardContent>
                        {loadingZips ? (
                          <div className="text-center py-8">
                            <div className="w-6 h-6 mx-auto animate-spin rounded-full border-2 border-primary border-t-transparent" />
                            <p className="mt-2 text-gray-600">Loading zip codes...</p>
                          </div>
                        ) : (
                          <div className="space-y-3 md:space-y-4">
                            {/* Zip Code Grid */}
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 md:gap-3 max-h-64 md:max-h-96 overflow-y-auto border rounded-md p-2 md:p-4">
                              {zipCodes.map(zipCode => (
                                <div
                                  key={zipCode.zip_code}
                                  className={`flex items-center space-x-1 md:space-x-2 p-1 md:p-2 rounded border ${
                                    zipCode.isAssigned ? 'bg-blue-50 border-blue-200' : 'bg-white'
                                  }`}
                                >
                                  <Checkbox
                                    id={zipCode.zip_code}
                                    checked={selectedZipCodes.includes(zipCode.zip_code)}
                                    onCheckedChange={(checked) => 
                                      handleZipCodeToggle(zipCode.zip_code, checked as boolean)
                                    }
                                    className="w-3 h-3 md:w-4 md:h-4"
                                  />
                                  <Label 
                                    htmlFor={zipCode.zip_code}
                                    className={`flex-1 text-xs md:text-sm ${zipCode.isAssigned ? 'text-blue-700' : ''}`}
                                  >
                                    {zipCode.zip_code}
                                    {zipCode.isAssigned && (
                                      <Badge variant="secondary" className="ml-1 text-xs hidden md:inline-flex">
                                        Assigned
                                      </Badge>
                                    )}
                                  </Label>
                                </div>
                              ))}
                            </div>

                            {/* Save Button */}
                            <div className="flex justify-end">
                              <Button 
                                onClick={saveZipAssignments}
                                disabled={selectedZipCodes.length === 0 || savingZips}
                                size="sm"
                                className="min-w-[100px] md:min-w-[120px]"
                              >
                                {savingZips ? (
                                  <>
                                    <div className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                    <span className="text-xs md:text-sm">Saving...</span>
                                  </>
                                ) : (
                                  <>
                                    <Save className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
                                    <span className="text-xs md:text-sm">Save Zip Codes</span>
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conflicts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                Conflict Resolution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12">
                <div className="bg-gray-50 rounded-lg p-8 max-w-md mx-auto">
                  <div className="text-6xl mb-4">🚧</div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Feature Coming Soon</h3>
                  <p className="text-gray-600">
                    Conflict resolution tools are currently under development. 
                    This feature will help you resolve territory overlaps and assignment conflicts.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overview" className="space-y-4">
          <div className="flex justify-end mb-4">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  setLoading(true);
                  toast({
                    title: "Updating Boundaries",
                    description: "Fetching real boundary data from Census Bureau...",
                  });
                  
                  const { data, error } = await supabase.functions.invoke('backfill-territory-data');
                  if (error) {
                    console.error('Backfill error:', error);
                    toast({
                      title: "Error",
                      description: "Failed to update territory boundaries",
                      variant: "destructive"
                    });
                  } else {
                    toast({
                      title: "Success",
                      description: `${data.message}`,
                    });
                    // Refresh the page to show updated boundaries
                    setTimeout(() => window.location.reload(), 2000);
                  }
                } catch (error) {
                  console.error('Error calling backfill function:', error);
                  toast({
                    title: "Error",
                    description: "Failed to update territory boundaries",
                    variant: "destructive"
                  });
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
            >
              {loading ? "Updating..." : "🗺️ Update Real Boundaries"}
            </Button>
          </div>
          
          <CoverageMap isVisible={activeTab === "overview"} />
          
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Installer Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {activeInstallers.map(installer => {
                  const installerAssignments = assignments.filter(a => a.installer_id === installer.id);
                  return (
                    <div key={installer.id} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-medium">{installer.name}</h4>
                          <p className="text-sm text-gray-600">{installer.company}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={installer.is_active ? "default" : "secondary"}>
                            {installer.is_active ? "Active" : "Inactive"}
                          </Badge>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleInstallerStatus(installer.id, installer.is_active)}
                          >
                            {installer.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {installerAssignments.length === 0 ? (
                          <span className="text-sm text-gray-500">No territory assignments</span>
                        ) : (
                          installerAssignments.map(assignment => (
                            <Badge 
                              key={assignment.territory_id}
                              variant={assignment.is_primary ? "default" : "secondary"}
                            >
                              {assignment.county_name}, {assignment.state_code}
                              {assignment.is_primary && " 🏠"}
                            </Badge>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TerritoryManager;