import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Users, Target, Clock, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { calculateDistance, parseCoordinates, type Coordinates } from "@/utils/coordinateUtils";

interface Job {
  id: string;
  property_address: string;
  estimated_time: number;
  payment_amount: number;
  priority: string;
  sign_type: string;
  coordinates: Coordinates | null;
  deadline: string;
  agent_name: string;
  distance?: number;
}

interface Installer {
  id: string;
  name: string;
  territories: string[];
  currentLoad: number;
  efficiency: number;
  location?: Coordinates;
}

interface AssignmentSuggestion {
  installer: Installer;
  score: number;
  reasons: string[];
}

export const JobAssignment = () => {
  const [unassignedJobs, setUnassignedJobs] = useState<Job[]>([]);
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [suggestions, setSuggestions] = useState<Record<string, AssignmentSuggestion[]>>({});
  const [filterTerritory, setFilterTerritory] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const { toast } = useToast();

  useEffect(() => {
    fetchUnassignedJobs();
    fetchInstallers();
  }, [filterTerritory, filterPriority]);

  useEffect(() => {
    if (unassignedJobs.length > 0 && installers.length > 0) {
      generateAssignmentSuggestions();
    }
  }, [unassignedJobs, installers]);

  const fetchUnassignedJobs = async () => {
    try {
      let query = supabase
        .from('accepted_jobs')
        .select('*')
        .is('assigned_installer', null)
        .eq('status', 'pending');

      if (filterPriority !== 'all') {
        query = query.eq('priority', filterPriority);
      }

      const { data, error } = await query.order('deadline', { ascending: true });

      if (error) throw error;
      setUnassignedJobs((data || []).map(job => ({
        ...job,
        coordinates: parseCoordinates(job.coordinates)
      })));
    } catch (error) {
      console.error('Error fetching unassigned jobs:', error);
    }
  };

  const fetchInstallers = async () => {
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select(`
          id,
          user_id,
          name,
          service_territories
        `)
        .eq('role', 'installer')
        .eq('is_active', true);

      if (error) throw error;

      // Get current workload for each installer
      const installersWithLoad = await Promise.all(
        (profiles || []).map(async (installer) => {
          const { data: jobs } = await supabase
            .from('accepted_jobs')
            .select('estimated_time')
            .eq('assigned_installer', installer.user_id)
            .in('status', ['scheduled', 'in_progress']);

          const currentLoad = jobs?.reduce((sum, job) => sum + job.estimated_time, 0) || 0;
          
          return {
            id: installer.user_id,
            name: installer.name,
            territories: installer.service_territories || [],
            currentLoad: Math.round(currentLoad / 60), // Convert to hours
            efficiency: Math.random() * 20 + 80 // Mock efficiency score
          };
        })
      );

      setInstallers(installersWithLoad);
    } catch (error) {
      console.error('Error fetching installers:', error);
    }
  };

  // Remove duplicate distance calculation - now using centralized utility

  const generateAssignmentSuggestions = () => {
    const newSuggestions: Record<string, AssignmentSuggestion[]> = {};

    unassignedJobs.forEach(job => {
      const jobSuggestions: AssignmentSuggestion[] = [];

      installers.forEach(installer => {
        let score = 100;
        const reasons: string[] = [];

        // Territory match
        const hasTerritory = installer.territories.length === 0 || 
          installer.territories.some(territory => 
            job.property_address.toLowerCase().includes(territory.toLowerCase())
          );
        
        if (hasTerritory) {
          score += 20;
          reasons.push('Territory match');
        } else {
          score -= 30;
          reasons.push('Outside territory');
        }

        // Workload consideration
        if (installer.currentLoad < 20) {
          score += 15;
          reasons.push('Low workload');
        } else if (installer.currentLoad > 40) {
          score -= 20;
          reasons.push('High workload');
        }

        // Priority handling
        if (job.priority === 'urgent' && installer.efficiency > 90) {
          score += 25;
          reasons.push('High efficiency for urgent job');
        }

        // Distance (mock calculation)
        if (job.coordinates && installer.location) {
          const distance = calculateDistance(job.coordinates, installer.location);
          if (distance < 10) {
            score += 15;
            reasons.push('Close proximity');
          } else if (distance > 30) {
            score -= 10;
            reasons.push('Far distance');
          }
        }

        jobSuggestions.push({
          installer,
          score: Math.max(0, Math.min(100, score)),
          reasons
        });
      });

      // Sort by score
      jobSuggestions.sort((a, b) => b.score - a.score);
      newSuggestions[job.id] = jobSuggestions.slice(0, 3); // Top 3 suggestions
    });

    setSuggestions(newSuggestions);
  };

  const assignJob = async (jobId: string, installerId: string) => {
    try {
      const { error } = await supabase
        .from('accepted_jobs')
        .update({
          assigned_installer: installerId,
          status: 'scheduled',
          updated_at: new Date().toISOString()
        })
        .eq('id', jobId);

      if (error) throw error;

      toast({
        title: "Job assigned successfully",
        description: "The job has been assigned to the installer."
      });

      fetchUnassignedJobs();
      fetchInstallers();
    } catch (error) {
      console.error('Error assigning job:', error);
      toast({
        title: "Assignment failed",
        description: "Could not assign the job. Please try again.",
        variant: "destructive"
      });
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

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Smart Job Assignment
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterTerritory} onValueChange={setFilterTerritory}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by territory" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Territories</SelectItem>
                <SelectItem value="north">North</SelectItem>
                <SelectItem value="south">South</SelectItem>
                <SelectItem value="east">East</SelectItem>
                <SelectItem value="west">West</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">{unassignedJobs.length}</div>
              <div className="text-sm text-muted-foreground">Unassigned Jobs</div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">{installers.length}</div>
              <div className="text-sm text-muted-foreground">Available Installers</div>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="text-2xl font-bold">
                {installers.reduce((sum, installer) => sum + installer.currentLoad, 0)}h
              </div>
              <div className="text-sm text-muted-foreground">Total Workload</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {unassignedJobs.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <Target className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">No unassigned jobs</h3>
            <p className="text-muted-foreground">
              All jobs are currently assigned or no jobs match your filters.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {unassignedJobs.map((job) => (
            <Card key={job.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">{job.property_address}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {job.estimated_time} min
                      </div>
                      <span>${job.payment_amount}</span>
                      <span>Due: {new Date(job.deadline).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getPriorityColor(job.priority)}>
                        {job.priority}
                      </Badge>
                      <Badge variant="outline">{job.sign_type}</Badge>
                    </div>
                  </div>
                  {new Date(job.deadline) < new Date(Date.now() + 24 * 60 * 60 * 1000) && (
                    <div className="flex items-center gap-1 text-destructive">
                      <AlertCircle className="h-4 w-4" />
                      <span className="text-sm">Due Soon</span>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <h4 className="font-medium flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Assignment Suggestions
                  </h4>
                  {suggestions[job.id]?.map((suggestion, index) => (
                    <div key={suggestion.installer.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{suggestion.installer.name}</span>
                          <span className={`text-sm font-bold ${getScoreColor(suggestion.score)}`}>
                            {Math.round(suggestion.score)}% match
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Current load: {suggestion.installer.currentLoad}h
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {suggestion.reasons.map((reason, i) => (
                            <Badge key={i} variant="outline" className="text-xs">
                              {reason}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Button 
                        onClick={() => assignJob(job.id, suggestion.installer.id)}
                        variant={index === 0 ? "default" : "outline"}
                        size="sm"
                      >
                        Assign
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};