"use client";

import React, { useState, useEffect } from "react";
import { PageLayout } from "@/components/layout/page-layout";
import { ModernCard } from "@/components/ui/modern-card";
import { PillButton } from "@/components/ui/pill-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion } from "framer-motion";
import {
  MapPin,
  Building,
  ListChecks,
  Navigation,
  ImageIcon,
  Upload,
  X,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import bpi from "@/lib/bpi";
import api from "@/lib/api";

// 👇 UPDATED INTERFACE
interface SurveyPhoto {
  file: File | null;
  title: string;
  description: string;
}

interface SurveyForm {
  Power_Available: boolean;
  Network_Available: boolean;
  site_condition: string;
  GPS_Latitude: string;
  GPS_Longitude: string;
  Remarks: string;
  survey_date: dayjs.Dayjs;
  airtel_signal: number;
  jio_signal: number;
  survey_photo: SurveyPhoto[]; // 👈 CHANGED FROM 'photos'
}

// 👇 NEW PHOTO ENTRY COMPONENT
const PhotoEntry = ({
  index,
  photo,
  onChange,
  onFileChange,
  onRemove,
}: {
  index: number;
  photo: SurveyPhoto;
  onChange: (field: keyof SurveyPhoto, value: string) => void;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
}) => {
  return (
    <div className="border rounded-xl p-4 bg-gray-50 space-y-3">
      <div className="flex justify-between items-start">
        <h4 className="font-medium text-gray-800">Photo {index + 1}</h4>
        {index > 0 && (
          <button
            type="button"
            onClick={onRemove}
            className="text-red-500 hover:text-red-700"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Title */}
      <div>
        <Label className="text-sm font-medium text-gray-700">Title *</Label>
        <Input
          value={photo.title}
          onChange={(e) => onChange("title", e.target.value)}
          placeholder="e.g., Front view of booth"
          className="mt-1 h-10 bg-white/80 backdrop-blur-sm border-white/30 rounded-xl"
        />
      </div>

      {/* Description */}
      <div>
        <Label className="text-sm font-medium text-gray-700">Description</Label>
        <Input
          value={photo.description}
          onChange={(e) => onChange("description", e.target.value)}
          placeholder="Optional details about this photo"
          className="mt-1 h-10 bg-white/80 backdrop-blur-sm border-white/30 rounded-xl"
        />
      </div>

      {/* File Upload */}
      <div>
        <Label className="text-sm font-medium text-gray-700">Image *</Label>
        <div className="mt-1 flex items-center space-x-3">
          <label
            htmlFor={`photo-upload-${index}`}
            className="inline-flex items-center px-3 py-2 bg-gradient-to-r from-amber-400 to-yellow-500 text-white text-sm font-medium rounded-lg cursor-pointer hover:from-amber-500 hover:to-yellow-600 transition-colors"
          >
            <Upload className="w-4 h-4 mr-1" />
            {photo.file ? "Change Image" : "Choose Image"}
          </label>
          <Input
            id={`photo-upload-${index}`}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              onFileChange(file);
            }}
          />
          {photo.file && (
            <span className="text-sm text-gray-600 truncate max-w-xs">
              {photo.file.name}
            </span>
          )}
        </div>
      </div>

      {/* Preview */}
      {photo.file && (
        <div className="mt-2">
          <img
            src={URL.createObjectURL(photo.file)}
            alt={`preview-${index}`}
            className="w-full h-32 object-cover rounded-lg border"
          />
        </div>
      )}
    </div>
  );
};

