import { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MapPin, Search, Navigation } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface LocationPickerProps {
  onLocationSelect: (location: {
    address: string;
    coordinates: { lat: number; lng: number };
  }) => void;
  initialAddress?: string;
  initialCoordinates?: { lat: number; lng: number };
}

const LocationPicker = ({
  onLocationSelect,
  initialAddress = "",
  initialCoordinates
}: LocationPickerProps) => {
  // State management
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [marker, setMarker] = useState<google.maps.Marker | null>(null);
  const [searchInput, setSearchInput] = useState(initialAddress);
  const [autocomplete, setAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<{
    address: string;
    coordinates: { lat: number; lng: number };
  } | null>(null);
  
  // Separate loading states for better UX
  const [isLoadingApiKey, setIsLoadingApiKey] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Step 1: Fetch Google Maps API key
  useEffect(() => {
    const fetchApiKey = async () => {
      if (apiKey) return; // Already have API key
      
      setIsLoadingApiKey(true);
      setError(null);
      
      try {
        console.log('🔑 Fetching Google Maps API key from edge function...');
        
        const { data, error } = await supabase.functions.invoke('get-google-maps-key');
        
        if (error) {
          console.error('❌ Edge function error:', error);
          throw new Error('Failed to load Google Maps API key. Please check your internet connection.');
        }

        if (!data?.apiKey) {
          console.error('❌ No API key returned from edge function');
          throw new Error('Google Maps API key not configured. Please contact support.');
        }

        console.log('✅ API key retrieved successfully');
        setApiKey(data.apiKey);
        
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to initialize map';
        console.error('❌ Error fetching API key:', errorMessage);
        setError(errorMessage);
        toast.error(errorMessage);
      } finally {
        setIsLoadingApiKey(false);
      }
    };

    fetchApiKey();
  }, []); // Only run once on mount

  // Step 2: Load Google Maps JavaScript API
  useEffect(() => {
    if (!apiKey || !mapRef.current) return;
    
    const loadGoogleMapsAPI = () => {
      // Check if Google Maps is already loaded
      if (window.google?.maps) {
        console.log('✅ Google Maps API already available');
        createMap();
        return;
      }

      console.log('📦 Loading Google Maps JavaScript API...');
      
      // Remove any existing script tags to prevent conflicts
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
      if (existingScript) {
        existingScript.remove();
      }
      
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=initGoogleMap`;
      script.async = true;
      script.defer = true;
      
      // Create global callback function
      (window as any).initGoogleMap = () => {
        console.log('✅ Google Maps API loaded successfully');
        createMap();
        // Clean up the global callback
        delete (window as any).initGoogleMap;
      };
      
      script.onerror = () => {
        const errorMsg = 'Failed to load Google Maps API. Please check your internet connection and try again.';
        console.error('❌', errorMsg);
        setError(errorMsg);
        toast.error(errorMsg);
      };
      
      document.head.appendChild(script);
    };

    const createMap = () => {
      if (!mapRef.current || !window.google?.maps) {
        console.error('❌ Map container or Google Maps API not available');
        return;
      }
      
      console.log('🗺️ Creating map instance...');
      
      // Default to center of US if no initial coordinates
      const defaultCenter = initialCoordinates || { lat: 39.8283, lng: -98.5795 };
      
      const mapInstance = new google.maps.Map(mapRef.current, {
        center: defaultCenter,
        zoom: initialCoordinates ? 15 : 4,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        styles: [
          {
            featureType: "poi",
            elementType: "labels",
            stylers: [{ visibility: "off" }]
          }
        ]
      });

      setMap(mapInstance);
      setIsMapReady(true);

      // Add click listener to map
      mapInstance.addListener("click", (event: google.maps.MapMouseEvent) => {
        if (event.latLng) {
          const lat = event.latLng.lat();
          const lng = event.latLng.lng();
          handleLocationSelect({ lat, lng });
        }
      });

      // If we have initial coordinates, place a marker
      if (initialCoordinates) {
        handleLocationSelect(initialCoordinates, initialAddress);
      }
      
      console.log('✅ Map created successfully');
    };

    loadGoogleMapsAPI();
  }, [apiKey, initialCoordinates, initialAddress]); // Run when API key is available

  // Step 3: Initialize autocomplete when map is ready
  useEffect(() => {
    if (!searchInputRef.current || !window.google?.maps?.places || !map || !isMapReady) return;

    console.log('🔍 Initializing address autocomplete...');
    
    const autocompleteInstance = new google.maps.places.Autocomplete(
      searchInputRef.current,
      {
        types: ["address"],
        componentRestrictions: { country: "us" },
      }
    );

    autocompleteInstance.addListener("place_changed", () => {
      const place = autocompleteInstance.getPlace();
      if (place.geometry?.location) {
        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        const address = place.formatted_address || "";
        
        setSearchInput(address);
        handleLocationSelect({ lat, lng }, address);
        
        // Center map on selected place
        if (map) {
          map.setCenter({ lat, lng });
          map.setZoom(15);
        }
      }
    });

    setAutocomplete(autocompleteInstance);
    console.log('✅ Autocomplete initialized');
    
    // Cleanup function
    return () => {
      if (autocompleteInstance) {
        google.maps.event.clearInstanceListeners(autocompleteInstance);
      }
    };
  }, [map, isMapReady]);

  const handleLocationSelect = useCallback(
    async (coordinates: { lat: number; lng: number }, address?: string) => {
      if (!map) return;

      console.log('Location selected:', coordinates);

      // Remove existing marker
      if (marker) {
        marker.setMap(null);
      }

      // Create new marker with custom styling
      const newMarker = new google.maps.Marker({
        position: coordinates,
        map: map,
        draggable: true,
        title: "Selected Location - Drag to adjust position",
        animation: google.maps.Animation.DROP,
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
            <svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
              <circle cx="16" cy="16" r="8" fill="#ef4444" stroke="#ffffff" stroke-width="2"/>
              <circle cx="16" cy="16" r="4" fill="#ffffff"/>
            </svg>
          `),
          scaledSize: new google.maps.Size(32, 32),
          anchor: new google.maps.Point(16, 16)
        }
      });

      // Add drag listener to marker
      newMarker.addListener("dragend", (event: google.maps.MapMouseEvent) => {
        if (event.latLng) {
          const lat = event.latLng.lat();
          const lng = event.latLng.lng();
          handleLocationSelect({ lat, lng });
        }
      });

      setMarker(newMarker);

      // If no address provided, reverse geocode the coordinates
      let locationAddress = address;
      if (!locationAddress && window.google?.maps) {
        try {
          const geocoder = new google.maps.Geocoder();
          const response = await geocoder.geocode({ location: coordinates });
          
          if (response.results && response.results.length > 0) {
            locationAddress = response.results[0].formatted_address;
            setSearchInput(locationAddress);
          }
        } catch (error) {
          console.error("Reverse geocoding failed:", error);
          locationAddress = `${coordinates.lat.toFixed(6)}, ${coordinates.lng.toFixed(6)}`;
        }
      }

      const location = {
        address: locationAddress || `${coordinates.lat.toFixed(6)}, ${coordinates.lng.toFixed(6)}`,
        coordinates,
      };

      setSelectedLocation(location);
      onLocationSelect(location);
      console.log('Location selection complete:', location);
    },
    [map, marker, onLocationSelect]
  );

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coordinates = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          
          handleLocationSelect(coordinates);
          
          if (map) {
            map.setCenter(coordinates);
            map.setZoom(15);
          }
        },
        (error) => {
          console.error("Error getting current location:", error);
          toast.error("Unable to get your current location");
        }
      );
    } else {
      toast.error("Geolocation is not supported by this browser");
    }
  };

  return (
    <div className="space-y-4">
      <Label className="text-base font-medium flex items-center">
        <MapPin className="w-4 h-4 mr-2" />
        Property Location
      </Label>
      
      {/* Search Input */}
      <div className="flex space-x-2">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            ref={searchInputRef}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              // Prevent form submission when pressing Enter in search
              if (e.key === 'Enter') {
                e.preventDefault();
              }
            }}
            placeholder="Search for an address..."
            className="pl-10"
            disabled={isLoadingApiKey || !isMapReady}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={getCurrentLocation}
          title="Use current location"
          disabled={isLoadingApiKey || !isMapReady}
        >
          <Navigation className="w-4 h-4" />
        </Button>
      </div>

      {/* Map Container */}
      <Card className="p-4">
        <div className="space-y-2">
          <p className="text-sm text-gray-600">
            Search for an address above, click on the map, or drag the marker to select the exact location.
          </p>
          
          <div className="relative">
            {/* Always render map container */}
            <div
              ref={mapRef}
              className="w-full h-64 rounded-lg border-2 border-gray-200"
            />
            
            {/* Loading overlay */}
            {(isLoadingApiKey || !isMapReady) && (
              <div className="absolute inset-0 rounded-lg bg-gray-50 bg-opacity-95 flex items-center justify-center">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                  <p className="text-sm text-gray-500">
                    {isLoadingApiKey ? 'Loading API key...' : 'Loading Google Maps...'}
                  </p>
                </div>
              </div>
            )}
            
            {/* Error overlay */}
            {error && (
              <div className="absolute inset-0 rounded-lg bg-red-50 bg-opacity-95 flex items-center justify-center">
                <div className="text-center p-4">
                  <p className="text-sm text-red-600 mb-2">{error}</p>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      setError(null);
                      setApiKey(null);
                      setIsMapReady(false);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              </div>
            )}
          </div>
          
          {selectedLocation && (
            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <MapPin className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-800">Selected Location:</p>
                  <p className="text-sm text-green-700">{selectedLocation.address}</p>
                  <p className="text-xs text-green-600 mt-1">
                    Lat: {selectedLocation.coordinates.lat.toFixed(6)}, 
                    Lng: {selectedLocation.coordinates.lng.toFixed(6)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default LocationPicker;