
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowUp, Search } from "lucide-react";
import { RegisterData, UserRole } from "@/types/auth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";

interface State {
  state_code: string;
  state_name: string;
}

interface County {
  fips_code: string;
  county_name: string;
  state_code: string;
}

interface ZipCodeQuadrant {
  zip_code: string;
  county_fips: string;
}

interface RegisterFormProps {
  onRegisterSuccess: () => void;
  onBack: () => void;
  onLogin: () => void;
}

const RegisterForm = ({ onRegisterSuccess, onBack, onLogin }: RegisterFormProps) => {
  const [formData, setFormData] = useState<RegisterData>({
    email: "",
    password: "",
    name: "",
    role: "agent",
    company: "",
    phone: ""
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  
  // New state management for hierarchical territory selection
  const [selectedState, setSelectedState] = useState("");
  const [selectedCounty, setSelectedCounty] = useState("");
  const [selectedZipCodes, setSelectedZipCodes] = useState<string[]>([]);
  
  const [availableStates, setAvailableStates] = useState<State[]>([]);
  const [availableCounties, setAvailableCounties] = useState<County[]>([]);
  const [availableZipCodes, setAvailableZipCodes] = useState<ZipCodeQuadrant[]>([]);
  
  const [openStateSelect, setOpenStateSelect] = useState(false);
  const [openCountySelect, setOpenCountySelect] = useState(false);
  const [openZipSelect, setOpenZipSelect] = useState(false);
  
  const { toast } = useToast();

  // Fetch available states when component mounts
  useEffect(() => {
    const fetchStates = async () => {
      const { data, error } = await supabase
        .from('us_counties')
        .select('state_code, state_name')
        .order('state_name');
      
      if (!error && data) {
        // Remove duplicates
        const uniqueStates = data.reduce((acc: State[], current) => {
          if (!acc.find(state => state.state_code === current.state_code)) {
            acc.push({
              state_code: current.state_code,
              state_name: current.state_name
            });
          }
          return acc;
        }, []);
        setAvailableStates(uniqueStates);
      }
    };

    fetchStates();
  }, []);

  // Fetch counties when state is selected
  useEffect(() => {
    if (selectedState) {
      const fetchCounties = async () => {
        const { data, error } = await supabase
          .from('us_counties')
          .select('fips_code, county_name, state_code')
          .eq('state_code', selectedState)
          .order('county_name');
        
        if (!error && data) {
          setAvailableCounties(data);
        }
      };

      fetchCounties();
      setSelectedCounty("");
      setSelectedZipCodes([]);
      setAvailableZipCodes([]);
    }
  }, [selectedState]);

  // Fetch zip codes when county is selected
  useEffect(() => {
    if (selectedCounty) {
      const fetchZipCodes = async () => {
        const { data, error } = await supabase
          .from('zip_code_quadrants')
          .select('zip_code, county_fips')
          .eq('county_fips', selectedCounty)
          .order('zip_code');
        
        if (!error && data) {
          setAvailableZipCodes(data);
        }
      };

      fetchZipCodes();
      setSelectedZipCodes([]);
    }
  }, [selectedCounty]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.password !== confirmPassword) {
      toast({
        title: "Password mismatch",
        description: "Passwords do not match",
        variant: "destructive"
      });
      return;
    }

    if (formData.role === 'installer' && selectedZipCodes.length === 0) {
      toast({
        title: "Service areas required",
        description: "Please select at least one zip code where you want to work",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);

    try {
      const redirectUrl = `${window.location.origin}/`;
      
      // Create user account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            name: formData.name,
            company: formData.company,
            phone: formData.phone,
            role: formData.role,
          }
        }
      });

      if (authError) {
        toast({
          title: "Registration failed",
          description: authError.message,
          variant: "destructive"
        });
        return;
      }

      if (authData.user && formData.role === 'installer') {
        // Save installer territories
        const selectedCountyData = availableCounties.find(c => c.fips_code === selectedCounty);
        
        if (selectedCountyData) {
          // Find or create territory
          const territoryName = `${selectedCountyData.county_name}, ${selectedCountyData.state_code}`;
          
          let { data: existingTerritory } = await supabase
            .from('territories')
            .select('id')
            .eq('name', territoryName)
            .eq('territory_type', 'county')
            .single();

          let territoryId = existingTerritory?.id;

          if (!territoryId) {
            // Create new territory
            const { data: newTerritory, error: territoryError } = await supabase
              .from('territories')
              .insert({
                name: territoryName,
                territory_type: 'county',
                county_name: selectedCountyData.county_name,
                state_code: selectedCountyData.state_code,
                county_fips: selectedCounty,
                zip_codes: selectedZipCodes,
                is_active: true
              })
              .select('id')
              .single();

            if (territoryError || !newTerritory) {
              // Handle territory creation error silently
            } else {
              territoryId = newTerritory.id;
            }
          }

          // Save installer territory assignment
          if (territoryId) {
            await supabase
              .from('installer_territories')
              .insert({
                installer_id: authData.user.id,
                territory_id: territoryId,
                is_primary: true
              });
          }
        }

        // Send admin notification for installer signup
        try {
          const { error: notificationError } = await supabase.functions.invoke('send-admin-new-installer', {
            body: {
              userId: authData.user.id,
              name: formData.name,
              email: formData.email,
              phone: formData.phone,
              company: formData.company
            }
          });

          if (notificationError) {
            console.error('Failed to send admin notification:', notificationError);
          }
        } catch (notificationError) {
          console.error('Failed to send admin notification:', notificationError);
        }
      }

      if (formData.role === 'installer') {
        toast({
          title: "Account created!",
          description: "Your installer account is pending admin approval. You will receive an email once approved.",
          variant: "default"
        });
      } else {
        toast({
          title: "Account created!",
          description: "Please check your email to confirm your account",
        });
      }
      onRegisterSuccess();
      
    } catch (error) {
      toast({
        title: "Registration failed",
        description: "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl border-0">
        <CardHeader className="text-center">
          <Button 
            variant="ghost" 
            onClick={onBack}
            className="absolute left-4 top-4 p-2"
          >
            <ArrowUp className="w-4 h-4 rotate-[-90deg]" />
          </Button>
          <CardTitle className="text-2xl text-gray-900">Create Account</CardTitle>
          <p className="text-gray-600">Join SignPost Dash today</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Enter your full name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                required
                className="border-gray-200 focus:border-orange-400"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                required
                className="border-gray-200 focus:border-orange-400"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Account Type</Label>
              <Select 
                value={formData.role} 
                onValueChange={(value: UserRole) => setFormData(prev => ({ ...prev, role: value }))}
              >
                <SelectTrigger className="border-gray-200 focus:border-orange-400">
                  <SelectValue placeholder="Select your account type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="agent">🏠 Real Estate Agent</SelectItem>
                  <SelectItem value="installer">🔧 SignPostDash Installer</SelectItem>
                  {/* <SelectItem value="admin">🏢 Master Company Admin</SelectItem> */}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="company">Company (Optional)</Label>
              <Input
                id="company"
                type="text"
                placeholder="Enter your company name"
                value={formData.company}
                onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))}
                className="border-gray-200 focus:border-orange-400"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone (Optional)</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="Enter your phone number"
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                className="border-gray-200 focus:border-orange-400"
              />
            </div>

            {formData.role === "installer" && (
              <div className="space-y-4">
                <Label>Service Areas</Label>
                <p className="text-sm text-gray-600">
                  Select the state, county, and specific zip codes where you want to work.
                </p>

                {/* State Selection */}
                <div className="space-y-2">
                  <Label>State</Label>
                  <Popover open={openStateSelect} onOpenChange={setOpenStateSelect}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openStateSelect}
                        className="w-full justify-between border-gray-200 focus:border-orange-400"
                      >
                        {selectedState 
                          ? availableStates.find(state => state.state_code === selectedState)?.state_name
                          : "Select a state..."
                        }
                        <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search states..." />
                        <CommandList>
                          <CommandEmpty>No states found.</CommandEmpty>
                          <CommandGroup>
                            {availableStates.map((state) => (
                              <CommandItem
                                key={state.state_code}
                                value={state.state_name}
                                onSelect={() => {
                                  setSelectedState(state.state_code);
                                  setOpenStateSelect(false);
                                }}
                              >
                                {state.state_name} ({state.state_code})
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* County Selection */}
                {selectedState && (
                  <div className="space-y-2">
                    <Label>County</Label>
                    <Popover open={openCountySelect} onOpenChange={setOpenCountySelect}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={openCountySelect}
                          className="w-full justify-between border-gray-200 focus:border-orange-400"
                        >
                          {selectedCounty 
                            ? availableCounties.find(county => county.fips_code === selectedCounty)?.county_name
                            : "Select a county..."
                          }
                          <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput placeholder="Search counties..." />
                          <CommandList>
                            <CommandEmpty>No counties found.</CommandEmpty>
                            <CommandGroup>
                              {availableCounties.map((county) => (
                                <CommandItem
                                  key={county.fips_code}
                                  value={county.county_name}
                                  onSelect={() => {
                                    setSelectedCounty(county.fips_code);
                                    setOpenCountySelect(false);
                                  }}
                                >
                                  {county.county_name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                )}

                {/* Zip Code Selection */}
                {selectedCounty && (
                  <div className="space-y-2">
                    <Label>Zip Codes</Label>
                    <Popover open={openZipSelect} onOpenChange={setOpenZipSelect}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={openZipSelect}
                          className="w-full justify-between border-gray-200 focus:border-orange-400"
                        >
                          {selectedZipCodes.length > 0 
                            ? `${selectedZipCodes.length} zip code(s) selected`
                            : "Select zip codes..."
                          }
                          <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput placeholder="Search zip codes..." />
                          <CommandList className="max-h-48 overflow-y-auto">
                            <CommandEmpty>No zip codes found.</CommandEmpty>
                            <CommandGroup>
                              {availableZipCodes.map((zipData) => (
                                <CommandItem
                                  key={zipData.zip_code}
                                  value={zipData.zip_code}
                                  onSelect={() => {
                                    const zipCode = zipData.zip_code;
                                    if (selectedZipCodes.includes(zipCode)) {
                                      setSelectedZipCodes(prev => prev.filter(z => z !== zipCode));
                                    } else {
                                      setSelectedZipCodes(prev => [...prev, zipCode]);
                                    }
                                  }}
                                >
                                  <Checkbox
                                    checked={selectedZipCodes.includes(zipData.zip_code)}
                                    className="mr-2"
                                  />
                                  {zipData.zip_code}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    
                    {/* Selected Zip Codes Display */}
                    {selectedZipCodes.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {selectedZipCodes.map((zipCode) => (
                          <Badge
                            key={zipCode}
                            variant="secondary"
                            className="text-xs"
                          >
                            {zipCode}
                            <button
                              type="button"
                              className="ml-1 hover:text-red-500"
                              onClick={() => setSelectedZipCodes(prev => prev.filter(z => z !== zipCode))}
                            >
                              ×
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {selectedZipCodes.length === 0 && selectedCounty && (
                  <p className="text-xs text-orange-600">
                    Please select at least one zip code where you want to work.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                required
                minLength={6}
                className="border-gray-200 focus:border-orange-400"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="border-gray-200 focus:border-orange-400"
              />
            </div>

            <Button 
              type="submit" 
              className="w-full bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white font-medium py-3"
              disabled={isLoading || (formData.role === 'installer' && selectedZipCodes.length === 0)}
            >
              {isLoading ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{" "}
              <button 
                onClick={onLogin}
                className="text-orange-600 hover:text-orange-700 font-medium"
              >
                Sign in
              </button>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RegisterForm;
