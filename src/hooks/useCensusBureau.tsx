import { useState, useCallback, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface CensusBureauGeoJSON {
  type: string;
  features: Array<{
    type: string;
    properties: {
      GEOID: string;
      NAME: string;
      STATE: string;
      COUNTY?: string;
      ZCTA5CE10?: string;
    };
    geometry: {
      type: string;
      coordinates: any;
    };
  }>;
}

interface CoverageArea {
  geoid: string;
  name: string;
  type: 'state' | 'county' | 'zipcode';
  geojson: any;
}

export const useCensusBureau = () => {
  const [loading, setLoading] = useState(false);
  const [coverageAreas, setCoverageAreas] = useState<CoverageArea[]>([]);
  const { toast } = useToast();
  const cacheRef = useRef<Map<string, CensusBureauGeoJSON>>(new Map());
  const debounceRef = useRef<NodeJS.Timeout>();

  // Sanitize and validate GeoJSON data
  const sanitizeGeoJSON = useCallback((data: any): CensusBureauGeoJSON | null => {
    try {
      if (!data || typeof data !== 'object') return null;
      if (data.type !== 'FeatureCollection') return null;
      if (!Array.isArray(data.features)) return null;

      // Validate each feature
      const validFeatures = data.features.filter((feature: any) => {
        return (
          feature &&
          feature.type === 'Feature' &&
          feature.geometry &&
          feature.properties &&
          typeof feature.properties === 'object'
        );
      });

      if (validFeatures.length === 0) return null;

      return {
        type: 'FeatureCollection',
        features: validFeatures
      };
    } catch (error) {
      console.error('Error sanitizing GeoJSON:', error);
      return null;
    }
  }, []);

  // Fetch boundaries via edge function
  const fetchBoundariesViaEdgeFunction = useCallback(async (stateCodes: string[], countyFips: string[], zipCodes: string[]): Promise<{ states: any[], counties: any[], zipCodes: any[] }> => {
    try {
      console.log('useCensusBureau: calling edge function with data:', { stateCodes, countyFips, zipCodes: zipCodes.length });
      
      const { data, error } = await supabase.functions.invoke('fetch-census-boundaries', {
        body: { 
          stateCodes, 
          countyFips, 
          zipCodes: zipCodes.slice(0, 100) // Limit to first 100 ZIP codes to avoid timeouts
        }
      });

      if (error) {
        console.error('useCensusBureau: edge function error:', error);
        throw error;
      }

      console.log('useCensusBureau: edge function response:', data);
      return data || { states: [], counties: [], zipCodes: [] };
    } catch (error) {
      console.error('Error calling census boundaries edge function:', error);
      return { states: [], counties: [], zipCodes: [] };
    }
  }, []);

  // Main function to load coverage areas with debouncing
  const loadCoverageAreas = useCallback(async (territories: any[], forceRefresh = false) => {
    console.log('useCensusBureau: loadCoverageAreas called with territories:', territories);
    
    // Clear existing debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Debounce the actual loading
    debounceRef.current = setTimeout(async () => {
      if (forceRefresh) {
        cacheRef.current.clear();
      }

      setLoading(true);
      const newCoverageAreas: CoverageArea[] = [];

      try {
        // Extract unique state codes, counties, and zip codes from territories
        const stateCodes = [...new Set(territories.map(t => t.state_code).filter(Boolean))];
        const countyFips = [...new Set(territories.map(t => t.county_fips).filter(Boolean))];
        const zipCodes = [...new Set(territories.flatMap(t => t.zip_codes || []).filter(Boolean))];

        console.log('useCensusBureau: extracted data:', { stateCodes, countyFips, zipCodes: zipCodes.length });

        // Handle missing state codes by extracting from county FIPS
        const extractedStateCodes = [...new Set([
          ...stateCodes,
          ...countyFips.map(fips => {
            if (fips.startsWith('FL')) return '12'; // Florida state code is 12
            return fips.substring(0, 2);
          }).filter(code => code.match(/^\d{2}$/))
        ])].filter(Boolean);

        console.log('useCensusBureau: final state codes to fetch:', extractedStateCodes);

        if (extractedStateCodes.length === 0 && countyFips.length === 0 && zipCodes.length === 0) {
          console.log('useCensusBureau: no valid data to fetch boundaries for');
          setCoverageAreas([]);
          setLoading(false);
          return;
        }

        // Use the edge function to fetch boundaries
        console.log('useCensusBureau: starting boundary fetch via edge function...');
        const boundaryData = await fetchBoundariesViaEdgeFunction(extractedStateCodes, countyFips, zipCodes);

        console.log('useCensusBureau: boundary data received:', {
          states: boundaryData.states?.length || 0,
          counties: boundaryData.counties?.length || 0,
          zipCodes: boundaryData.zipCodes?.length || 0
        });

        // Process state features
        if (boundaryData.states) {
          console.log('useCensusBureau: processing state boundaries:', boundaryData.states.length);
          boundaryData.states.forEach(feature => {
            if (feature.properties) {
              console.log('useCensusBureau: adding state:', feature.properties.NAME);
              newCoverageAreas.push({
                geoid: feature.properties.GEOID || feature.properties.STATE || '',
                name: feature.properties.NAME || feature.properties.STUSPS || '',
                type: 'state',
                geojson: feature
              });
            }
          });
        }

        // Process county features
        if (boundaryData.counties) {
          console.log('useCensusBureau: processing county boundaries:', boundaryData.counties.length);
          boundaryData.counties.forEach(feature => {
            if (feature.properties) {
              console.log('useCensusBureau: adding county:', feature.properties.NAME, 'GEOID:', feature.properties.GEOID);
              newCoverageAreas.push({
                geoid: feature.properties.GEOID || '',
                name: feature.properties.NAME || '',
                type: 'county',
                geojson: feature
              });
            }
          });
        }

        // Process ZIP code features
        if (boundaryData.zipCodes) {
          console.log('useCensusBureau: processing ZIP boundaries:', boundaryData.zipCodes.length);
          boundaryData.zipCodes.forEach(feature => {
            if (feature.properties) {
              const zipCode = feature.properties.ZCTA5CE20 || feature.properties.ZCTA5CE10 || '';
              console.log('useCensusBureau: adding ZIP:', zipCode);
              newCoverageAreas.push({
                geoid: zipCode,
                name: `ZIP ${zipCode}`,
                type: 'zipcode',
                geojson: feature
              });
            }
          });
        }

        console.log('useCensusBureau: final coverage areas:', newCoverageAreas.length);
        setCoverageAreas(newCoverageAreas);

        if (newCoverageAreas.length > 0) {
          toast({
            title: "Success",
            description: `Loaded ${newCoverageAreas.length} coverage areas`,
          });
        } else {
          toast({
            title: "No Data",
            description: "No coverage areas found for the specified territories",
            variant: "destructive"
          });
        }

      } catch (error) {
        console.error('Error loading coverage areas:', error);
        toast({
          title: "Error",
          description: "Failed to load coverage area boundaries",
          variant: "destructive"
        });
      } finally {
        setLoading(false);
      }
    }, 300); // 300ms debounce
  }, [fetchBoundariesViaEdgeFunction, toast]);

  return {
    loading,
    coverageAreas,
    loadCoverageAreas,
    clearCache: () => cacheRef.current.clear()
  };
};