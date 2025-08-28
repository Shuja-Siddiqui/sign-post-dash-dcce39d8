import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { User } from "@/types/auth";
import CardsPaymentMethods from "@/components/accounts/CardsPaymentMethods";

interface Installer {
  user_id: string;
  name: string;
  rate_per_job: number;
}

interface CompletedJob {
  id: string;
  job_id: string;
  property_address: string;
  agent_name: string;
  created_at: string;
  completed_at: string;
  payment_amount: number;
  paid: boolean;
  installer_name: string;
  installer_id: string;
  installer_rate: number;
}

interface PaymentManagementProps {
  user: User;
}

const PaymentManagement = ({ user }: PaymentManagementProps) => {
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [selectedInstaller, setSelectedInstaller] = useState<Installer | null>(null);
  const [completedJobs, setCompletedJobs] = useState<CompletedJob[]>([]);
  const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Fetch all installers
  useEffect(() => {
    const fetchInstallers = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, name, rate_per_job")
        .eq("role", "installer")
        .eq("is_active", true)
        .order("name");

      if (error) {
        toast({
          title: "Error",
          description: "Failed to fetch installers",
          variant: "destructive",
        });
      } else {
        setInstallers(data || []);
      }
    };

    fetchInstallers();
  }, [toast]);

  // Fetch completed jobs - all jobs by default, or unpaid jobs for selected installer
  useEffect(() => {
    const fetchCompletedJobs = async () => {
      setLoading(true);
      setSelectedJobs([]);

      // First get the jobs, then get installer info separately to avoid join issues
      let jobQuery = supabase
        .from("accepted_jobs")
        .select("id, job_id, property_address, agent_name, created_at, completed_at, payment_amount, paid, user_id")
        .eq("status", "completed");

      // If installer is selected, only show their unpaid jobs
      if (selectedInstaller) {
        jobQuery = jobQuery
          .eq("user_id", selectedInstaller.user_id)
          .eq("paid", false);
      }

      // Order by paid status (unpaid first), then by completion date
      jobQuery = jobQuery.order("paid", { ascending: true })
                         .order("completed_at", { ascending: false });

      const { data: jobsData, error: jobsError } = await jobQuery;

      if (jobsError) {
        toast({
          title: "Error",
          description: "Failed to fetch completed jobs",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Get installer info for all unique user_ids
      const userIds = [...new Set(jobsData?.map(job => job.user_id) || [])];
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, name, rate_per_job")
        .in("user_id", userIds);

      if (profilesError) {
        toast({
          title: "Error",
          description: "Failed to fetch installer info",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Combine job data with installer info
      const formattedJobs: CompletedJob[] = (jobsData || []).map(job => {
        const profile = profilesData?.find(p => p.user_id === job.user_id);
        return {
          ...job,
          installer_name: profile?.name || "Unknown",
          installer_id: job.user_id,
          installer_rate: profile?.rate_per_job || 0
        };
      });

      setCompletedJobs(formattedJobs);
      setLoading(false);
    };

    fetchCompletedJobs();
  }, [selectedInstaller, toast]);

  const handleJobSelection = (jobId: string, checked: boolean) => {
    if (checked) {
      setSelectedJobs([...selectedJobs, jobId]);
    } else {
      setSelectedJobs(selectedJobs.filter(id => id !== jobId));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    const selectableJobs = completedJobs.filter(job => !job.paid);
    if (checked) {
      setSelectedJobs(selectableJobs.map(job => job.id));
    } else {
      setSelectedJobs([]);
    }
  };

  const totalAmount = selectedJobs.reduce((total, jobId) => {
    const job = completedJobs.find(j => j.id === jobId);
    return total + (job?.installer_rate || 0);
  }, 0);

  const processPayment = async () => {
    if (!selectedInstaller || selectedJobs.length === 0 || !selectedPaymentMethod) return;

    setLoading(true);
    try {
      // Process admin payment to installer
      const { data, error } = await supabase.functions.invoke('process-admin-installer-payment', {
        body: {
          adminUserId: user.id,
          paymentMethodId: selectedPaymentMethod,
          installerUserId: selectedInstaller.user_id,
          jobIds: selectedJobs,
          totalAmount: totalAmount
        }
      });

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error || "Payment processing failed");
      }

      toast({
        title: "Payment Successful",
        description: `$${totalAmount} charged and transferred to ${selectedInstaller.name}'s account for ${selectedJobs.length} jobs`,
      });

      // Refresh the jobs list to show updated paid status
      setCompletedJobs(completedJobs.map(job => 
        selectedJobs.includes(job.id) ? { ...job, paid: true } : job
      ));
      setSelectedJobs([]);
      setSelectedPaymentMethod(null);

    } catch (error: any) {
      console.error("Payment error:", error);
      toast({
        title: "Payment Failed",
        description: error.message || "Failed to process payment. Please check if installer has completed account setup.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const unpaidJobs = completedJobs.filter(job => !job.paid);
  const paidJobs = completedJobs.filter(job => job.paid);

  return (
    <div className="space-y-4 md:space-y-6">
      <Card>
        <CardHeader className="pb-3 md:pb-6">
          <CardTitle className="text-base md:text-xl">Payment Management</CardTitle>
          <p className="text-xs md:text-sm text-muted-foreground">
            {selectedInstaller 
              ? `Viewing unpaid jobs for ${selectedInstaller.name}` 
              : "Viewing all completed jobs (unpaid first, then paid)"
            }
          </p>
        </CardHeader>
        <CardContent className="space-y-3 md:space-y-4">
          {/* Installer Selection */}
          <div className="w-full">
            <label className="text-xs md:text-sm font-medium mb-1 md:mb-2 block">Filter by Installer</label>
            <Select
              value={selectedInstaller?.user_id || "all"}
              onValueChange={(value) => {
                if (value === "all") {
                  setSelectedInstaller(null);
                } else {
                  const installer = installers.find(i => i.user_id === value);
                  setSelectedInstaller(installer || null);
                }
              }}
            >
              <SelectTrigger className="text-sm">
                <SelectValue placeholder="All installers - Show all completed jobs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-sm">
                  <span className="md:hidden">All installers</span>
                  <span className="hidden md:inline">All installers - Show all completed jobs</span>
                </SelectItem>
                {installers.map((installer) => (
                  <SelectItem key={installer.user_id} value={installer.user_id} className="text-sm">
                    <span className="md:hidden">{installer.name}</span>
                    <span className="hidden md:inline">{installer.name} (${installer.rate_per_job}/job)</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Jobs Table */}
          <div className="space-y-3 md:space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4">
              <h3 className="text-sm md:text-lg font-semibold">
                {selectedInstaller ? `Unpaid Jobs - ${selectedInstaller.name}` : "All Completed Jobs"}
              </h3>
              <div className="flex gap-1 md:gap-2">
                {!selectedInstaller && unpaidJobs.length > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {unpaidJobs.length} unpaid
                  </Badge>
                )}
                {!selectedInstaller && paidJobs.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {paidJobs.length} paid
                  </Badge>
                )}
                {selectedInstaller && unpaidJobs.length > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {unpaidJobs.length} unpaid
                  </Badge>
                )}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-8">Loading jobs...</div>
            ) : completedJobs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {selectedInstaller 
                  ? "No unpaid jobs found for this installer"
                  : "No completed jobs found"
                }
              </div>
            ) : (
              <>
                {/* Mobile Cards View */}
                <div className="block md:hidden space-y-3">
                  {completedJobs.map((job) => (
                    <Card key={job.id} className={`${job.paid ? "bg-green-50 border-green-200" : "border-red-200"}`}>
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {selectedInstaller && !job.paid && (
                              <Checkbox
                                checked={selectedJobs.includes(job.id)}
                                onCheckedChange={(checked) => 
                                  handleJobSelection(job.id, !!checked)
                                }
                                className="mt-1"
                              />
                            )}
                            <div>
                              <div className="text-xs font-mono text-muted-foreground">
                                ID: {job.job_id.length > 8 ? `${job.job_id.substring(0, 8)}...` : job.job_id}
                              </div>
                              <div className="text-sm font-medium">
                                {job.property_address.length > 30 ? `${job.property_address.substring(0, 30)}...` : job.property_address}
                              </div>
                            </div>
                          </div>
                          <Badge 
                            variant={job.paid ? "secondary" : "destructive"}
                            className={`text-xs ${job.paid ? "bg-green-100 text-green-800" : ""}`}
                          >
                            {job.paid ? "Paid" : "Unpaid"}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                          <div>Agent: {job.agent_name}</div>
                          <div>Amount: ${job.installer_rate}</div>
                          {!selectedInstaller && (
                            <>
                              <div>Installer: {job.installer_name}</div>
                              <div>Completed: {formatDate(job.completed_at)}</div>
                            </>
                          )}
                          {selectedInstaller && (
                            <>
                              <div>Created: {formatDate(job.created_at)}</div>
                              <div>Completed: {formatDate(job.completed_at)}</div>
                            </>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {selectedInstaller && (
                          <TableHead className="w-12">
                            <Checkbox
                              checked={selectedJobs.length === unpaidJobs.length && unpaidJobs.length > 0}
                              onCheckedChange={handleSelectAll}
                            />
                          </TableHead>
                        )}
                        <TableHead>Job ID</TableHead>
                        <TableHead>Property Address</TableHead>
                        <TableHead>Agent Name</TableHead>
                        {!selectedInstaller && <TableHead>Installer</TableHead>}
                        <TableHead>Created Date</TableHead>
                        <TableHead>Completed Date</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {completedJobs.map((job) => (
                        <TableRow key={job.id} className={job.paid ? "bg-green-200" : ""}>
                          {selectedInstaller && (
                            <TableCell>
                              {!job.paid && (
                                <Checkbox
                                  checked={selectedJobs.includes(job.id)}
                                  onCheckedChange={(checked) => 
                                    handleJobSelection(job.id, !!checked)
                                  }
                                />
                              )}
                            </TableCell>
                          )}
                          <TableCell className="font-mono text-sm">
                            {job.job_id}
                          </TableCell>
                          <TableCell>{job.property_address}</TableCell>
                          <TableCell>{job.agent_name}</TableCell>
                          {!selectedInstaller && (
                            <TableCell>{job.installer_name}</TableCell>
                          )}
                          <TableCell>{formatDate(job.created_at)}</TableCell>
                          <TableCell>{formatDate(job.completed_at)}</TableCell>
                          <TableCell>${job.installer_rate}</TableCell>
                          <TableCell>
                            <Badge 
                              variant={job.paid ? "secondary" : "destructive"}
                              className={job.paid ? "bg-green-900 text-white hover:bg-green-800" : ""}
                            >
                              {job.paid ? "Paid" : "Unpaid"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}

            {/* Payment Method Selection */}
            {selectedInstaller && selectedJobs.length > 0 && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Select Payment Method</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Choose which payment method to charge for this payout
                    </p>
                  </CardHeader>
                  <CardContent>
                    <CardsPaymentMethods
                      userId={user.id}
                      onCardSelect={setSelectedPaymentMethod}
                      selectedCard={selectedPaymentMethod}
                      showSelection={true}
                    />
                  </CardContent>
                </Card>

                {/* Payment Summary */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4 p-3 md:p-4 bg-muted rounded-lg">
                  <div className="text-sm md:text-lg font-semibold">
                    <span className="md:hidden">Pay ${totalAmount} to {selectedInstaller.name.split(' ')[0]}</span>
                    <span className="hidden md:inline">Pay ${totalAmount} to {selectedInstaller.name} for {selectedJobs.length} jobs</span>
                    <div className="md:hidden text-xs text-muted-foreground mt-1">
                      {selectedJobs.length} jobs selected
                    </div>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        size="sm" 
                        className="md:size-lg w-full md:w-auto" 
                        disabled={!selectedPaymentMethod}
                      >
                        Pay Now
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="max-w-sm md:max-w-lg">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-base md:text-lg">Confirm Payment</AlertDialogTitle>
                        <AlertDialogDescription className="text-sm">
                          Are you sure you want to process a payment of ${totalAmount} to {selectedInstaller.name} for {selectedJobs.length} completed jobs?
                          <br /><br />
                          This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                          onClick={processPayment}
                          disabled={loading}
                          className="w-full md:w-auto"
                        >
                          {loading ? "Processing..." : `Pay $${totalAmount}`}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PaymentManagement;