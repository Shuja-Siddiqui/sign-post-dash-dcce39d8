import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader } from "@googlemaps/js-api-loader";
import { useCensusBureau } from "@/hooks/useCensusBureau";

interface County {
  name: string;
  fips: string;
}

interface ZipCode {
  zip: string;
  county: string;
}

const AdminTerritoryManager = () => {
  const [selectedState, setSelectedState] = useState("");
  const [counties, setCounties] = useState<County[]>([]);
  const [selectedCounty, setSelectedCounty] = useState<string>(""); // Single county selection
  const [zipCodeInput, setZipCodeInput] = useState("");
  const [selectedZipCodes, setSelectedZipCodes] = useState<string[]>([]);
  const [loadingCounties, setLoadingCounties] = useState(false);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [geocoder, setGeocoder] = useState<google.maps.Geocoder | null>(null);
  const [saving, setSaving] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { loading: censusBureauLoading, loadCoverageAreas } = useCensusBureau();

  // US States list
  const US_STATES = [
    { code: "AL", name: "Alabama" },
    { code: "AK", name: "Alaska" },
    { code: "AZ", name: "Arizona" },
    { code: "AR", name: "Arkansas" },
    { code: "CA", name: "California" },
    { code: "CO", name: "Colorado" },
    { code: "CT", name: "Connecticut" },
    { code: "DE", name: "Delaware" },
    { code: "FL", name: "Florida" },
    { code: "GA", name: "Georgia" },
    { code: "HI", name: "Hawaii" },
    { code: "ID", name: "Idaho" },
    { code: "IL", name: "Illinois" },
    { code: "IN", name: "Indiana" },
    { code: "IA", name: "Iowa" },
    { code: "KS", name: "Kansas" },
    { code: "KY", name: "Kentucky" },
    { code: "LA", name: "Louisiana" },
    { code: "ME", name: "Maine" },
    { code: "MD", name: "Maryland" },
    { code: "MA", name: "Massachusetts" },
    { code: "MI", name: "Michigan" },
    { code: "MN", name: "Minnesota" },
    { code: "MS", name: "Mississippi" },
    { code: "MO", name: "Missouri" },
    { code: "MT", name: "Montana" },
    { code: "NE", name: "Nebraska" },
    { code: "NV", name: "Nevada" },
    { code: "NH", name: "New Hampshire" },
    { code: "NJ", name: "New Jersey" },
    { code: "NM", name: "New Mexico" },
    { code: "NY", name: "New York" },
    { code: "NC", name: "North Carolina" },
    { code: "ND", name: "North Dakota" },
    { code: "OH", name: "Ohio" },
    { code: "OK", name: "Oklahoma" },
    { code: "OR", name: "Oregon" },
    { code: "PA", name: "Pennsylvania" },
    { code: "RI", name: "Rhode Island" },
    { code: "SC", name: "South Carolina" },
    { code: "SD", name: "South Dakota" },
    { code: "TN", name: "Tennessee" },
    { code: "TX", name: "Texas" },
    { code: "UT", name: "Utah" },
    { code: "VT", name: "Vermont" },
    { code: "VA", name: "Virginia" },
    { code: "WA", name: "Washington" },
    { code: "WV", name: "West Virginia" },
    { code: "WI", name: "Wisconsin" },
    { code: "WY", name: "Wyoming" }
  ];

  useEffect(() => {
    initializeMap();
  }, []);

  useEffect(() => {
    if (selectedState && map && geocoder) {
      // Center map on selected state
      const stateName = US_STATES.find(s => s.code === selectedState)?.name;
      if (stateName) {
        geocoder.geocode({ address: stateName }, (results, status) => {
          if (status === 'OK' && results && results[0] && map) {
            map.setCenter(results[0].geometry.location);
            map.setZoom(6);
          }
        });
      }
      // Fetch counties for selected state
      fetchCounties(selectedState);
    }
  }, [selectedState, map, geocoder]);


  const initializeMap = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-google-maps-key');
      
      if (error || !data?.apiKey) {
        toast({
          title: "Error",
          description: "Failed to load Google Maps",
          variant: "destructive"
        });
        return;
      }

      const loader = new Loader({
        apiKey: data.apiKey,
        version: "weekly",
        libraries: ["places", "geometry"]
      });

      const google = await loader.load();
      
      if (mapRef.current) {
        const mapInstance = new google.maps.Map(mapRef.current, {
          center: { lat: 39.8283, lng: -98.5795 },
          zoom: 4,
          mapTypeId: google.maps.MapTypeId.ROADMAP
        });
        
        setMap(mapInstance);
        setGeocoder(new google.maps.Geocoder());
      }
    } catch (error) {
      console.error('Error initializing map:', error);
      toast({
        title: "Error",
        description: "Failed to initialize Google Maps",
        variant: "destructive"
      });
    }
  };

  const fetchCounties = async (stateCode: string) => {
    console.log('Fetching counties for state:', stateCode);
    setLoadingCounties(true);
    try {
      console.log('Invoking fetch-census-boundaries function...');
      const { data, error } = await supabase.functions.invoke('fetch-census-boundaries', {
        body: { 
          stateCodes: [stateCode], 
          countyFips: [], 
          zipCodes: [] 
        }
      });

      console.log('Edge function response:', { data, error });

      if (error) {
        console.error('Edge function error:', error);
        throw error;
      }

      if (!data || !data.counties) {
        console.error('No counties data in response:', data);
        throw new Error('No counties data received');
      }

      console.log('Counties received:', data.counties.length);

      const countyData: County[] = data.counties.map((county: any) => ({
        name: county.properties.NAME,
        fips: county.properties.GEOID
      }));

      console.log('Processed county data:', countyData);
      setCounties(countyData.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) {
      console.error('Error fetching counties:', error);
      toast({
        title: "Error",
        description: "Failed to fetch counties from Census Bureau",
        variant: "destructive"
      });
    } finally {
      setLoadingCounties(false);
    }
  };

  const addZipCode = () => {
    const input = zipCodeInput.trim();
    if (!input) return;

    // Split by comma and process each ZIP code
    const zipCodes = input.split(',').map(zip => zip.trim()).filter(zip => zip.length > 0);
    const validZipCodes: string[] = [];
    const invalidZipCodes: string[] = [];
    const duplicateZipCodes: string[] = [];

    zipCodes.forEach(zipCode => {
      if (!/^\d{5}$/.test(zipCode)) {
        invalidZipCodes.push(zipCode);
      } else if (selectedZipCodes.includes(zipCode)) {
        duplicateZipCodes.push(zipCode);
      } else {
        validZipCodes.push(zipCode);
      }
    });

    // Add valid ZIP codes
    if (validZipCodes.length > 0) {
      setSelectedZipCodes(prev => [...prev, ...validZipCodes]);
      setZipCodeInput("");
    }

    // Show error messages for invalid or duplicate ZIP codes
    if (invalidZipCodes.length > 0) {
      toast({
        title: "Invalid ZIP Codes",
        description: `These ZIP codes are invalid: ${invalidZipCodes.join(', ')}. Please enter valid 5-digit ZIP codes.`,
        variant: "destructive"
      });
    }

    if (duplicateZipCodes.length > 0) {
      toast({
        title: "Duplicate ZIP Codes",
        description: `These ZIP codes are already added: ${duplicateZipCodes.join(', ')}`,
        variant: "destructive"
      });
    }
  };

  const removeZipCode = (zipCode: string) => {
    setSelectedZipCodes(prev => prev.filter(zip => zip !== zipCode));
  };

  const handleZipCodeInputKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addZipCode();
    }
  };

  const saveTerritory = async () => {
    if (!selectedState || !selectedCounty || selectedZipCodes.length === 0) {
      toast({
        title: "Error",
        description: "Please select a state, a county, and at least one zip code",
        variant: "destructive"
      });
      return;
    }

    console.log('Attempting to save territory with ZIP codes:', selectedZipCodes);
    console.log('Total ZIP codes to save:', selectedZipCodes.length);

    setSaving(true);
    try {
      // Check if any zip codes already exist in the database
      const { data: existingZipCodes, error: zipCheckError } = await supabase
        .from('territories')
        .select('zip_codes')
        .not('zip_codes', 'is', null);

      if (zipCheckError) {
        throw zipCheckError;
      }

      // Flatten all existing zip codes
      const allExistingZips = existingZipCodes
        ?.flatMap(territory => territory.zip_codes || [])
        .filter(Boolean) || [];

      // Check for duplicates
      const duplicateZips = selectedZipCodes.filter(zip => allExistingZips.includes(zip));
      if (duplicateZips.length > 0) {
        toast({
          title: "Zip Code Conflict",
          description: `These zip codes already exist: ${duplicateZips.join(', ')}`,
          variant: "destructive"
        });
        setSaving(false);
        return;
      }

      // Check if state exists in us_counties table
      const { data: stateExists } = await supabase
        .from('us_counties')
        .select('id')
        .eq('state_code', selectedState)
        .limit(1)
        .single();

      // If state doesn't exist, create it
      if (!stateExists) {
        const stateName = US_STATES.find(s => s.code === selectedState)?.name;
        await supabase
          .from('us_counties')
          .insert({
            state_code: selectedState,
            state_name: stateName || selectedState,
            county_name: 'Default County',
            fips_code: `${selectedState}000`
          });
      }

      // Save territory for the selected county
      const county = counties.find(c => c.fips === selectedCounty);
      if (!county) {
        throw new Error('Selected county not found');
      }

      // Ensure county exists in us_counties table
      const { data: countyExists } = await supabase
        .from('us_counties')
        .select('id')
        .eq('fips_code', selectedCounty)
        .single();

      if (!countyExists) {
        const stateName = US_STATES.find(s => s.code === selectedState)?.name;
        await supabase
          .from('us_counties')
          .insert({
            state_code: selectedState,
            state_name: stateName || selectedState,
            county_name: county.name,
            fips_code: selectedCounty
          });
      }

      // Generate territory name
      const territoryName = `${county.name}, ${selectedState}`;

      // Check if territory already exists
      const { data: existingTerritory } = await supabase
        .from('territories')
        .select('id, zip_codes')
        .eq('name', territoryName)
        .eq('territory_type', 'county')
        .single();

        if (existingTerritory) {
          // Merge existing zip codes with new ones
          const existingZips = existingTerritory.zip_codes || [];
          const mergedZipCodes = [...new Set([...existingZips, ...selectedZipCodes])];
          
          console.log('Existing ZIP codes:', existingZips.length);
          console.log('Selected ZIP codes to merge:', selectedZipCodes.length);
          console.log('Merged ZIP codes total:', mergedZipCodes.length);
          console.log('All merged ZIP codes:', mergedZipCodes);
          
          const { data: updateResult, error: updateError } = await supabase
            .from('territories')
            .update({
              county_name: county.name,
              state_code: selectedState,
              zip_codes: mergedZipCodes,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingTerritory.id)
            .select();

          console.log('Update result:', updateResult);
          if (updateError) {
            console.error('Update error:', updateError);
            throw updateError;
          }
        } else {
          // Create new territory
          console.log('Creating new territory with ZIP codes:', selectedZipCodes);
          console.log('Total ZIP codes for new territory:', selectedZipCodes.length);
          
          const { data: insertResult, error: insertError } = await supabase
            .from('territories')
            .insert({
              name: territoryName,
              territory_type: 'county',
              county_name: county.name,
              state_code: selectedState,
              zip_codes: selectedZipCodes,
              is_active: true
            })
            .select();

          console.log('Insert result:', insertResult);
          if (insertError) {
            console.error('Insert error:', insertError);
            throw insertError;
          }
        }

        // Add zip codes to zip_code_quadrants table
        for (const zipCode of selectedZipCodes) {
          const { data: existingZipQuadrant } = await supabase
            .from('zip_code_quadrants')
            .select('id')
            .eq('zip_code', zipCode)
            .eq('county_fips', selectedCounty)
            .single();
          
          if (!existingZipQuadrant) {
            await supabase
              .from('zip_code_quadrants')
              .insert({
                zip_code: zipCode,
                county_fips: selectedCounty,
                quadrant: 'CENTER',
              });
          }
        }

      toast({
        title: "Success",
        description: `Territory saved successfully! Created/updated territory for ${county.name}, ${selectedState}.`,
      });

      // Clear form
      setSelectedState("");
      setCounties([]);
      setSelectedCounty("");
      setZipCodeInput("");
      setSelectedZipCodes([]);

    } catch (error) {
      console.error('Error saving territory:', error);
      toast({
        title: "Error",
        description: "Failed to save territory",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[800px]">
      {/* Left Panel - Territory Setup */}
      <Card className="flex flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Territory Setup
          </CardTitle>
          <p className="text-sm text-muted-foreground">Create and manage service territories by selecting states, counties, and zip codes</p>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col space-y-6">
          {/* State Selection */}
          <div className="space-y-2">
            <Label>Select State</Label>
            <Select value={selectedState} onValueChange={setSelectedState}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a state..." />
              </SelectTrigger>
              <SelectContent>
                {US_STATES.map(state => (
                  <SelectItem key={state.code} value={state.code}>
                    {state.name} ({state.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* County Selection */}
          {selectedState && (
            <div className="space-y-2">
              <Label>Select County (Single Selection)</Label>
              {loadingCounties ? (
                <div className="flex items-center justify-center p-4">
                  <div className="w-6 h-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  <span className="ml-2">Loading counties...</span>
                </div>
              ) : counties.length > 0 ? (
                <Select value={selectedCounty} onValueChange={setSelectedCounty}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a county..." />
                  </SelectTrigger>
                  <SelectContent>
                    {counties.map(county => (
                      <SelectItem key={county.fips} value={county.fips}>
                        {county.name} ({county.fips})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="text-center p-4 text-gray-500">
                  No counties found for {selectedState}
                </div>
              )}
            </div>
          )}

          {/* ZIP Code Input */}
          {selectedCounty && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Add ZIP Codes</Label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder="Enter ZIP codes (e.g., 12345 or 12345,67890,11111)"
                    value={zipCodeInput}
                    onChange={(e) => setZipCodeInput(e.target.value)}
                    onKeyPress={handleZipCodeInputKeyPress}
                  />
                  <Button onClick={addZipCode} type="button">
                    Add
                  </Button>
                </div>
              </div>

              {/* ZIP Code Chips */}
              {selectedZipCodes.length > 0 && (
                <div className="space-y-2">
                  <Label>Selected ZIP Codes ({selectedZipCodes.length})</Label>
                  <div className="flex flex-wrap gap-2 p-3 bg-gray-50 rounded-lg max-h-32 overflow-y-auto">
                    {selectedZipCodes.map(zipCode => (
                      <Badge
                        key={zipCode}
                        variant="secondary"
                        className="flex items-center gap-1 cursor-pointer hover:bg-red-100"
                        onClick={() => removeZipCode(zipCode)}
                      >
                        {zipCode}
                        <X className="w-3 h-3" />
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Territory Summary */}
          {selectedState && selectedCounty && selectedZipCodes.length > 0 && (
            <div className="space-y-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <Label className="text-blue-800">Territory Summary</Label>
              <div className="text-sm space-y-1">
                <div><strong>State:</strong> {US_STATES.find(s => s.code === selectedState)?.name}</div>
                <div><strong>County:</strong> {counties.find(c => c.fips === selectedCounty)?.name}</div>
                <div><strong>ZIP Codes:</strong> {selectedZipCodes.length} selected</div>
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="mt-auto">
            <Button 
              onClick={saveTerritory}
              disabled={!selectedState || !selectedCounty || selectedZipCodes.length === 0 || saving}
              className="w-full"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Save Territory
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Right Panel - Map */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Territory Map
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div 
            ref={mapRef} 
            className="w-full h-full min-h-[600px] rounded-b-lg"
            style={{ minHeight: '600px' }}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminTerritoryManager;