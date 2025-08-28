import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, Route, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { calculateDistance, isValidCoordinates, parseCoordinates, getCenterPoint, getOptimalZoom, type Coordinates } from "@/utils/coordinateUtils";

interface Job {
  id: string;
  property_address: string;
  estimated_time: number;
  priority: string;
  coordinates: Coordinates | null;
  scheduled_date: string | null;
}

interface OptimizedRoute {
  jobs: Job[];
  totalTime: number;
  totalDistance: number;
  efficiency: number;
}

interface DayView {
  date: Date;
  label: string;
  isToday: boolean;
}

export const RouteOptimization = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [optimizedRoutes, setOptimizedRoutes] = useState<OptimizedRoute[]>([]);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<google.maps.Map | null>(null);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Generate 5 days: today + next 4 days
  const dayViews: DayView[] = Array.from({ length: 5 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() + index);
    return {
      date,
      label: index === 0 ? 'Today' : 
             index === 1 ? 'Tomorrow' : 
             date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      isToday: index === 0
    };
  });

  const selectedDay = dayViews[selectedDayIndex];

  const fetchGoogleMapsApiKey = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-google-maps-key');
      if (error) throw error;
      setGoogleMapsApiKey(data.apiKey);
    } catch (error) {
      console.error('Error fetching Google Maps API key:', error);
      toast({
        title: "Maps API Error",
        description: "Could not load Google Maps API key",
        variant: "destructive"
      });
    }
  };

  useEffect(() => {
    fetchJobsForDate();
  }, [selectedDayIndex]);

  useEffect(() => {
    fetchGoogleMapsApiKey();
  }, []);

  useEffect(() => {
    if (googleMapsApiKey) {
      initializeMap();
    }
  }, [googleMapsApiKey]);

  useEffect(() => {
    if (optimizedRoutes.length > 0 && googleMapRef.current) {
      displayRouteOnMap();
    }
  }, [optimizedRoutes]);

  const fetchJobsForDate = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const startDate = new Date(selectedDay.date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(selectedDay.date);
      endDate.setHours(23, 59, 59, 999);

      const { data, error } = await supabase
        .from('accepted_jobs')
        .select('*')
        .eq('assigned_installer', userData.user.id)
        .in('status', ['scheduled', 'pending'])
        .gte('scheduled_date', startDate.toISOString())
        .lte('scheduled_date', endDate.toISOString());

      if (error) throw error;
      
      // Parse and validate coordinates from database
      const jobsWithValidCoordinates = (data || []).map(job => ({
        ...job,
        coordinates: parseCoordinates(job.coordinates)
      }));
      
      console.log('Jobs fetched for route optimization:', jobsWithValidCoordinates.length);
      console.log('Jobs with valid coordinates:', jobsWithValidCoordinates.filter(j => j.coordinates).length);
      
      setJobs(jobsWithValidCoordinates);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    }
  };

  // Remove duplicate distance calculation - now using centralized utility

  const initializeMap = async () => {
    if (!mapRef.current || !googleMapsApiKey) return;

    try {
      // Initialize Google Maps
      const google = (window as any).google;
      if (!google) {
        // Load Google Maps if not already loaded
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=geometry`;
        script.async = true;
        document.head.appendChild(script);
        script.onload = () => initializeMap();
        return;
      }

      // Set initial center based on jobs if available, otherwise use default
      let initialCenter = { lat: 39.8283, lng: -98.5795 }; // Center of US
      let initialZoom = 12;
      
      if (jobs.length > 0) {
        const jobsWithCoords = jobs.filter(job => isValidCoordinates(job.coordinates));
        if (jobsWithCoords.length > 0) {
          const coordinates = jobsWithCoords.map(job => job.coordinates!);
          initialCenter = getCenterPoint(coordinates);
          initialZoom = getOptimalZoom(coordinates);
        }
      }

      googleMapRef.current = new google.maps.Map(mapRef.current, {
        zoom: initialZoom,
        center: initialCenter,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      });
    } catch (error) {
      console.error('Error initializing map:', error);
      toast({
        title: "Map Error",
        description: "Could not initialize Google Maps",
        variant: "destructive"
      });
    }
  };

  const displayRouteOnMap = async () => {
    if (!googleMapRef.current || optimizedRoutes.length === 0) return;

    const google = (window as any).google;
    const map = googleMapRef.current;
    const route = optimizedRoutes[0];

    // Clear existing markers and directions
    const directionsService = new google.maps.DirectionsService();
    const directionsRenderer = new google.maps.DirectionsRenderer({
      suppressMarkers: false,
      polylineOptions: {
        strokeColor: '#3b82f6',
        strokeWeight: 4,
      },
    });
    directionsRenderer.setMap(map);

    if (route.jobs.length < 2) return;

    const waypoints = route.jobs.slice(1, -1).map(job => ({
      location: new google.maps.LatLng(job.coordinates!.lat, job.coordinates!.lng),
      stopover: true,
    }));

    const request = {
      origin: new google.maps.LatLng(route.jobs[0].coordinates!.lat, route.jobs[0].coordinates!.lng),
      destination: new google.maps.LatLng(route.jobs[route.jobs.length - 1].coordinates!.lat, route.jobs[route.jobs.length - 1].coordinates!.lng),
      waypoints,
      travelMode: google.maps.TravelMode.DRIVING,
      optimizeWaypoints: false,
    };

    directionsService.route(request, (result: any, status: any) => {
      if (status === 'OK') {
        directionsRenderer.setDirections(result);
      }
    });
  };

  const optimizeRoute = async () => {
    setIsOptimizing(true);
    try {
      // Filter jobs with valid coordinates using the centralized utility
      const jobsWithCoords = jobs.filter(job => isValidCoordinates(job.coordinates));
      
      console.log('Route optimization - Total jobs:', jobs.length);
      console.log('Route optimization - Jobs with valid coordinates:', jobsWithCoords.length);
      
      if (jobsWithCoords.length === 0) {
        toast({
          title: "No jobs to optimize",
          description: "No jobs with valid coordinates found for this day"
        });
        return;
      }

      if (jobsWithCoords.length === 1) {
        // Single job, no optimization needed
        setOptimizedRoutes([{
          jobs: jobsWithCoords,
          totalTime: jobsWithCoords[0].estimated_time,
          totalDistance: 0,
          efficiency: 100
        }]);
        return;
      }

      // Simple nearest neighbor algorithm for route optimization
      const unvisited = [...jobsWithCoords];
      const route: Job[] = [];
      let currentJob = unvisited.shift()!;
      route.push(currentJob);

      while (unvisited.length > 0) {
        let nearestJob = unvisited[0];
        let minDistance = calculateDistance(currentJob.coordinates!, nearestJob.coordinates!);

        unvisited.forEach(job => {
          const distance = calculateDistance(currentJob.coordinates!, job.coordinates!);
          if (distance < minDistance) {
            minDistance = distance;
            nearestJob = job;
          }
        });

        route.push(nearestJob);
        currentJob = nearestJob;
        unvisited.splice(unvisited.indexOf(nearestJob), 1);
      }

      // Calculate total metrics
      let totalDistance = 0;
      let totalTime = 0;
      
      for (let i = 0; i < route.length - 1; i++) {
        totalDistance += calculateDistance(route[i].coordinates!, route[i + 1].coordinates!);
      }
      
      totalTime = route.reduce((sum, job) => sum + job.estimated_time, 0);
      const efficiency = Math.round((jobsWithCoords.length / (totalTime + (totalDistance * 2))) * 100); // Factor in drive time

      setOptimizedRoutes([{
        jobs: route,
        totalTime,
        totalDistance: Math.round(totalDistance * 100) / 100,
        efficiency
      }]);

      toast({
        title: "Route optimized",
        description: `Generated optimized route for ${route.length} jobs`
      });

    } catch (error) {
      console.error('Error optimizing route:', error);
      toast({
        title: "Optimization failed",
        description: "Could not optimize route. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsOptimizing(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-destructive';
      case 'high': return 'bg-orange-500';
      case 'normal': return 'bg-primary';
      default: return 'bg-muted';
    }
  };

  return (
    <div className="space-y-4">
      {/* Day Selector */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Route className="h-5 w-5" />
            Route Optimization
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedDayIndex(Math.max(0, selectedDayIndex - 1))}
              disabled={selectedDayIndex === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <div className={isMobile ? "flex gap-1 overflow-x-auto" : "flex gap-2"}>
              {dayViews.map((day, index) => (
                <Button
                  key={index}
                  variant={index === selectedDayIndex ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedDayIndex(index)}
                  className={`${isMobile ? 'min-w-[70px] text-xs' : 'min-w-[80px]'} ${day.isToday ? 'ring-2 ring-primary/20' : ''}`}
                >
                  <div className="text-center">
                    <div className={isMobile ? "text-xs" : "text-xs"}>{day.label}</div>
                    <div className={isMobile ? "text-xs opacity-70" : "text-xs opacity-70"}>
                      {day.date.getDate()}
                    </div>
                  </div>
                </Button>
              ))}
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedDayIndex(Math.min(4, selectedDayIndex + 1))}
              disabled={selectedDayIndex === 4}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{selectedDay.label}</span>
                <span className="text-sm text-muted-foreground">
                  {selectedDay.date.toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </span>
              </div>
            </div>
            
            <Button 
              onClick={optimizeRoute} 
              disabled={isOptimizing || jobs.length === 0}
              className="flex items-center gap-2"
            >
              <Route className="h-4 w-4" />
              {isOptimizing ? 'Optimizing...' : jobs.length === 0 ? 'No Jobs' : 'Optimize Route'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Map and Route Display */}
      <div className={isMobile ? "space-y-4" : "grid lg:grid-cols-2 gap-4"}>
        {/* Map */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Route Map</CardTitle>
          </CardHeader>
          <CardContent>
            <div 
              ref={mapRef} 
              className="w-full h-[400px] rounded-lg border bg-muted/20"
            />
          </CardContent>
        </Card>

        {/* Route Details */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Route Details</CardTitle>
          </CardHeader>
          <CardContent>
            {jobs.length > 0 ? (
              <div className="space-y-4">
                {/* Stats */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center p-3 bg-muted/50 rounded-lg">
                    <div className="text-xl font-bold">{jobs.length}</div>
                    <div className="text-xs text-muted-foreground">Jobs</div>
                  </div>
                  {optimizedRoutes.length > 0 && (
                    <>
                      <div className="text-center p-3 bg-muted/50 rounded-lg">
                        <div className="text-xl font-bold">{optimizedRoutes[0].totalDistance}</div>
                        <div className="text-xs text-muted-foreground">Miles</div>
                      </div>
                      <div className="text-center p-3 bg-muted/50 rounded-lg">
                        <div className="text-xl font-bold">{Math.round(optimizedRoutes[0].totalTime / 60)}</div>
                        <div className="text-xs text-muted-foreground">Hours</div>
                      </div>
                    </>
                  )}
                </div>

                {/* Job List */}
                <div className="space-y-2 max-h-[280px] overflow-y-auto">
                  {(optimizedRoutes.length > 0 ? optimizedRoutes[0].jobs : jobs).map((job, index) => (
                    <div key={job.id} className="flex items-center gap-3 p-3 border rounded-lg text-sm">
                      <div className="flex items-center justify-center w-6 h-6 bg-primary text-primary-foreground rounded-full text-xs font-medium">
                        {index + 1}
                      </div>
                      <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{job.property_address}</div>
                        <div className="text-xs text-muted-foreground">
                          {job.estimated_time} min
                        </div>
                      </div>
                      <Badge variant="secondary" className={`text-xs ${getPriorityColor(job.priority)}`}>
                        {job.priority}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Route className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
                <h4 className="font-medium mb-1">No Jobs Scheduled</h4>
                <p className="text-sm text-muted-foreground">
                  No jobs found for {selectedDay.label}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};