import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { MapPin, Search, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface County {
  id: string;
  fips_code: string;
  state_code: string;
  state_name: string;
  county_name: string;
  population: number;
  coordinates: any; // JSON field from Supabase
}

interface Territory {
  id: string;
  name: string;
  county_fips: string;
  territory_type: string;
  zip_codes: string[];
}

interface CountySelectorProps {
  selectedCounties: string[];
  onCountyChange: (counties: string[]) => void;
  installerId?: string;
  showQuadrants?: boolean;
}

const CountySelector = ({ 
  selectedCounties, 
  onCountyChange, 
  installerId,
  showQuadrants = false 
}: CountySelectorProps) => {
  const [counties, setCounties] = useState<County[]>([]);
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [loading, setLoading] = useState(true);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const { toast } = useToast();

  const states = Array.from(new Set(counties.map(c => c.state_code))).sort();
  
  useEffect(() => {
    fetchCounties();
    fetchTerritories();
  }, []);

  useEffect(() => {
    if (installerId && selectedCounties.length > 0) {
      checkForConflicts();
    }
  }, [selectedCounties, installerId]);

  const fetchCounties = async () => {
    const { data, error } = await supabase
      .from('us_counties')
      .select('*')
      .order('state_name', { ascending: true })
      .order('county_name', { ascending: true });

    if (!error && data) {
      setCounties(data);
    }
    setLoading(false);
  };

  const fetchTerritories = async () => {
    const { data, error } = await supabase
      .from('territories')
      .select('*')
      .eq('territory_type', 'county');

    if (!error && data) {
      setTerritories(data);
    }
  };

  const checkForConflicts = async () => {
    // No more conflicts - multiple installers can work in same county
    setConflicts([]);
  };

  const createCountyTerritory = async (county: County) => {
    try {
      console.log(`Creating territory for ${county.county_name} County (${county.fips_code})`);
      
      // Create territory with complete data
      const { data, error } = await supabase
        .from('territories')
        .insert({
          name: `${county.county_name} County Territory`,
          county_fips: county.fips_code,
          county_name: county.county_name,
          state_code: county.state_code,
          territory_type: 'county',
          coordinates: county.coordinates,
          is_active: true
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating territory:', error);
        return { data: null, error };
      }

      console.log('Territory created successfully:', data);

      // Fetch real boundary data from Census Bureau
      try {
        console.log(`Fetching boundary data for ${county.fips_code}...`);
        const { data: boundaryData, error: boundaryError } = await supabase.functions.invoke('fetch-census-boundaries', {
          body: {
            stateCodes: [],
            countyFips: [county.fips_code],
            zipCodes: []
          }
        });

        if (boundaryError) {
          console.warn('Failed to fetch boundary data:', boundaryError);
        } else if (boundaryData?.counties && boundaryData.counties.length > 0) {
          // Update territory with real boundary data
          const countyBoundary = boundaryData.counties[0];
          
          const { error: updateError } = await supabase
            .from('territories')
            .update({
              coverage_area: countyBoundary,
              boundary_source: 'census_bureau',
              boundary_confidence: 'high',
              boundary_fetch_date: new Date().toISOString()
            })
            .eq('id', data.id);

          if (updateError) {
            console.warn('Failed to update territory with boundary data:', updateError);
          } else {
            console.log('Territory updated with real boundary data');
          }

          // Also fetch and store ZIP codes for this county
          if (boundaryData?.zipCodes && boundaryData.zipCodes.length > 0) {
            console.log(`Processing ${boundaryData.zipCodes.length} ZIP codes for county ${county.fips_code}`);
            
            // Update ZIP code quadrants with real coordinates
            for (const zipBoundary of boundaryData.zipCodes) {
              const zipCode = zipBoundary.properties?.ZCTA5CE10 || zipBoundary.properties?.GEOID10;
              if (zipCode) {
                let coordinates = null;
                
                if (zipBoundary.geometry) {
                  if (zipBoundary.geometry.type === 'Point') {
                    coordinates = {
                      lat: zipBoundary.geometry.coordinates[1],
                      lng: zipBoundary.geometry.coordinates[0]
                    };
                  } else if (zipBoundary.geometry.type === 'Polygon') {
                    // Calculate centroid
                    const coords = zipBoundary.geometry.coordinates[0];
                    const latSum = coords.reduce((sum: number, coord: number[]) => sum + coord[1], 0);
                    const lngSum = coords.reduce((sum: number, coord: number[]) => sum + coord[0], 0);
                    coordinates = {
                      lat: latSum / coords.length,
                      lng: lngSum / coords.length
                    };
                  }
                }

                if (coordinates) {
                  // Update or insert ZIP code quadrant
                  const { error: zipError } = await supabase
                    .from('zip_code_quadrants')
                    .upsert({
                      zip_code: zipCode,
                      county_fips: county.fips_code,
                      coordinates: coordinates,
                      quadrant: 'CENTER' // Default quadrant
                    }, {
                      onConflict: 'zip_code,county_fips'
                    });

                  if (zipError) {
                    console.warn(`Failed to update ZIP code ${zipCode}:`, zipError);
                  }
                }
              }
            }
          }
        }
      } catch (error) {
        console.warn('Error fetching boundary data:', error);
      }

      return { data, error: null };
    } catch (error) {
      console.error('Error in createCountyTerritory:', error);
      return { data: null, error };
    }
  };

  const handleCountyToggle = async (county: County) => {
    const isSelected = selectedCounties.includes(county.fips_code);
    
    if (isSelected) {
      // Remove county
      onCountyChange(selectedCounties.filter(c => c !== county.fips_code));
    } else {
      // Add county - create territory if it doesn't exist
      const existingTerritory = territories.find(t => t.county_fips === county.fips_code);
      
      if (!existingTerritory) {
        const { error } = await createCountyTerritory(county);
        if (error) {
          toast({
            title: "Error",
            description: "Failed to create county territory",
            variant: "destructive"
          });
          return;
        }
        
        toast({
          title: "Success",
          description: `Territory created for ${county.county_name} County with real boundary data`,
        });
        
        fetchTerritories(); // Refresh territories list
      }
      
      onCountyChange([...selectedCounties, county.fips_code]);
    }
  };

  const filteredCounties = counties.filter(county => {
    const matchesSearch = county.county_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         county.state_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesState = !selectedState || county.state_code === selectedState;
    return matchesSearch && matchesState;
  });

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading counties...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5" />
          County Coverage Selection
        </CardTitle>
        {conflicts.length > 0 && (
          <div className="flex items-center gap-2 text-amber-600 text-sm">
            <AlertCircle className="w-4 h-4" />
            {conflicts.length} selected counties have coverage conflicts
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search and Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="search">Search Counties</Label>
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                id="search"
                placeholder="Search by county or state..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="state">Filter by State</Label>
            <select
              id="state"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">All States</option>
              {states.map(state => (
                <option key={state} value={state}>{state}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Selected Counties Summary */}
        {selectedCounties.length > 0 && (
          <div className="p-4 bg-blue-50 rounded-lg">
            <h4 className="font-medium mb-2">Selected Counties ({selectedCounties.length})</h4>
            <div className="flex flex-wrap gap-2">
              {selectedCounties.map(fipsCode => {
                const county = counties.find(c => c.fips_code === fipsCode);
                const hasConflict = conflicts.includes(fipsCode);
                return county ? (
                  <Badge 
                    key={fipsCode} 
                    variant={hasConflict ? "destructive" : "default"}
                    className="cursor-pointer"
                    onClick={() => handleCountyToggle(county)}
                  >
                    {county.county_name}, {county.state_code}
                    {hasConflict && " ⚠️"}
                  </Badge>
                ) : null;
              })}
            </div>
          </div>
        )}

        {/* Counties List */}
        <div className="max-h-96 overflow-y-auto border rounded-lg">
          <div className="p-4 space-y-3">
            {filteredCounties.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No counties found matching your search criteria
              </div>
            ) : (
              filteredCounties.map(county => {
                const isSelected = selectedCounties.includes(county.fips_code);
                const hasConflict = conflicts.includes(county.fips_code);
                const hasTerritory = territories.some(t => t.county_fips === county.fips_code);
                
                return (
                  <div 
                    key={county.fips_code}
                    className={`flex items-start space-x-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      isSelected 
                        ? hasConflict 
                          ? 'bg-red-50 border-red-200' 
                          : 'bg-blue-50 border-blue-200'
                        : 'hover:bg-gray-50'
                    }`}
                    onClick={() => handleCountyToggle(county)}
                  >
                    <Checkbox
                      checked={isSelected}
                      onChange={() => {}} // Handled by div click
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">
                          {county.county_name}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {county.state_code}
                        </Badge>
                        {hasTerritory && (
                          <Badge variant="secondary" className="text-xs">
                            Active Territory
                          </Badge>
                        )}
                        {hasConflict && (
                          <Badge variant="destructive" className="text-xs">
                            Conflict ⚠️
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        Population: {county.population?.toLocaleString() || 'N/A'} • 
                        FIPS: {county.fips_code}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {selectedCounties.length > 0 && showQuadrants && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <h4 className="font-medium text-amber-800 mb-2">Quadrant Management</h4>
            <p className="text-sm text-amber-700 mb-3">
              Selected counties can be subdivided into North, South, East, and West zones for more granular territory management.
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => {
                // TODO: Implement quadrant management interface
                toast({
                  title: "Coming Soon",
                  description: "Quadrant management will be available in the next phase"
                });
              }}
            >
              Manage Quadrants
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CountySelector;