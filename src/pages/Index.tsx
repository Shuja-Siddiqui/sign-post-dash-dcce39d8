
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import LoginForm from "@/components/auth/LoginForm";
import RegisterForm from "@/components/auth/RegisterForm";
import Dashboard from "@/components/dashboard/Dashboard";
import { useAuth } from "@/hooks/useAuth";
import { createDemoUsers } from "@/utils/createDemoUsers";
import PWAInstallButton from "@/components/PWAInstallButton";

const Index = () => {
  const [currentView, setCurrentView] = useState<"landing" | "login" | "register">("landing");
  const { user, profile, loading, signOut } = useAuth();

  const handleRegisterSuccess = () => {
    setCurrentView("login");
  };

  const handleCreateDemoUsers = async () => {
    try {
      await createDemoUsers();
      alert('Demo users created successfully! You can now login with:\n- agent@demo.com\n- installer@demo.com\n- maker@demo.com\nPassword: demo123');
    } catch (error) {
      alert('Error creating demo users. Check console for details.');
    }
  };

  // Show loading while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // If user is authenticated, show dashboard
  if (user && profile) {
    const userWithProfile = {
      id: user.id,
      email: user.email!,
      name: profile.name,
      role: profile.role as any,
      company: profile.company,
      phone: profile.phone,
      createdAt: new Date(user.created_at)
    };

    return <Dashboard user={userWithProfile} onLogout={signOut} />;
  }


  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-50">
      {currentView === "landing" && (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
          <div className="text-center mb-8">
            <div className="mb-6">
              <div className="w-32 h-32 mx-auto rounded-xl bg-white flex items-center justify-center shadow-xl overflow-hidden border-2 border-orange-200">
                <img 
                  src="/lovable-uploads/89a840d3-40f3-4b47-b560-e5f89f7f8729.png"
                  alt="Sign Post Dash Logo" 
                  className="w-28 h-28 object-contain"
                  onError={(e) => {
                    // Fallback if image doesn't load
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    const parent = target.parentElement;
                    if (parent) {
                      parent.innerHTML = '<div class="text-4xl">🏠</div>';
                    }
                  }}
                />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Sign Post Dash</h1>
            <p className="text-lg text-gray-600 mb-8">Professional Real Estate Sign Management</p>
          </div>
          
          <Card className="w-full max-w-md shadow-xl border-0">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl text-gray-900">Welcome</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                onClick={() => setCurrentView("login")}
                className="w-full bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white font-medium py-3"
              >
                Sign In
              </Button>
              <Button 
                onClick={() => setCurrentView("register")}
                variant="outline" 
                className="w-full border-orange-300 text-orange-600 hover:bg-orange-50 py-3"
              >
                Create Account
              </Button>
              <Button 
                onClick={handleCreateDemoUsers}
                variant="secondary" 
                className="w-full py-2 text-sm"
              >
                Create Demo Users
              </Button>
              <Button 
                onClick={() => window.location.href = '/feature-planning'}
                variant="outline" 
                className="w-full py-2 text-sm border-orange-200 text-orange-700 hover:bg-orange-50"
              >
                🎯 Feature Planning
              </Button>
              <div className="flex justify-center mt-4">
                <PWAInstallButton />
              </div>
            </CardContent>
          </Card>

          <div className="mt-8 text-center">
            <p className="text-sm text-gray-500 mb-4">Trusted by professionals</p>
            <div className="flex space-x-6 text-xs text-gray-400">
              <span>🏠 Real Estate Agents</span>
              <span>🔧 Sign Installers</span>
              <span>🏭 Sign Makers</span>
            </div>
          </div>
        </div>
      )}

        {currentView === "login" && (
          <LoginForm 
            onBack={() => setCurrentView("landing")}
            onRegister={() => setCurrentView("register")}
          />
        )}

      {currentView === "register" && (
        <RegisterForm 
          onRegisterSuccess={handleRegisterSuccess}
          onBack={() => setCurrentView("landing")}
          onLogin={() => setCurrentView("login")}
        />
      )}
    </div>
  );
};

export default Index;
