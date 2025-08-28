import React from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { MapPin, Truck } from 'lucide-react';

export interface TeamMember {
  id: string;
  name: string;
  role: 'installer' | 'lead_installer' | 'apprentice';
  currentLocation?: {
    lat: number;
    lng: number;
    lastUpdated: Date;
  };
  assignedJobs: string[];
  vehicleInfo?: {
    type: string;
    plate: string;
  };
  isOnline: boolean;
}

interface TeamMemberCardProps {
  member: TeamMember;
  onAssignJob: (memberId: string, jobId: string) => void;
  onRemoveJob: (memberId: string, jobId: string) => void;
}

export function TeamMemberCard({ member, onAssignJob, onRemoveJob }: TeamMemberCardProps) {
  const getRoleColor = (role: string) => {
    switch (role) {
      case 'lead_installer': return 'bg-blue-100 text-blue-800';
      case 'installer': return 'bg-green-100 text-green-800';
      case 'apprentice': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card className="w-full">
      <CardContent className="p-4">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <Avatar>
              <AvatarFallback>{member.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
            </Avatar>
            <div 
              className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
                member.isOnline ? 'bg-green-500' : 'bg-gray-400'
              }`} 
            />
          </div>
          
          <div className="flex-1">
            <h4 className="font-medium">{member.name}</h4>
            <div className="flex items-center space-x-2 mt-1">
              <Badge className={getRoleColor(member.role)}>
                {member.role.replace('_', ' ')}
              </Badge>
              {member.vehicleInfo && (
                <div className="flex items-center text-xs text-muted-foreground">
                  <Truck className="w-3 h-3 mr-1" />
                  {member.vehicleInfo.type} ({member.vehicleInfo.plate})
                </div>
              )}
            </div>
            
            {member.currentLocation && (
              <div className="flex items-center text-xs text-muted-foreground mt-1">
                <MapPin className="w-3 h-3 mr-1" />
                Last seen: {member.currentLocation.lastUpdated.toLocaleTimeString()}
              </div>
            )}
            
            <div className="text-sm text-muted-foreground mt-1">
              {member.assignedJobs.length} job{member.assignedJobs.length !== 1 ? 's' : ''} assigned
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}