export default function CreateSurveyPage() {
  const router = useRouter();
  const { toast } = useToast();

  // Location hierarchy
  const [districts, setDistricts] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [assemblies, setAssemblies] = useState<
    { id: string; name: string; district: string }[]
  >([]);
  const [booths, setBooths] = useState<
    { id: string; documentId: string; PS_Name: string; PS_No: string }[]
  >([]);
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedAssembly, setSelectedAssembly] = useState("");
  const [selectedBooth, setSelectedBooth] = useState("");
  const [existingSurvey, setExistingSurvey] = useState<any>(null);
  const [checkingSurvey, setCheckingSurvey] = useState(false);

  // GPS & Form
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [gpsStatus, setGpsStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [isRefreshingGPS, setIsRefreshingGPS] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [user, setUser] = useState<any>(null);

  // 👇 UPDATED INITIAL STATE
  const [surveyForm, setSurveyForm] = useState<SurveyForm>({
    Power_Available: false,
    Network_Available: false,
    site_condition: "Good",
    GPS_Latitude: "",
    GPS_Longitude: "",
    Remarks: "",
    survey_date: dayjs(),
    airtel_signal: 0,
    jio_signal: 0,
    survey_photo: [{ file: null, title: "", description: "" }], // Start with one entry
  });

  // Fetch user
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const res = await api.get("/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch (err) {
        console.error("User fetch error:", err);
        toast({
          variant: "destructive",
          title: "Auth Error",
          description: "Please log in again.",
        });
        router.push("/login");
      }
    };
    fetchUser();
  }, []);

  // Fetch districts on mount
  useEffect(() => {
    const fetchDistricts = async () => {
      try {
        const res = await bpi.get("/districts?sort=district_name:asc");
        setDistricts(
          res.data.data.map((d: any) => ({
            id: d.id.toString(),
            name: d.district_name || d.name,
          })),
        );
      } catch (err) {
        console.error("District fetch error:", err);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load districts.",
        });
      }
    };
    fetchDistricts();
  }, []);

  // Fetch assemblies when district changes
  useEffect(() => {
    if (!selectedDistrict) return;
    const fetchAssemblies = async () => {
      try {
        const res = await bpi.get(
          `/assemblies?filters[district][id][$eq]=${selectedDistrict}&populate=district&sort=Assembly_Name:asc`,
        );
        setAssemblies(
          res.data.data.map((a: any) => ({
            id: a.id.toString(),
            name: a.Assembly_Name,
            district: a.district?.id?.toString() || "",
          })),
        );
        setBooths([]);
        setSelectedAssembly("");
        setSelectedBooth("");
      } catch (err) {
        console.error("Assembly fetch error:", err);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load assemblies.",
        });
      }
    };
    fetchAssemblies();
  }, [selectedDistrict]);

  useEffect(() => {
    if (selectedBooth) {
      checkExistingSurvey(selectedBooth);
    } else {
      setExistingSurvey(null);
    }
  }, [selectedBooth]);

  // Fetch booths when assembly changes
  useEffect(() => {
    if (!selectedAssembly) return;
    const fetchBooths = async () => {
      try {
        const res = await bpi.get(
          `/locations?filters[assembly][id][$eq]=${selectedAssembly}&populate=assembly&sort=PS_Name:asc`,
        );
        setBooths(
          res.data.data.map((b: any) => ({
            id: b.id.toString(),
            documentId: b.documentId,
            PS_Name: b.PS_Name,
            PS_No: b.PS_No,
          })),
        );
        setSelectedBooth("");
      } catch (err) {
        console.error("Booth fetch error:", err);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load booth locations.",
        });
      }
    };
    fetchBooths();
  }, [selectedAssembly]);

  const checkExistingSurvey = async (boothId: string) => {
    if (!boothId) return;

    setCheckingSurvey(true);
    try {
      const res = await bpi.get(
        `/surveys?filters[booth][documentId][$eq]=${encodeURIComponent(boothId)}&pagination[pageSize]=1`,
      );

      if (res.data.data.length > 0) {
        setExistingSurvey(res.data.data[0]);
        toast({
          variant: "destructive",
          title: "Survey Already Exists",
          description: `A survey was already submitted for this booth on ${new Date(res.data.data[0].survey_date).toLocaleDateString()}.`,
        });
      } else {
        setExistingSurvey(null);
      }
    } catch (err) {
      console.error("Error checking existing survey:", err);
      toast({
        variant: "destructive",
        title: "Check Failed",
        description: "Could not verify if a survey already exists.",
      });
    } finally {
      setCheckingSurvey(false);
    }
  };

  // GPS Handling
  const getGPSLocation = () => {
    setIsRefreshingGPS(true);
    setGpsStatus("loading");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setGpsStatus("success");
          setIsRefreshingGPS(false);
          setSurveyForm({
            ...surveyForm,
            GPS_Latitude: pos.coords.latitude.toFixed(6),
            GPS_Longitude: pos.coords.longitude.toFixed(6),
          });
          toast({
            variant: "success",
            title: "GPS Updated",
            description: "Location captured successfully.",
          });
        },
        () => {
          setGpsStatus("error");
          setIsRefreshingGPS(false);
          toast({
            variant: "destructive",
            title: "GPS Error",
            description: "Unable to get location.",
          });
        },
        { enableHighAccuracy: true, timeout: 10000 },
      );
    } else {
      setGpsStatus("error");
      setIsRefreshingGPS(false);
      toast({
        variant: "destructive",
        title: "Unsupported",
        description: "GPS not supported by browser.",
      });
    }
  };

  useEffect(() => {
    getGPSLocation();
  }, []);

  // 👇 UPDATED PHOTO HANDLERS
  const addPhotoEntry = () => {
    setSurveyForm({
      ...surveyForm,
      survey_photo: [
        ...surveyForm.survey_photo,
        { file: null, title: "", description: "" },
      ],
    });
  };

  const updatePhotoField = (
    index: number,
    field: keyof SurveyPhoto,
    value: string | File | null,
  ) => {
    const updatedPhotos = [...surveyForm.survey_photo];
    updatedPhotos[index] = { ...updatedPhotos[index], [field]: value };
    setSurveyForm({ ...surveyForm, survey_photo: updatedPhotos });
  };

  const removePhotoEntry = (index: number) => {
    if (surveyForm.survey_photo.length <= 1) return;
    const updatedPhotos = surveyForm.survey_photo.filter((_, i) => i !== index);
    setSurveyForm({ ...surveyForm, survey_photo: updatedPhotos });
  };

  // Signal strength handlers
  const setSignalStrength = (provider: "airtel" | "jio", level: number) => {
    setSurveyForm({ ...surveyForm, [`${provider}_signal`]: level });
  };

  // Submit
  const handleSubmit = async () => {
    if (existingSurvey) {
      toast({
        variant: "destructive",
        title: "Duplicate Survey Not Allowed",
        description:
          "A survey has already been raised for this booth location.",
      });
      return;
    }
    if (!selectedBooth) {
      toast({
        variant: "destructive",
        title: "Validation Error",
        description: "Please select a booth location.",
      });
      return;
    }
    if (!user?.documentId) {
      toast({
        variant: "destructive",
        title: "Auth Error",
        description: "User not authenticated.",
      });
      return;
    }

    // Validate photo entries
    const validPhotos = surveyForm.survey_photo.filter(
      (p) => p.file && p.title.trim(),
    );
    if (validPhotos.length === 0) {
      toast({
        variant: "destructive",
        title: "Photo Validation Error",
        description: "At least one photo with a title is required.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Upload photos
      const formData = new FormData();
      validPhotos.forEach((p) => formData.append("files", p.file!));

      let photoIds: number[] = [];
      if (validPhotos.length > 0) {
        const uploadRes = await bpi.post("/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        photoIds = uploadRes.data.map((img: any) => img.id);
      }

      // Map to Strapi component format
      const surveyPhotosPayload = validPhotos.map((p, i) => ({
        title: p.title,
        description: p.description,
        image: photoIds[i],
      }));

      // Submit survey
      await api.post("/surveys", {
        data: {
          booth: selectedBooth,
          Power_Available: surveyForm.Power_Available,
          Network_Available: surveyForm.Network_Available,
          site_condition: surveyForm.site_condition,
          GPS_Latitude: parseFloat(surveyForm.GPS_Latitude) || null,
          GPS_Longitude: parseFloat(surveyForm.GPS_Longitude) || null,
          survey_date: surveyForm.survey_date.toISOString(),
          Remarks: surveyForm.Remarks,
          raised_by: user.documentId,
          survey_photo: surveyPhotosPayload, // 👈 MATCHES STRAPI COMPONENT NAME
          airtel_signal: surveyForm.airtel_signal,
          jio_signal: surveyForm.jio_signal,
          state: "Raised",
        },
      });

      toast({
        variant: "success",
        title: "Survey Created!",
        description: "Survey submitted successfully.",
      });
      router.push(`/locations/${selectedBooth}`);
    } catch (err) {
      console.error("Submit error:", err);
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description: "Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageLayout>
      <div className="flex h-screen">
        <div className="flex-1 flex flex-col overflow-hidden">
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto">
              <div className="space-y-8">
                {/* GPS Status Card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  <ModernCard>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div
                          className={`p-3 rounded-2xl ${
                            gpsStatus === "success"
                              ? "bg-gradient-to-br from-green-400 to-emerald-500"
                              : gpsStatus === "error"
                                ? "bg-gradient-to-br from-red-400 to-red-500"
                                : "bg-gradient-to-br from-amber-400 to-yellow-500"
                          }`}
                        >
                          <Navigation className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">
                            GPS Location Status
                          </h3>
                          <p className="text-sm text-gray-600">
                            {gpsStatus === "success" && location
                              ? `Lat: ${location.lat.toFixed(6)}, Lng: ${location.lng.toFixed(6)}`
                              : gpsStatus === "error"
                                ? "Unable to get location"
                                : "Getting location..."}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div
                          className={`px-3 py-1 rounded-full text-sm font-medium ${
                            gpsStatus === "success"
                              ? "bg-green-100 text-green-800"
                              : gpsStatus === "error"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {gpsStatus === "success"
                            ? "Connected"
                            : gpsStatus === "error"
                              ? "Offline"
                              : "Connecting..."}
                        </div>
                        <PillButton
                          variant="secondary"
                          size="sm"
                          type="button"
                          onClick={getGPSLocation}
                        >
                          <RefreshCw
                            className={`w-4 h-4 ${isRefreshingGPS ? "animate-spin" : ""}`}
                          />
                        </PillButton>
                      </div>
                    </div>
                  </ModernCard>
                </motion.div>

                {/* Location Hierarchy Selection */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1 }}
                >
                  <ModernCard>
                    <div className="flex items-center space-x-3 mb-6">
                      <div className="p-2 bg-gradient-to-br from-blue-400 to-blue-600 rounded-2xl">
                        <MapPin className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">
                          Select Location
                        </h3>
                        <p className="text-gray-600">
                          Choose district, assembly, and booth for this survey
                        </p>
                      </div>
                    </div>

                    {selectedBooth && (
                      <div className="mt-4 p-3 bg-blue-50 rounded-xl">
                        <p className="text-sm text-blue-800 font-medium">
                          Selected:{" "}
                          {
                            districts.find((d) => d.id === selectedDistrict)
                              ?.name
                          }{" "}
                          →{" "}
                          {
                            assemblies.find((a) => a.id === selectedAssembly)
                              ?.name
                          }{" "}
                          →{" "}
                          {
                            booths.find((b) => b.documentId === selectedBooth)
                              ?.PS_Name
                          }
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {/* District */}
                      <div className="space-y-2">
                        <Label
                          htmlFor="district"
                          className="text-sm font-medium text-gray-700"
                        >
                          District *
                        </Label>
                        <Select
                          value={selectedDistrict}
                          onValueChange={setSelectedDistrict}
                        >
                          <SelectTrigger className="h-12 bg-white/80 backdrop-blur-sm border-white/30 rounded-2xl">
                            <SelectValue placeholder="Select District" />
                          </SelectTrigger>
                          <SelectContent>
                            {districts.map((dist) => (
                              <SelectItem key={dist.id} value={dist.id}>
                                {dist.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Assembly */}
                      <div className="space-y-2">
                        <Label
                          htmlFor="assembly"
                          className="text-sm font-medium text-gray-700"
                        >
                          Assembly (LAC) *
                        </Label>
                        <Select
                          value={selectedAssembly}
                          onValueChange={setSelectedAssembly}
                          disabled={!selectedDistrict}
                        >
                          <SelectTrigger className="h-12 bg-white/80 backdrop-blur-sm border-white/30 rounded-2xl">
                            <SelectValue
                              placeholder={
                                selectedDistrict
                                  ? "Select Assembly"
                                  : "Select district first"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {assemblies.map((asm) => (
                              <SelectItem key={asm.id} value={asm.id}>
                                {asm.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Booth */}
                      <div className="space-y-2">
                        <Label
                          htmlFor="booth"
                          className="text-sm font-medium text-gray-700"
                        >
                          Booth Location *
                        </Label>
                        <Select
                          value={selectedBooth}
                          onValueChange={setSelectedBooth}
                          disabled={!selectedAssembly}
                        >
                          <SelectTrigger className="h-12 bg-white/80 backdrop-blur-sm border-white/30 rounded-2xl">
                            <SelectValue
                              placeholder={
                                selectedAssembly
                                  ? "Select Booth"
                                  : "Select assembly first"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {booths.map((booth) => (
                              <SelectItem
                                key={booth.documentId}
                                value={booth.documentId}
                              >
                                {booth.PS_Name} (PS No: {booth.PS_No})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </ModernCard>
                </motion.div>

                {/* Survey Details (Only show when booth selected) */}
                {selectedBooth && (
                  <>
                    {/* Survey Form */}
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <ModernCard>
                        <div className="flex items-center space-x-3 mb-6">
                          <div className="p-2 bg-gradient-to-br from-purple-400 to-purple-600 rounded-2xl">
                            <ListChecks className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-gray-900">
                              Survey Details
                            </h3>
                            <p className="text-gray-600">
                              Site conditions and requirements
                            </p>
                          </div>
                        </div>

                        <div className="space-y-6">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-gray-700">
                              Power Available
                            </span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={surveyForm.Power_Available}
                                onChange={(e) =>
                                  setSurveyForm({
                                    ...surveyForm,
                                    Power_Available: e.target.checked,
                                  })
                                }
                              />
                              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                          </div>

                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-gray-700">
                              Network Available
                            </span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={surveyForm.Network_Available}
                                onChange={(e) =>
                                  setSurveyForm({
                                    ...surveyForm,
                                    Network_Available: e.target.checked,
                                  })
                                }
                              />
                              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                          </div>

                          <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700">
                              Site Condition
                            </Label>
                            <Select
                              value={surveyForm.site_condition}
                              onValueChange={(val) =>
                                setSurveyForm({
                                  ...surveyForm,
                                  site_condition: val,
                                })
                              }
                            >
                              <SelectTrigger className="h-10 bg-white/80 backdrop-blur-sm border-white/30 rounded-xl">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Good">Good</SelectItem>
                                <SelectItem value="Average">Average</SelectItem>
                                <SelectItem value="Poor">Poor</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          {/* Signal Strength */}
                          <div>
                            <Label className="block text-sm font-medium text-gray-700 mb-2">
                              📶 Mobile Network Signal Strength
                            </Label>
                            <div className="space-y-3">
                              {(["Airtel", "Jio"] as const).map((provider) => (
                                <div
                                  key={provider}
                                  className="flex items-center justify-between border rounded-md px-3 py-2"
                                >
                                  <span className="font-medium text-gray-700">
                                    {provider}
                                  </span>
                                  <div className="flex space-x-1">
                                    {[1, 2, 3, 4, 5].map((level) => (
                                      <div
                                        key={level}
                                        onClick={() =>
                                          setSignalStrength(
                                            provider.toLowerCase() as any,
                                            level,
                                          )
                                        }
                                        className={`w-4 h-4 cursor-pointer rounded-sm ${
                                          level <=
                                          surveyForm[
                                            `${provider.toLowerCase()}_signal` as keyof typeof surveyForm
                                          ]
                                            ? "bg-green-500"
                                            : "bg-gray-300"
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* GPS Inputs */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-gray-700">
                                GPS Latitude
                              </Label>
                              <Input
                                type="text"
                                value={surveyForm.GPS_Latitude}
                                onChange={(e) =>
                                  setSurveyForm({
                                    ...surveyForm,
                                    GPS_Latitude: e.target.value,
                                  })
                                }
                                className="h-10 bg-white/80 backdrop-blur-sm border-white/30 rounded-xl"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-gray-700">
                                GPS Longitude
                              </Label>
                              <Input
                                type="text"
                                value={surveyForm.GPS_Longitude}
                                onChange={(e) =>
                                  setSurveyForm({
                                    ...surveyForm,
                                    GPS_Longitude: e.target.value,
                                  })
                                }
                                className="h-10 bg-white/80 backdrop-blur-sm border-white/30 rounded-xl"
                              />
                            </div>
                          </div>

                          {location && (
                            <div className="p-3 bg-blue-50 rounded-xl">
                              <PillButton
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setSurveyForm({
                                    ...surveyForm,
                                    GPS_Latitude: location.lat.toFixed(6),
                                    GPS_Longitude: location.lng.toFixed(6),
                                  })
                                }
                              >
                                Use Current GPS Location
                              </PillButton>
                            </div>
                          )}

                          <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-700">
                              Remarks
                            </Label>
                            <Input
                              value={surveyForm.Remarks}
                              onChange={(e) =>
                                setSurveyForm({
                                  ...surveyForm,
                                  Remarks: e.target.value,
                                })
                              }
                              placeholder="Enter any additional remarks"
                              className="h-12 bg-white/80 backdrop-blur-sm border-white/30 rounded-2xl"
                            />
                          </div>
                        </div>
                      </ModernCard>
                    </motion.div>

                    {/* 👇 UPDATED PHOTO DOCUMENTATION SECTION */}
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                    >
                      <ModernCard>
                        <div className="flex items-center space-x-3 mb-6">
                          <div className="p-2 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl">
                            <ImageIcon className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-gray-900">
                              Photo Documentation
                            </h3>
                            <p className="text-gray-600">
                              Add titled photos with descriptions for
                              verification
                            </p>
                          </div>
                        </div>

                        <div className="space-y-4">
                          {surveyForm.survey_photo.map((photo, index) => (
                            <PhotoEntry
                              key={index}
                              index={index}
                              photo={photo}
                              onChange={(field, value) =>
                                updatePhotoField(index, field, value)
                              }
                              onFileChange={(file) =>
                                updatePhotoField(index, "file", file)
                              }
                              onRemove={() => removePhotoEntry(index)}
                            />
                          ))}

                          <PillButton
                            variant="secondary"
                            size="sm"
                            type="button" // 👈 THIS FIXES IT
                            onClick={addPhotoEntry}
                            className="mt-2"
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add Another Photo
                          </PillButton>
                        </div>
                      </ModernCard>
                    </motion.div>
                  </>
                )}

                {existingSurvey && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg"
                  >
                    <p className="text-sm text-red-700 font-medium">
                      ⚠️ A survey already exists for this booth. Duplicate
                      submissions are not allowed.
                    </p>
                  </motion.div>
                )}

                {/* Action Buttons */}
                {selectedBooth && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                    className="flex justify-end gap-4"
                  >
                    <PillButton
                      variant="primary"
                      size="lg"
                      type="button" // 👈 IMPORTANT
                      onClick={handleSubmit}
                      disabled={isSubmitting || !!existingSurvey}
                    >
                      {isSubmitting
                        ? "Submitting..."
                        : existingSurvey
                          ? "Survey Already Exists"
                          : "Submit Survey"}
                    </PillButton>
                  </motion.div>
                )}
              </div>
            </div>
          </main>
        </div>
      </div>
    </PageLayout>
  );
}
