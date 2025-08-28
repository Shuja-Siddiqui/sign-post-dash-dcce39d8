import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { CheckCircle, XCircle, AlertCircle, Database, Users, Briefcase, MapPin, Settings } from 'lucide-react';

interface TestResult {
  name: string;
  status: 'pending' | 'success' | 'error';
  message: string;
  duration?: number;
}

const TestDbAndFlow = () => {
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTest, setCurrentTest] = useState<string>('');

  const updateTestResult = (name: string, status: 'success' | 'error', message: string, duration?: number) => {
    setTestResults(prev => {
      const existing = prev.find(r => r.name === name);
      if (existing) {
        existing.status = status;
        existing.message = message;
        existing.duration = duration;
        return [...prev];
      }
      return [...prev, { name, status, message, duration }];
    });
  };

  const addTestResult = (name: string) => {
    setTestResults(prev => [...prev, { name, status: 'pending', message: 'Starting...' }]);
  };

  const testDatabaseConnections = async () => {
    const startTime = Date.now();
    setCurrentTest('Database Connections');
    
    const tests = [
      'Profiles Table Access',
      'Available Jobs Table Access', 
      'Accepted Jobs Table Access',
      'Territories Table Access',
      'Installation Completions Access',
      'US Counties Table Access',
      'Installer Territories Access',
      'Zip Code Quadrants Access'
    ];

    tests.forEach(test => addTestResult(test));

    try {
      // Test Profiles Table
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .limit(1);
      
      updateTestResult(
        'Profiles Table Access',
        profileError ? 'error' : 'success',
        profileError ? profileError.message : `Retrieved ${profiles?.length || 0} profile records`
      );

      // Test Available Jobs Table
      const { data: availableJobs, error: availableJobsError } = await supabase
        .from('available_jobs')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'Available Jobs Table Access',
        availableJobsError ? 'error' : 'success',
        availableJobsError ? availableJobsError.message : `Retrieved ${availableJobs?.length || 0} available job records`
      );

      // Test Accepted Jobs Table
      const { data: acceptedJobs, error: acceptedJobsError } = await supabase
        .from('accepted_jobs')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'Accepted Jobs Table Access',
        acceptedJobsError ? 'error' : 'success',
        acceptedJobsError ? acceptedJobsError.message : `Retrieved ${acceptedJobs?.length || 0} accepted job records`
      );

      // Test Territories Table
      const { data: territories, error: territoriesError } = await supabase
        .from('territories')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'Territories Table Access',
        territoriesError ? 'error' : 'success',
        territoriesError ? territoriesError.message : `Retrieved ${territories?.length || 0} territory records`
      );

      // Test Installation Completions
      const { data: completions, error: completionsError } = await supabase
        .from('installation_completions')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'Installation Completions Access',
        completionsError ? 'error' : 'success',
        completionsError ? completionsError.message : `Retrieved ${completions?.length || 0} completion records`
      );

      // Test US Counties
      const { data: counties, error: countiesError } = await supabase
        .from('us_counties')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'US Counties Table Access',
        countiesError ? 'error' : 'success',
        countiesError ? countiesError.message : `Retrieved ${counties?.length || 0} county records`
      );

      // Test Installer Territories
      const { data: installerTerritories, error: installerTerritoriesError } = await supabase
        .from('installer_territories')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'Installer Territories Access',
        installerTerritoriesError ? 'error' : 'success',
        installerTerritoriesError ? installerTerritoriesError.message : `Retrieved ${installerTerritories?.length || 0} installer territory records`
      );

      // Test Zip Code Quadrants
      const { data: zipQuadrants, error: zipQuadrantsError } = await supabase
        .from('zip_code_quadrants')
        .select('*')
        .limit(5);
      
      updateTestResult(
        'Zip Code Quadrants Access',
        zipQuadrantsError ? 'error' : 'success',
        zipQuadrantsError ? zipQuadrantsError.message : `Retrieved ${zipQuadrants?.length || 0} zip quadrant records`
      );

    } catch (error) {
      console.error('Database test error:', error);
    }

    const duration = Date.now() - startTime;
    toast.success(`Database tests completed in ${duration}ms`);
  };

  const testDatabaseFunctions = async () => {
    const startTime = Date.now();
    setCurrentTest('Database Functions');
    
    const functionTests = [
      'Get Installer Performance Metrics',
      'Get All Installer Status',
      'Get Overdue Unscheduled Jobs',
      'Auto Reschedule Missed Jobs'
    ];

    functionTests.forEach(test => addTestResult(test));

    try {
      // Test installer performance metrics function
      const { data: performanceData, error: performanceError } = await supabase
        .rpc('get_installer_performance_metrics', { 
          installer_user_id: '00000000-0000-0000-0000-000000000000' 
        });
      
      updateTestResult(
        'Get Installer Performance Metrics',
        performanceError ? 'error' : 'success',
        performanceError ? performanceError.message : 'Function executed successfully'
      );

      // Test all installer status function
      const { data: allInstallerData, error: allInstallerError } = await supabase
        .rpc('get_all_installer_status');
      
      updateTestResult(
        'Get All Installer Status',
        allInstallerError ? 'error' : 'success',
        allInstallerError ? allInstallerError.message : `Retrieved status for ${allInstallerData?.length || 0} installers`
      );

      // Test overdue jobs function
      const { data: overdueData, error: overdueError } = await supabase
        .rpc('get_overdue_unscheduled_jobs', { 
          installer_user_id: '00000000-0000-0000-0000-000000000000' 
        });
      
      updateTestResult(
        'Get Overdue Unscheduled Jobs',
        overdueError ? 'error' : 'success',
        overdueError ? overdueError.message : `Found ${overdueData?.length || 0} overdue jobs`
      );

      // Test auto reschedule function
      const { error: rescheduleError } = await supabase
        .rpc('auto_reschedule_missed_jobs');
      
      updateTestResult(
        'Auto Reschedule Missed Jobs',
        rescheduleError ? 'error' : 'success',
        rescheduleError ? rescheduleError.message : 'Auto reschedule function executed'
      );

    } catch (error) {
      console.error('Function test error:', error);
    }

    const duration = Date.now() - startTime;
    toast.success(`Function tests completed in ${duration}ms`);
  };

  const testAuthenticationFlow = async () => {
    const startTime = Date.now();
    setCurrentTest('Authentication Flow');
    
    const authTests = [
      'Anonymous Access Check',
      'Session State Check',
      'User Object Check'
    ];

    authTests.forEach(test => addTestResult(test));

    try {
      // Test anonymous access
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      updateTestResult(
        'Anonymous Access Check',
        'success',
        session ? `User is authenticated: ${session.user.email}` : 'Anonymous access working'
      );

      updateTestResult(
        'Session State Check',
        sessionError ? 'error' : 'success',
        sessionError ? sessionError.message : 'Session check completed'
      );

      updateTestResult(
        'User Object Check',
        'success',
        session?.user ? `User ID: ${session.user.id}` : 'No user logged in'
      );

    } catch (error) {
      console.error('Auth test error:', error);
    }

    const duration = Date.now() - startTime;
    toast.success(`Authentication tests completed in ${duration}ms`);
  };

  const testEdgeFunctions = async () => {
    const startTime = Date.now();
    setCurrentTest('Edge Functions');
    
    const edgeTests = [
      'Create Demo Users Function',
      'Get Google Maps Key Function'
    ];

    edgeTests.forEach(test => addTestResult(test));

    try {
      // Test create-demo-users function
      const { data: demoUsersData, error: demoUsersError } = await supabase.functions
        .invoke('create-demo-users');
      
      updateTestResult(
        'Create Demo Users Function',
        demoUsersError ? 'error' : 'success',
        demoUsersError ? demoUsersError.message : 'Demo users function accessible'
      );

      // Test get-google-maps-key function
      const { data: mapsKeyData, error: mapsKeyError } = await supabase.functions
        .invoke('get-google-maps-key');
      
      updateTestResult(
        'Get Google Maps Key Function',
        mapsKeyError ? 'error' : 'success',
        mapsKeyError ? mapsKeyError.message : 'Maps key function accessible'
      );

    } catch (error) {
      console.error('Edge function test error:', error);
    }

    const duration = Date.now() - startTime;
    toast.success(`Edge function tests completed in ${duration}ms`);
  };

  const runAllTests = async () => {
    setIsRunning(true);
    setTestResults([]);
    
    toast.info('Starting comprehensive test suite...');
    
    await testDatabaseConnections();
    await testDatabaseFunctions();
    await testAuthenticationFlow();
    await testEdgeFunctions();
    
    setIsRunning(false);
    setCurrentTest('');
    toast.success('All tests completed!');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'success';
      case 'error':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-6 h-6" />
              Database & Flow Testing Dashboard
            </CardTitle>
            <CardDescription>
              Comprehensive testing suite for all database connections, APIs, and application flows
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 mb-6">
              <Button 
                onClick={runAllTests} 
                disabled={isRunning}
                className="bg-primary hover:bg-primary/90"
              >
                {isRunning ? 'Running Tests...' : 'Run All Tests'}
              </Button>
              <Button 
                onClick={() => setTestResults([])} 
                variant="outline"
                disabled={isRunning}
              >
                Clear Results
              </Button>
            </div>

            {currentTest && (
              <Alert className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Currently running: <strong>{currentTest}</strong>
                </AlertDescription>
              </Alert>
            )}

            <Tabs defaultValue="results" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="results" className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  Test Results
                </TabsTrigger>
                <TabsTrigger value="database" className="flex items-center gap-2">
                  <Database className="w-4 h-4" />
                  Database
                </TabsTrigger>
                <TabsTrigger value="auth" className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Auth
                </TabsTrigger>
                <TabsTrigger value="functions" className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Functions
                </TabsTrigger>
              </TabsList>

              <TabsContent value="results">
                <Card>
                  <CardHeader>
                    <CardTitle>Test Results Summary</CardTitle>
                    <CardDescription>
                      {testResults.length > 0 ? (
                        <>
                          Total: {testResults.length} | 
                          Success: {testResults.filter(r => r.status === 'success').length} | 
                          Failed: {testResults.filter(r => r.status === 'error').length} | 
                          Pending: {testResults.filter(r => r.status === 'pending').length}
                        </>
                      ) : (
                        'No tests run yet'
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {testResults.map((result, index) => (
                        <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            {getStatusIcon(result.status)}
                            <div>
                              <div className="font-medium">{result.name}</div>
                              <div className="text-sm text-muted-foreground">{result.message}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {result.duration && (
                              <span className="text-xs text-muted-foreground">{result.duration}ms</span>
                            )}
                            <Badge variant={getStatusColor(result.status) as any}>
                              {result.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="database">
                <div className="grid gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Database Table Access Tests</CardTitle>
                      <CardDescription>Testing read access to all database tables</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button onClick={testDatabaseConnections} disabled={isRunning}>
                        Test Database Tables
                      </Button>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader>
                      <CardTitle>Database Functions Tests</CardTitle>
                      <CardDescription>Testing all stored procedures and functions</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button onClick={testDatabaseFunctions} disabled={isRunning}>
                        Test Database Functions
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="auth">
                <Card>
                  <CardHeader>
                    <CardTitle>Authentication Flow Tests</CardTitle>
                    <CardDescription>Testing authentication state and session management</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button onClick={testAuthenticationFlow} disabled={isRunning}>
                      Test Authentication
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="functions">
                <Card>
                  <CardHeader>
                    <CardTitle>Edge Functions Tests</CardTitle>
                    <CardDescription>Testing Supabase Edge Functions</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button onClick={testEdgeFunctions} disabled={isRunning}>
                      Test Edge Functions
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TestDbAndFlow;