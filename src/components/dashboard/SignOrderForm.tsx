"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { X, Calendar, FileText, MapPin, Info, Crown, CreditCard } from "lucide-react"
import { supabase } from "@/integrations/supabase/client"
import { useAuth } from "@/hooks/useAuth"

import PropertyLayoutSelector from "./PropertyLayoutSelector"
import LocationPicker from "@/components/maps/LocationPicker"
import { RiderDropdown } from "@/components/ui/rider-dropdown"
import { useJobRates } from "@/hooks/useJobRates"
import CardsPaymentMethods from "@/components/accounts/CardsPaymentMethods"

interface SignOrderFormProps {
  onSubmit: (orderData: any) => void
  onCancel: () => void
  orderType?: "installation" | "removal"
}

const SignOrderForm = ({ onSubmit, onCancel, orderType = "installation" }: SignOrderFormProps) => {
  const { user, profile } = useAuth()
  const { rates, loading: loadingRates } = useJobRates()
  const [formData, setFormData] = useState({
    propertyAddress: "",
    coordinates: null as { lat: number; lng: number } | null,
    orderType: orderType,
    signType: "" as "for_sale" | "for_rent" | "",
    numberOfPosts: 1,
    specialInstructions: "",
    scheduledDate: "",
    urgency: "normal" as "urgent" | "normal",
    signPlacements: [] as { x: number; y: number }[],
    selectedActiveSign: null as any,
    originalJobId: "" as string,
    riders: [] as string[],
    requiresGeocoding: false, // New field for manual address entry
    territoryZipCodes: [] as string[],
  })

  const [activeSigns, setActiveSigns] = useState<any[]>([])
  const [loadingSigns, setLoadingSigns] = useState(false)
  const [removalMethod, setRemovalMethod] = useState<"existing" | "manual">("existing")
  const [installationMethod, setInstallationMethod] = useState<"map" | "manual">("map")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null)

  // Fetch active signs for removal selection
  useEffect(() => {
    if (orderType === "removal" && user?.id) {
      fetchActiveSigns()
    }
  }, [orderType, user?.id])

  const fetchActiveSigns = async () => {
    if (!user?.id) return

    try {
      setLoadingSigns(true)

      // Get agent's available jobs to filter by
      const { data: agentJobs } = await supabase.from("available_jobs").select("id").eq("agent_id", user.id)

      const agentJobIds = agentJobs?.map((job) => job.id) || []

      // Get completed installation jobs for this agent's orders
      const { data: activeJobs } = await supabase
        .from("accepted_jobs")
        .select("*")
        .not("available_job_id", "is", null)
        .eq("status", "completed")
        .eq("order_type", "installation")
        .order("completed_at", { ascending: false })

      // Filter to only include this agent's jobs
      const agentActiveJobs =
        activeJobs?.filter((job) => job.available_job_id && agentJobIds.includes(job.available_job_id)) || []

      // Check for completed removal jobs to filter out removed signs
      const { data: removalJobs } = await supabase
        .from("accepted_jobs")
        .select("*")
        .eq("status", "completed")
        .eq("order_type", "removal")

      // Filter out signs that have been removed
      const stillActiveSigns = agentActiveJobs.filter((installJob) => {
        const hasRemoval = removalJobs?.some(
          (removalJob) =>
            removalJob.special_instructions?.includes(`ORIGINAL_JOB_ID:${installJob.id}`) ||
            (removalJob.property_address === installJob.property_address &&
              removalJob.sign_type === installJob.sign_type),
        )
        return !hasRemoval
      })

      setActiveSigns(stillActiveSigns)
    } catch (error) {
      console.error("Error fetching active signs:", error)
    } finally {
      setLoadingSigns(false)
    }
  }

  const handleActiveSignSelect = (signId: string) => {
    const selectedSign = activeSigns.find((sign) => sign.id === signId)
    if (selectedSign) {
                      const zipCode = extractZipCode(selectedSign.property_address)
                      setFormData((prev) => ({
                        ...prev,
                        selectedActiveSign: selectedSign,
                        propertyAddress: selectedSign.property_address,
                        coordinates: selectedSign.coordinates,
                        signType: selectedSign.sign_type.replace(" ", "_") as "for_sale" | "for_rent",
                        originalJobId: selectedSign.id,
                        specialInstructions: `${prev.specialInstructions}\nORIGINAL_JOB_ID:${selectedSign.id}`.trim(),
                        territoryZipCodes: zipCode ? [zipCode] : [],
                      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (isSubmitting) return

    // Validate required fields
    if (!formData.propertyAddress) {
      alert("Please enter a property address")
      return
    }

    if (formData.orderType === "installation" && installationMethod === "map" && !formData.coordinates) {
      alert("Please select a property location from the map")
      return
    }

    // For removal orders, coordinates are always required (from map or existing sign)
    if (formData.orderType === "removal" && !formData.coordinates) {
      alert("Please select a property location")
      return
    }

    if (!formData.signType) {
      alert("Please select a sign type")
      return
    }

    if (!formData.scheduledDate) {
      alert("Please select a preferred date")
      return
    }

    // For removal from existing signs, validate that a sign is selected
    if (formData.orderType === "removal" && removalMethod === "existing" && !formData.selectedActiveSign) {
      alert("Please select an active sign to remove")
      return
    }

    // Validate payment method selection for installation jobs
    if (formData.orderType === "installation" && !selectedPaymentMethod) {
      alert("Please select a payment method")
      return
    }

    try {
      setIsSubmitting(true)

      const submissionData = {
        ...formData,
        agentName: profile?.name || "Unknown Agent",
        agentCompany: profile?.company || "",
        estimatedTime: formData.numberOfPosts * 15 + (formData.signType === "for_rent" ? 10 : 0),
        paymentMethodId: selectedPaymentMethod,
        deadline: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
      }

      await onSubmit(submissionData)
    } catch (error) {
      console.error("Error submitting form:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  // Check if date is within 48 hours
  const isWithin48Hours = (dateString: string): boolean => {
    if (!dateString) return false
    const selectedDate = new Date(dateString)
    const now = new Date()
    const diffInHours = (selectedDate.getTime() - now.getTime()) / (1000 * 60 * 60)
    return diffInHours <= 48 && diffInHours >= 0 // Within 48 hours and not in the past
  }

  const handleDateChange = (dateValue: string) => {
    setFormData((prev) => {
      const newFormData = { ...prev, scheduledDate: dateValue }

      // Auto-select urgent if within 48 hours
      if (isWithin48Hours(dateValue)) {
        newFormData.urgency = "urgent"
      }

      return newFormData
    })
  }

  // Extract zip code from address
  const extractZipCode = (address: string): string | null => {
    // Regex to match 5-digit zip code, handles various address formats
    // Looks for 5 digits that are NOT at the beginning of the address (to avoid street numbers)
    const zipRegex = /\b(?!^\d+\b)\d{5}(?:\b|(?=\s*,\s*USA))/
    const match = address.match(zipRegex)
    return match ? match[0] : null
  }

  const handleLocationSelect = (location: { address: string; coordinates: { lat: number; lng: number } }) => {
    const zipCode = extractZipCode(location.address)
    setFormData((prev) => ({
      ...prev,
      propertyAddress: location.address,
      coordinates: location.coordinates,
      territoryZipCodes: zipCode ? [zipCode] : [],
    }))
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xl font-semibold text-gray-900">
            {formData.orderType === "installation" ? "New Sign Installation" : "Sign Removal Request"}
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onCancel}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Order Type - Read Only */}
            <div className="space-y-3">
              <Label className="text-base font-medium flex items-center">
                <FileText className="w-4 h-4 mr-2" />
                Order Type
              </Label>
              <div className="p-3 border rounded-lg bg-muted">
                <span className="font-medium text-primary">
                  {formData.orderType === "installation" ? "Sign Installation" : "Sign Removal"}
                </span>
              </div>
            </div>

            {/* Removal Method Selection (only for removals) */}
            {formData.orderType === "removal" && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Removal Method</Label>
                <RadioGroup
                  value={removalMethod}
                  onValueChange={(value) => {
                    setRemovalMethod(value as "existing" | "manual")
                    if (value === "manual") {
                      setFormData((prev) => ({
                        ...prev,
                        selectedActiveSign: null,
                        originalJobId: "",
                        propertyAddress: "",
                        coordinates: null,
                        signType: "",
                        specialInstructions: prev.specialInstructions.replace(/ORIGINAL_JOB_ID:[^\s]*\s?/, ""),
                      }))
                    }
                  }}
                  className="grid grid-cols-1 gap-3"
                >
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="existing" id="existing" />
                      <Label htmlFor="existing" className="font-medium">
                        Select from My Active Signs
                      </Label>
                    </div>
                    <span className="text-sm text-gray-500">Auto-fills details</span>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="manual" id="manual" />
                      <Label htmlFor="manual" className="font-medium">
                        Manual Entry
                      </Label>
                    </div>
                    <span className="text-sm text-gray-500">Enter details manually</span>
                  </div>
                </RadioGroup>
              </div>
            )}

            {/* Active Signs Selection (only for removal with existing method) */}
            {formData.orderType === "removal" && removalMethod === "existing" && (
              <div className="space-y-3">
                <Label className="text-base font-medium flex items-center">
                  <MapPin className="w-4 h-4 mr-2" />
                  Select Active Sign to Remove
                </Label>
                {loadingSigns ? (
                  <div className="p-3 border rounded-lg bg-muted">Loading your active signs...</div>
                ) : activeSigns.length === 0 ? (
                  <div className="p-3 border rounded-lg bg-muted">No active signs found. Use manual entry instead.</div>
                ) : (
                  <Select value={formData.selectedActiveSign?.id || ""} onValueChange={handleActiveSignSelect}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select an active sign to remove" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeSigns.map((sign) => (
                        <SelectItem key={sign.id} value={sign.id}>
                          <div className="flex items-center justify-between w-full">
                            <span>{sign.property_address}</span>
                            <span className="text-sm text-gray-500 ml-2">
                              {sign.sign_type} • Installed {new Date(sign.completed_at).toLocaleDateString()}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Installation Method Selection (only for installations) */}
            {formData.orderType === "installation" && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Installation Method</Label>
                <RadioGroup
                  value={installationMethod}
                  onValueChange={(value) => {
                    setInstallationMethod(value as "map" | "manual")
                  }}
                  className="grid grid-cols-1 gap-3"
                >
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="map" id="map" />
                      <Label htmlFor="map" className="font-medium">
                        Select from Map
                      </Label>
                    </div>
                    <span className="text-sm text-gray-500">Interactive map selection</span>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="manual" id="manual-install" />
                      <Label htmlFor="manual-install" className="font-medium">
                        Manual Entry
                      </Label>
                    </div>
                    <span className="text-sm text-gray-500">Type address manually</span>
                  </div>
                </RadioGroup>
              </div>
            )}

            {/* Property Location - Installation */}
            {formData.orderType === "installation" && installationMethod === "map" && (
              <LocationPicker
                onLocationSelect={handleLocationSelect}
                initialAddress={formData.propertyAddress}
                initialCoordinates={formData.coordinates}
              />
            )}

            {/* Manual Address Entry - Installation */}
            {formData.orderType === "installation" && installationMethod === "manual" && (
              <div className="space-y-3">
                <Label className="text-base font-medium flex items-center">
                  <MapPin className="w-4 h-4 mr-2" />
                  Property Address
                </Label>
                <Input
                  type="text"
                  value={formData.propertyAddress}
                  onChange={(e) => {
                    const newAddress = e.target.value
                    const zipCode = extractZipCode(newAddress)
                    setFormData((prev) => ({
                      ...prev,
                      propertyAddress: newAddress,
                      territoryZipCodes: zipCode ? [zipCode] : [],
                      coordinates: null, // Clear coordinates for manual entry
                      requiresGeocoding: true, // Set geocoding flag when manually entering address
                    }))
                  }}
                  placeholder="Enter complete property address (e.g., 123 Main St, City, State, ZIP)"
                  className="w-full"
                  required
                />
                {formData.territoryZipCodes.length > 0 && (
                  <div className="mt-2 flex items-center space-x-2">
                    <span className="text-sm text-gray-600">Detected ZIP Code:</span>
                    <Badge variant="outline">{formData.territoryZipCodes[0]}</Badge>
                  </div>
                )}
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-blue-800 text-sm">
                    💡 <strong>Tip:</strong> For best results, include the complete address with city, state, and ZIP
                    code. The system will automatically determine coordinates for installation planning.
                  </p>
                </div>
              </div>
            )}

            {/* Property Location Picker (removal manual entry) */}
            {formData.orderType === "removal" && removalMethod === "manual" && (
              <LocationPicker
                onLocationSelect={handleLocationSelect}
                initialAddress={formData.propertyAddress}
                initialCoordinates={formData.coordinates}
              />
            )}

            {/* Selected Sign Details (for existing sign removal) */}
            {formData.orderType === "removal" && removalMethod === "existing" && formData.selectedActiveSign && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Selected Sign Details</Label>
                <div className="p-4 border rounded-lg bg-gray-50">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-gray-600">Property Address:</span>
                      <p className="font-medium">{formData.selectedActiveSign.property_address}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Sign Type:</span>
                      <p className="font-medium">{formData.selectedActiveSign.sign_type}</p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Installed:</span>
                      <p className="font-medium">
                        {new Date(formData.selectedActiveSign.completed_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Payment Amount:</span>
                      <p className="font-medium">${formData.selectedActiveSign.payment_amount}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Sign Type Selection (manual entry or installation) */}
            {(formData.orderType === "installation" ||
              (formData.orderType === "removal" && removalMethod === "manual")) && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Sign Type</Label>
                <Select
                  value={formData.signType}
                  onValueChange={(value) =>
                    setFormData((prev) => ({ ...prev, signType: value as "for_sale" | "for_rent" }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select sign type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="for_sale">For Sale</SelectItem>
                    <SelectItem value="for_rent">For Rent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Number of Posts (only for installations) */}
            {formData.orderType === "installation" && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Number of Posts</Label>
                <RadioGroup
                  value={formData.numberOfPosts.toString()}
                  onValueChange={(value) => {
                    const newCount = Number.parseInt(value)
                    setFormData((prev) => ({
                      ...prev,
                      numberOfPosts: newCount,
                      signPlacements: prev.signPlacements.slice(0, newCount),
                    }))
                  }}
                  className="flex space-x-6"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="1" id="posts-1" />
                    <Label htmlFor="posts-1">1 Post</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="2" id="posts-2" />
                    <Label htmlFor="posts-2">2 Posts</Label>
                  </div>
                </RadioGroup>
              </div>
            )}

            {/* Scheduled Date */}
            <div className="space-y-2">
              <Label htmlFor="date" className="text-base font-medium flex items-center">
                <Calendar className="w-4 h-4 mr-2" />
                Preferred Date
              </Label>
              <Input
                id="date"
                type="date"
                value={formData.scheduledDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full"
              />
              {/* Show message if date is within 48 hours */}
              {formData.scheduledDate && isWithin48Hours(formData.scheduledDate) && (
                <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <p className="text-orange-800 text-sm font-medium">
                    ⚡ Jobs scheduled within 48 hours are automatically marked as urgent priority with premium charges.
                  </p>
                </div>
              )}
            </div>

            {/* Priority Level */}
            <div className="space-y-3">
              <Label className="text-base font-medium">Priority Level</Label>
              <RadioGroup
                value={formData.urgency}
                onValueChange={(value) => {
                  // Prevent changing from urgent if within 48 hours
                  if (isWithin48Hours(formData.scheduledDate) && value === "normal") {
                    return // Don't allow change to normal for urgent dates
                  }
                  handleInputChange("urgency", value)
                }}
                className="grid grid-cols-1 gap-3"
              >
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="urgent" id="urgent" />
                    <Label htmlFor="urgent" className="text-red-600 font-medium">
                      Urgent Priority
                    </Label>
                  </div>
                  <div className="text-right">
                    {loadingRates ? (
                      <span className="text-sm text-gray-500">Loading...</span>
                    ) : (
                       <span className="text-sm text-red-600 font-semibold">
                         ${formData.orderType === "installation" 
                           ? rates.installation_rate + rates.urgent_installation_rate 
                           : rates.removal_rate + rates.urgent_removal_rate}
                       </span>
                    )}
                  </div>
                </div>
                <div
                  className={`flex items-center justify-between p-3 border rounded-lg ${
                    isWithin48Hours(formData.scheduledDate) ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="normal" id="normal" disabled={isWithin48Hours(formData.scheduledDate)} />
                    <Label
                      htmlFor="normal"
                      className={`font-medium ${isWithin48Hours(formData.scheduledDate) ? "text-gray-400" : ""}`}
                    >
                      Normal Priority
                    </Label>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-sm ${isWithin48Hours(formData.scheduledDate) ? "text-gray-400" : "text-gray-500"}`}
                    >
                       {isWithin48Hours(formData.scheduledDate) ? "Not available for urgent dates" : loadingRates ? "Loading..." : `$${formData.orderType === "installation" ? rates.installation_rate : rates.removal_rate}`}
                    </span>
                  </div>
                </div>
              </RadioGroup>
            </div>

            {/* Riders (only for installations) - Premium Feature */}
            {formData.orderType === "installation" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Label className="text-base font-medium">
                    Riders <span className="text-sm text-muted-foreground">(Optional)</span>
                  </Label>
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    Premium Feature
                  </Badge>
                  {profile?.role === "agent" && profile?.tier !== "premium" && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">
                            Subscribe to premium to add custom riders to your signs. Go to Profile → Subscription to
                            upgrade for just $5/month.
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>

                {profile?.role === "agent" && profile?.tier === "premium" ? (
                  <RiderDropdown
                    riders={formData.riders}
                    onRidersChange={(riders) => setFormData((prev) => ({ ...prev, riders }))}
                    maxRiders={3}
                  />
                ) : (
                  <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
                    <div className="text-center space-y-3">
                      <Crown className="w-8 h-8 text-gray-400 mx-auto" />
                      <div className="space-y-1">
                        <p className="font-medium text-gray-600">Premium Feature Required</p>
                        <p className="text-sm text-gray-500">Subscribe to premium to add custom riders to your signs</p>
                      </div>
                      <div className="text-xs text-gray-400">
                        Upgrade to premium for just $5/month in your profile settings
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sign Placement (only for installations) */}
            {formData.orderType === "installation" && (
              <PropertyLayoutSelector
                onLocationSelect={(positions) => setFormData((prev) => ({ ...prev, signPlacements: positions }))}
                selectedPositions={formData.signPlacements}
                maxPosts={formData.numberOfPosts}
              />
            )}

            {/* Special Instructions */}
            <div className="space-y-2">
              <Label htmlFor="instructions" className="text-base font-medium">
                Special Instructions
              </Label>
              <Textarea
                id="instructions"
                value={formData.specialInstructions}
                onChange={(e) => handleInputChange("specialInstructions", e.target.value)}
                placeholder="Any special requirements, access instructions, or notes..."
                rows={3}
                className="w-full"
              />
            </div>

            {/* Payment Method Selection (only for installation jobs) */}
            {formData.orderType === "installation" && (
              <div className="space-y-3">
                <Label className="text-base font-medium flex items-center">
                  <CreditCard className="w-4 h-4 mr-2" />
                  Payment Method
                </Label>
                <div className="p-4 border rounded-lg bg-gray-50">
                  <div className="mb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Total Amount:</span>
                      <span className="text-lg font-bold text-primary">
                        ${loadingRates ? "..." : (formData.urgency === "urgent" 
                          ? rates.installation_rate + rates.urgent_installation_rate 
                          : rates.installation_rate)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      Payment will be charged upon job submission
                    </p>
                  </div>
                  
                  {user?.id && (
                    <CardsPaymentMethods 
                      userId={user.id}
                      onCardSelect={setSelectedPaymentMethod}
                      selectedCard={selectedPaymentMethod}
                      showSelection={true}
                    />
                  )}
                </div>
                
                {!selectedPaymentMethod && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-yellow-800 text-sm">
                      ⚠️ Please select a payment method to continue
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Form Actions */}
            <div className="flex space-x-3 pt-4">
              <Button
                type="submit"
                disabled={isSubmitting || (formData.orderType === "installation" && !selectedPaymentMethod)}
                className="flex-1 bg-gradient-to-r from-orange-400 to-red-500 hover:from-orange-500 hover:to-red-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting
                  ? "Processing Payment..."
                  : `Submit ${formData.orderType === "installation" ? "Installation" : "Removal"} Request`}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSubmitting}
                className="flex-1 border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed bg-transparent"
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export default SignOrderForm
