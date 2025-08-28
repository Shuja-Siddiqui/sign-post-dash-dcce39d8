import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Filter, RefreshCw, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader } from "@googlemaps/js-api-loader";
import { useHybridCoverage } from "@/hooks/useHybridCoverage";

interface CoverageMapProps {
  isVisible?: boolean;
}

const CoverageMap = ({ isVisible = true }: CoverageMapProps) => {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [loading, setLoading] = useState(true);
  const [territories, setTerritories] = useState<any[]>([]);
  const [coverageOverlays, setCoverageOverlays] = useState<google.maps.Data[]>([]);
  const mapRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { loading: hybridLoading, coverageAreas, loadCoverageAreas } = useHybridCoverage();

  // Enhanced styling functions for different area types and installer tiers
  const getColorByType = (area: any): string => {
    if (area.type === 'zipcode') {
      // ZIP codes get installer-specific colors
      switch (area.installerTier) {
        case 'premium': return '#8b5cf6'; // Purple for premium installers
        case 'basic': return '#3b82f6'; // Blue for basic installers
        default: return '#6b7280'; // Gray for unassigned
      }
    } else if (area.type === 'county') {
      // Counties always get green color
      return '#22c55e'; // Green for counties
    } else {
      // Default fallback
      return '#22c55e';
    }
  };

  const getStrokeColorByType = (area: any): string => {
    if (area.type === 'zipcode') {
      // ZIP codes get stronger stroke colors
      switch (area.installerTier) {
        case 'premium': return '#7c3aed';
        case 'basic': return '#2563eb';
        default: return '#4b5563';
      }
    } else if (area.type === 'county') {
      // Counties get green stroke
      return '#16a34a'; // Green stroke for counties
    } else {
      // Default fallback
      return '#16a34a';
    }
  };

  const getOpacityByType = (area: any): number => {
    if (area.type === 'zipcode') {
      // ZIP codes are more opaque to show coverage clearly within counties
      return 0.8;
    } else if (area.type === 'county') {
      // Counties are less opaque but visible as background
      return 0.2;
    } else {
      return 0.3;
    }
  };

  const getStrokeWeightByType = (area: any): number => {
    if (area.type === 'zipcode') {
      return 1; // ZIP codes get thinner stroke
    } else if (area.type === 'county') {
      return 3; // Counties get thicker stroke to be more visible as boundaries
    } else {
      return 2;
    }
  };

  const showAreaInfo = (area: any, position: google.maps.LatLng, mapInstance: google.maps.Map) => {
    const infoWindow = new google.maps.InfoWindow({
      content: `
        <div style="padding: 12px; min-width: 250px;">
          <h3 style="margin: 0 0 8px 0; font-weight: bold; color: #1f2937;">${area.name}</h3>
          <p style="margin: 0; color: #666;">Type: <span style="font-weight: 500;">${area.type.toUpperCase()}</span></p>
          <p style="margin: 2px 0; color: #666;">ID: ${area.geoid}</p>
          <p style="margin: 2px 0; color: #666;">Source: ${area.source.replace('_', ' ')}</p>
          <p style="margin: 2px 0; color: #666;">Confidence: ${area.confidence}</p>
          ${area.installerName ? `
            <div style="margin-top: 8px; padding: 6px; background-color: #f3f4f6; border-radius: 4px;">
              <p style="margin: 0; font-weight: 600; color: #374151;">Installer</p>
              <p style="margin: 2px 0; color: #666;">${area.installerName}</p>
              <p style="margin: 0; color: #666;">Tier: <span style="font-weight: 500; color: ${area.installerTier === 'premium' ? '#8b5cf6' : '#3b82f6'};">${area.installerTier?.toUpperCase()}</span></p>
            </div>
          ` : ''}
          ${area.parentCounty ? `<p style="margin: 2px 0; color: #666;">County: ${area.parentCounty}</p>` : ''}
          <div style="margin-top: 8px;">
            <div style="display: inline-block; width: 12px; height: 12px; background-color: ${getColorByType(area)}; margin-right: 6px; border-radius: 2px;"></div>
            <span style="font-size: 12px; color: #888;">${area.type === 'zipcode' ? 'ZIP Coverage' : 'County Boundary'}</span>
          </div>
        </div>
      `,
      position: position
    });
    infoWindow.open(mapInstance);
  };

  // Fetch coverage areas from database tables (us_counties and zip_code_quadrants)
  const fetchCoverageData = async () => {
    console.log('CoverageMap: fetchCoverageData called');
    try {
      // Load coverage areas from database tables
      // The hook will fetch counties from us_counties and ZIP codes from zip_code_quadrants
      loadCoverageAreas([]);
    } catch (error) {
      console.error('CoverageMap: Error fetching coverage data:', error);
      toast({
        title: "Error",
        description: "Failed to load coverage data",
        variant: "destructive"
      });
    }
  };

  useEffect(() => {
    console.log('CoverageMap useEffect triggered, isVisible:', isVisible);
    
    // Only initialize map when it's visible
    if (!isVisible) {
      console.log('Map not visible, skipping initialization');
      return;
    }
    
    // Ensure DOM is ready and map container is available
    const checkAndInitialize = () => {
      console.log('Checking map container:', mapRef.current);
      console.log('Container dimensions:', mapRef.current?.offsetWidth, mapRef.current?.offsetHeight);
      
      if (mapRef.current && mapRef.current.offsetWidth > 0 && mapRef.current.offsetHeight > 0) {
        console.log('Container is ready, initializing map...');
        initializeMap();
      } else {
        console.log('Container not ready, retrying in 100ms...');
        // Retry after a short delay if container isn't ready
        setTimeout(checkAndInitialize, 100);
      }
    };

    // Wait for next tick to ensure component is mounted and tab is active
    const timer = setTimeout(checkAndInitialize, 100);
    
    return () => clearTimeout(timer);
  }, [isVisible]);

  // Load coverage data when component mounts
  useEffect(() => {
    if (isVisible) {
      fetchCoverageData();
    }
  }, [isVisible]);

  // Add coverage areas to map as green overlays
  const addCoverageOverlays = (mapInstance: google.maps.Map, areas: any[]) => {
    // Clear existing overlays
    coverageOverlays.forEach(overlay => {
      overlay.setMap(null);
    });
    setCoverageOverlays([]);

    const newOverlays: google.maps.Data[] = [];

    areas.forEach(area => {
      // Safety check for area and geometry
      if (!area || !area.geojson || !area.geojson.geometry || !area.type) {
        console.warn('Skipping invalid area:', area);
        return;
      }

      const dataLayer = new google.maps.Data();
      
      // Add the GeoJSON feature to the data layer
      if (area.geojson.geometry.type === 'Point') {
        // Handle point geometries (ZIP centroids) as circles
        const radius = area.type === 'zipcode' ? 2000 : 8000; // Appropriate radius for type
        const marker = new google.maps.Circle({
          center: {
            lat: area.geojson.geometry.coordinates[1],
            lng: area.geojson.geometry.coordinates[0]
          },
          radius: radius,
          fillColor: getColorByType(area),
          fillOpacity: getOpacityByType(area),
          strokeColor: getStrokeColorByType(area),
          strokeWeight: getStrokeWeightByType(area),
          strokeOpacity: 0.9,
          map: mapInstance,
          zIndex: area.type === 'county' ? 1 : 100 // Proper layering for circles too
        });
        
        // Add click listener for circles
        marker.addListener('click', (event: any) => {
          showAreaInfo(area, event.latLng, mapInstance);
        });
        
        return;
      }
      
      // Handle polygon geometries with enhanced styling
      dataLayer.addGeoJson({
        type: "FeatureCollection",
        features: [area.geojson]
      });

      // Enhanced styling for actual shapes with proper layering
      dataLayer.setStyle({
        fillColor: getColorByType(area),
        fillOpacity: getOpacityByType(area),
        strokeColor: getStrokeColorByType(area),
        strokeWeight: getStrokeWeightByType(area),
        strokeOpacity: 0.9,
        zIndex: area.type === 'county' ? 1 : 100 // Counties as background layer, ZIP codes on top
      });

      // Set the map
      dataLayer.setMap(mapInstance);
      newOverlays.push(dataLayer);

      // Add click listener for area info
      dataLayer.addListener('click', (event: any) => {
        showAreaInfo(area, event.latLng, mapInstance);
      });
    });

    setCoverageOverlays(newOverlays);
  };

  const initializeMap = async () => {
    console.log('initializeMap called - starting Google Maps initialization');
    try {
      console.log('Calling supabase edge function to get API key...');
      const { data, error } = await supabase.functions.invoke('get-google-maps-key');
      
      console.log('API key response:', { data, error });
      
      if (error || !data?.apiKey) {
        console.log('Failed to get API key:', error);
        toast({
          title: "Error",
          description: "Failed to load Google Maps",
          variant: "destructive"
        });
        return;
      }

      console.log('Got API key, creating loader...');
      const loader = new Loader({
        apiKey: data.apiKey,
        version: "weekly",
        libraries: ["places", "geometry"]
      });

      console.log('Loading Google Maps API...');
      const google = await loader.load();
      console.log('Google Maps API loaded successfully');
      
      if (mapRef.current) {
        const mapInstance = new google.maps.Map(mapRef.current, {
          center: { lat: 39.8283, lng: -98.5795 }, // Center of US
          zoom: 4,
          mapTypeId: google.maps.MapTypeId.ROADMAP,
          styles: [
            {
              featureType: "administrative",
              elementType: "geometry.stroke",
              stylers: [{ color: "#c0c0c0" }, { weight: 0.5 }]
            }
          ]
        });
        
        setMap(mapInstance);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error initializing map:', error);
      toast({
        title: "Error",
        description: "Failed to initialize Google Maps",
        variant: "destructive"
      });
      setLoading(false);
    }
  };

  // Update map when coverage areas change
  useEffect(() => {
    if (map && coverageAreas.length > 0) {
      addCoverageOverlays(map, coverageAreas);
    }
  }, [map, coverageAreas]);

  const handleRefresh = () => {
    fetchCoverageData();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Coverage Map
            {coverageAreas.length > 0 && (
              <span className="text-sm text-muted-foreground">
                ({coverageAreas.length} areas)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={loading || hybridLoading}
            >
              <RefreshCw className={`w-4 h-4 ${(loading || hybridLoading) ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0 relative">
        {(loading || hybridLoading) && (
          <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 z-10">
            <div className="text-center">
              <div className="w-8 h-8 animate-spin mx-auto mb-2 rounded-full border-2 border-primary border-t-transparent" />
              <p className="text-sm text-muted-foreground">
                {loading ? 'Loading map...' : 'Loading coverage areas...'}
              </p>
            </div>
          </div>
        )}
        <div 
          ref={mapRef} 
          className="w-full h-96 rounded-b-lg"
          style={{ minHeight: '400px' }}
        />
        {/* Enhanced Coverage Areas Summary */}
        {coverageAreas.length > 0 && (
          <div className="absolute bottom-4 left-4 bg-white bg-opacity-95 p-3 rounded-lg shadow-lg max-w-xs">
            <div className="text-sm font-medium text-gray-800 mb-2 flex items-center gap-2">
              <Layers className="w-4 h-4" />
              Coverage Areas: {coverageAreas.length}
            </div>
            <div className="text-xs space-y-2">
              {/* By Type */}
              <div>
                <div className="font-medium text-gray-700 mb-1">Coverage Areas:</div>
                {Object.entries(
                  coverageAreas.reduce((acc, area) => {
                    acc[area.type] = (acc[area.type] || 0) + 1;
                    return acc;
                  }, {} as Record<string, number>)
                ).map(([type, count]) => (
                  <div key={type} className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-sm" 
                      style={{ 
                        backgroundColor: type === 'zipcode' ? '#3b82f6' : '#22c55e',
                        opacity: 0.7 
                      }}
                    ></div>
                    <span className="capitalize">{type === 'zipcode' ? 'ZIP Codes' : 'Counties'}: {count}</span>
                  </div>
                ))}
              </div>
              
              {/* By Installer Coverage */}
              <div>
                <div className="font-medium text-gray-700 mb-1">Installer Coverage:</div>
                {Object.entries(
                  coverageAreas
                    .filter(area => area.type === 'zipcode')
                    .reduce((acc, area) => {
                      const key = area.installerName || 'Unassigned';
                      acc[key] = (acc[key] || 0) + 1;
                      return acc;
                    }, {} as Record<string, number>)
                ).slice(0, 3).map(([installer, count]) => (
                  <div key={installer} className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-sm" 
                      style={{ 
                        backgroundColor: installer === 'Unassigned' ? '#6b7280' : '#8b5cf6',
                        opacity: 0.7 
                      }}
                    ></div>
                    <span className="text-gray-600 text-xs">{installer}: {count} ZIPs</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CoverageMap;