import { useState, useCallback, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface CoverageArea {
  geoid: string;
  name: string;
  type: 'state' | 'county' | 'zipcode';
  geojson: any;
  source: 'google_maps' | 'geojson_file' | 'zip_centroid' | 'manual' | 'census_bureau' | 'default_coords';
  confidence: 'high' | 'medium' | 'low';
  installerName?: string;
  installerId?: string;
  installerTier?: string;
  parentCounty?: string;
}

interface BoundaryCache {
  [key: string]: {
    data: CoverageArea;
    fetchDate: Date;
    expiresAt: Date;
  };
}

export const useHybridCoverage = () => {
  const [loading, setLoading] = useState(false);
  const [coverageAreas, setCoverageAreas] = useState<CoverageArea[]>([]);
  const { toast } = useToast();
  const cacheRef = useRef<BoundaryCache>({});
  const debounceRef = useRef<NodeJS.Timeout>();

  // Clear expired cache entries
  const cleanCache = useCallback(() => {
    const now = new Date();
    Object.keys(cacheRef.current).forEach(key => {
      if (cacheRef.current[key].expiresAt < now) {
        delete cacheRef.current[key];
      }
    });
  }, []);

  // Fetch installer assignments for territories
  const fetchInstallerAssignments = useCallback(async (): Promise<Record<string, { name: string; tier: string; id: string }>> => {
    try {
      // First get installer territories with territory info
      const { data: installerTerritories, error: territoriesError } = await supabase
        .from('installer_territories')
        .select(`
          installer_id,
          territory_id,
          territories!inner(county_name, state_code, territory_type, county_fips)
        `);

      if (territoriesError) throw territoriesError;

      // Then get installer profiles
      const installerIds = installerTerritories?.map(it => it.installer_id) || [];
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, name, tier')
        .in('user_id', installerIds);

      if (profilesError) throw profilesError;

      // Combine the data
      const assignments: Record<string, { name: string; tier: string; id: string }> = {};
      installerTerritories?.forEach(item => {
        const profile = profiles?.find(p => p.user_id === item.installer_id);
        if (profile) {
          const territoryKey = item.territories.county_fips || item.territory_id;
          assignments[territoryKey] = {
            name: profile.name,
            tier: profile.tier || 'basic',
            id: item.installer_id
          };
        }
      });

      return assignments;
    } catch (error) {
      console.warn('Failed to fetch installer assignments:', error);
      return {};
    }
  }, []);

  // Main function to load coverage areas using real Census Bureau boundaries
  const loadCoverageAreas = useCallback(async (territories: any[], forceRefresh = false) => {
    console.log('useHybridCoverage: loadCoverageAreas called');
    
    // Clear existing debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Debounce the actual loading
    debounceRef.current = setTimeout(async () => {
      if (forceRefresh) {
        cacheRef.current = {};
      }

      cleanCache();
      setLoading(true);
      const allBoundaries: CoverageArea[] = [];

      try {
        // Get installer assignments first to know which territories to show
        const installerAssignments = await fetchInstallerAssignments();
        console.log('useHybridCoverage: loaded installer assignments:', Object.keys(installerAssignments).length);

        // Get only the county FIPS codes that have assigned installers
        const assignedCountyFips = Object.keys(installerAssignments);
        
        if (assignedCountyFips.length === 0) {
          console.log('No installer assignments found, showing empty coverage');
          setCoverageAreas([]);
          toast({
            title: "No Coverage",
            description: "No territories are assigned to installers",
            variant: "destructive"
          });
          return;
        }

        // Fetch only counties that have assigned installers from us_counties
        const { data: dbCounties, error: countiesError } = await supabase
          .from('us_counties')
          .select('*')
          .in('fips_code', assignedCountyFips);

        if (countiesError) {
          console.error('Failed to fetch counties:', countiesError);
          throw countiesError;
        }

        console.log('useHybridCoverage: loaded', dbCounties?.length || 0, 'assigned counties from us_counties table');

        if (!dbCounties || dbCounties.length === 0) {
          console.log('No counties found for assigned FIPS codes');
          setCoverageAreas([]);
          toast({
            title: "No County Data",
            description: "No county data found for assigned territories",
            variant: "destructive"
          });
          return;
        }

        // Get real boundaries from Census Bureau
        console.log('Fetching real boundaries from Census Bureau...');
        const { data: boundaryData, error: boundaryError } = await supabase.functions.invoke('fetch-census-boundaries', {
          body: {
            stateCodes: [], // We'll get boundaries by FIPS instead
            countyFips: assignedCountyFips,
            zipCodes: []
          }
        });

        if (boundaryError) {
          console.error('Failed to fetch boundaries from Census Bureau:', boundaryError);
          throw boundaryError;
        }

        console.log('Census Bureau response:', {
          counties: boundaryData?.counties?.length || 0,
          zipCodes: boundaryData?.zipCodes?.length || 0
        });

        // Process counties with real boundaries or fallback to default coordinates
        let countyBoundaries: CoverageArea[] = [];
        if (dbCounties && dbCounties.length > 0) {
          dbCounties.forEach((county) => {
            const installerInfo = installerAssignments[county.fips_code];
            
            // Skip counties without installer assignments
            if (!installerInfo) return;
            
            // Find real boundary data from Census Bureau
            const realBoundary = boundaryData?.counties?.find((boundary: any) => 
              boundary.properties?.GEOID === county.fips_code ||
              boundary.properties?.COUNTYFP === county.fips_code.slice(-3) ||
              boundary.properties?.NAME?.toLowerCase().includes(county.county_name.toLowerCase())
            );
            
            let geometry;
            let defaultCoordinates;
            
            // Default coordinates for common counties
            const defaultCountyCoords: Record<string, { lat: number; lng: number }> = {
              '12086': { lat: 25.7617, lng: -80.1918 }, // Miami-Dade County, FL
              '04015': { lat: 35.3659, lng: -114.5957 }, // Mohave County, AZ
              // Add more default coordinates as needed
            };
            
            if (realBoundary && realBoundary.geometry) {
              // Use real Census Bureau boundary
              geometry = realBoundary.geometry;
              console.log(`Using real boundary for ${county.county_name}`);
            } else {
              // Use county coordinates or fallback to default
              let coords;
              if (county.coordinates) {
                coords = typeof county.coordinates === 'string' 
                  ? JSON.parse(county.coordinates) 
                  : county.coordinates;
              } else {
                coords = defaultCountyCoords[county.fips_code];
                console.log(`Using default coordinates for ${county.county_name}: ${coords?.lat}, ${coords?.lng}`);
              }
              
              if (coords && coords.lat && coords.lng) {
                // Create a larger boundary for the county
                const latSpan = 0.5; // Larger span for counties
                const lngSpan = 0.7;
                geometry = {
                  type: 'Polygon',
                  coordinates: [[
                    [coords.lng - lngSpan, coords.lat - latSpan],
                    [coords.lng + lngSpan, coords.lat - latSpan],
                    [coords.lng + lngSpan, coords.lat + latSpan],
                    [coords.lng - lngSpan, coords.lat + latSpan],
                    [coords.lng - lngSpan, coords.lat - latSpan]
                  ]]
                };
                console.log(`Created boundary for ${county.county_name} at ${coords.lat}, ${coords.lng}`);
              }
            }

            if (geometry) {
              countyBoundaries.push({
                geoid: county.fips_code,
                name: `${county.county_name}, ${county.state_code}`,
                type: 'county',
                source: realBoundary ? 'census_bureau' : 'default_coords',
                confidence: realBoundary ? 'high' : 'medium',
                installerName: installerInfo?.name,
                installerId: installerInfo?.id,
                installerTier: installerInfo?.tier,
                geojson: {
                  type: 'Feature',
                  properties: {
                    GEOID: county.fips_code,
                    NAME: county.county_name,
                    STATE: county.state_code,
                    INSTALLER: installerInfo?.name,
                    INSTALLER_TIER: installerInfo?.tier
                  },
                  geometry: geometry
                }
              });
            }
          });
        }

        // Now fetch ZIP codes for the assigned counties
        const { data: dbZipCodes, error: zipCodesError } = await supabase
          .from('zip_code_quadrants')
          .select('*')
          .in('county_fips', assignedCountyFips);

        if (zipCodesError) {
          console.error('Failed to fetch ZIP codes:', zipCodesError);
          throw zipCodesError;
        }

        console.log('useHybridCoverage: loaded', dbZipCodes?.length || 0, 'ZIP codes from assigned counties');

        // Process ZIP codes with better coordinate generation
        let zipCodeBoundaries: CoverageArea[] = [];
        if (dbZipCodes && dbZipCodes.length > 0) {
          // Group ZIP codes by county for better geographic distribution
          const zipsByCounty: Record<string, any[]> = {};
          dbZipCodes.forEach(zip => {
            if (!zipsByCounty[zip.county_fips]) {
              zipsByCounty[zip.county_fips] = [];
            }
            zipsByCounty[zip.county_fips].push(zip);
          });

          // Process each county's ZIP codes
          Object.entries(zipsByCounty).forEach(([countyFips, zips]) => {
            const parentCounty = dbCounties?.find(county => county.fips_code === countyFips);
            const installerInfo = installerAssignments[countyFips];
            
            if (!installerInfo || !parentCounty) {
              console.log(`Skipping ZIP codes for county ${countyFips} - no installer or county data`);
              return;
            }

            // Get county center coordinates with defaults
            const defaultCountyCoords: Record<string, { lat: number; lng: number }> = {
              '12086': { lat: 25.7617, lng: -80.1918 }, // Miami-Dade County, FL
              '04015': { lat: 35.3659, lng: -114.5957 }, // Mohave County, AZ
            };
            
            let countyCenter;
            if (parentCounty.coordinates) {
              const coords = typeof parentCounty.coordinates === 'string' 
                ? JSON.parse(parentCounty.coordinates) 
                : parentCounty.coordinates;
              if (coords.lat && coords.lng) {
                countyCenter = { lat: coords.lat, lng: coords.lng };
              }
            }
            
            // Use default coordinates if no coordinates in database
            if (!countyCenter) {
              countyCenter = defaultCountyCoords[countyFips] || { lat: 39.8283, lng: -98.5795 }; // US center fallback
              console.log(`Using default center for ${parentCounty.county_name}: ${countyCenter.lat}, ${countyCenter.lng}`);
            }

            // Define ZIP code distribution area around county center
            const zipDistributionArea = {
              minLat: countyCenter.lat - 0.2,
              maxLat: countyCenter.lat + 0.2,
              minLng: countyCenter.lng - 0.3,
              maxLng: countyCenter.lng + 0.3
            };
            
            console.log(`Processing ${zips.length} ZIP codes for ${parentCounty.county_name} County`);
            
            // Calculate grid for ZIP code distribution within this county
            const zipCount = zips.length;
            const gridCols = Math.ceil(Math.sqrt(zipCount));
            const gridRows = Math.ceil(zipCount / gridCols);
            
            const latStep = (zipDistributionArea.maxLat - zipDistributionArea.minLat) / gridRows;
            const lngStep = (zipDistributionArea.maxLng - zipDistributionArea.minLng) / gridCols;

            zips.forEach((zipCode, index) => {
              // Calculate grid position for this ZIP code
              const row = Math.floor(index / gridCols);
              const col = index % gridCols;
              
              // Add some randomization for natural distribution
              const randomOffsetLat = (Math.random() - 0.5) * latStep * 0.5;
              const randomOffsetLng = (Math.random() - 0.5) * lngStep * 0.5;
              
              let centerLat, centerLng;
              
              // Use actual ZIP code coordinates if available
              if (zipCode.coordinates) {
                const coords = typeof zipCode.coordinates === 'string' 
                  ? JSON.parse(zipCode.coordinates) 
                  : zipCode.coordinates;
                if (coords.lat && coords.lng) {
                  centerLat = coords.lat;
                  centerLng = coords.lng;
                  console.log(`Using actual coordinates for ZIP ${zipCode.zip_code}: ${centerLat}, ${centerLng}`);
                } else {
                  // Grid-based positioning
                  centerLat = zipDistributionArea.minLat + (row + 0.5) * latStep + randomOffsetLat;
                  centerLng = zipDistributionArea.minLng + (col + 0.5) * lngStep + randomOffsetLng;
                  console.log(`Using grid position for ZIP ${zipCode.zip_code}: ${centerLat}, ${centerLng}`);
                }
              } else {
                // Grid-based positioning
                centerLat = zipDistributionArea.minLat + (row + 0.5) * latStep + randomOffsetLat;
                centerLng = zipDistributionArea.minLng + (col + 0.5) * lngStep + randomOffsetLng;
                console.log(`Using grid position for ZIP ${zipCode.zip_code}: ${centerLat}, ${centerLng}`);
              }
              
              // Create polygon boundary for ZIP code area
              const zipLatSpan = latStep * 0.4;
              const zipLngSpan = lngStep * 0.4;
              
              const geometry = {
                type: 'Polygon',
                coordinates: [[
                  [centerLng - zipLngSpan, centerLat - zipLatSpan],
                  [centerLng + zipLngSpan, centerLat - zipLatSpan],
                  [centerLng + zipLngSpan, centerLat + zipLatSpan],
                  [centerLng - zipLngSpan, centerLat + zipLatSpan],
                  [centerLng - zipLngSpan, centerLat - zipLatSpan]
                ]]
              };

              zipCodeBoundaries.push({
                geoid: zipCode.zip_code,
                name: `ZIP ${zipCode.zip_code}`,
                type: 'zipcode',
                source: zipCode.coordinates ? 'geojson_file' : 'zip_centroid',
                confidence: zipCode.coordinates ? 'high' : 'medium',
                installerName: installerInfo?.name,
                installerId: installerInfo?.id,
                installerTier: installerInfo?.tier,
                parentCounty: parentCounty?.county_name,
                geojson: {
                  type: 'Feature',
                  properties: {
                    GEOID: zipCode.zip_code,
                    NAME: `ZIP ${zipCode.zip_code}`,
                    INSTALLER: installerInfo?.name,
                    INSTALLER_TIER: installerInfo?.tier,
                    QUADRANT: zipCode.quadrant,
                    COUNTY: parentCounty?.county_name
                  },
                  geometry: geometry
                }
              });
            });
          });
        }

        console.log('useHybridCoverage: processed', countyBoundaries.length, 'counties and', zipCodeBoundaries.length, 'ZIP codes');

        // Combine all boundaries
        const allNewBoundaries = [...countyBoundaries, ...zipCodeBoundaries];

        // Cache the new boundaries
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

        allNewBoundaries.forEach(boundary => {
          const cacheKey = `${boundary.geoid}_${now.toISOString()}`;
          cacheRef.current[cacheKey] = {
            data: boundary,
            fetchDate: now,
            expiresAt
          };
        });

        console.log('useHybridCoverage: final coverage areas:', allNewBoundaries.length);
        setCoverageAreas(allNewBoundaries);

        if (allNewBoundaries.length > 0) {
          const sourceCounts = allNewBoundaries.reduce((acc, area) => {
            acc[area.type] = (acc[area.type] || 0) + 1;
            return acc;
          }, {} as Record<string, number>);

          toast({
            title: "Coverage Loaded",
            description: `Loaded ${allNewBoundaries.length} areas from database: ${Object.entries(sourceCounts).map(([type, count]) => `${count} ${type === 'zipcode' ? 'ZIP codes' : 'counties'}`).join(', ')}`,
          });
        } else {
          toast({
            title: "No Coverage Data",
            description: "No territories found in database",
            variant: "destructive"
          });
        }

      } catch (error) {
        console.error('Error loading coverage areas:', error);
        toast({
          title: "Coverage Error",
          description: "Failed to load coverage areas from database",
          variant: "destructive"
        });
      } finally {
        setLoading(false);
      }
    }, 300); // 300ms debounce
  }, [fetchInstallerAssignments, cleanCache, toast]);

  // Clear cache function
  const clearCache = useCallback(() => {
    cacheRef.current = {};
  }, []);

  return {
    loading,
    coverageAreas,
    loadCoverageAreas,
    clearCache
  };
};