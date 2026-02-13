"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Table as TableIcon,
  Grid,
  UserPlus,
  Eye,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Select, Modal, message, Switch } from "antd";
import api from "@/lib/api";
import SurveyModal from "@/components/survey/Surveymodal";
import CreateCoordinatorModal from "@/components/coordinator/Createcoordinator";

interface Location {
  id: number;
  documentId: string;
  PS_Name: string;
  PS_No: string;
  Survey_Status: string | null;
  // Populated survey relation (one-to-one)
  survey?: {
    documentId?: string;
    site_condition?: string | null;
    survey_date?: string | null;
    state?: string | null;
  } | null;
  assembly: {
    documentId: string;
    Assembly_Name: string;
    district?: {
      documentId: string;
      district_name: string;
    };
  } | null;
  booth_coordinator?: {
    documentId: string;
    email?: string;
    username?: string;
  } | null;
}

export default function BoothLocationsPage() {
  const router = useRouter();
  const { toast } = useToast();

  // States
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [selectedDistrict, setSelectedDistrict] = useState<
    string | undefined
  >();
  const [selectedAssembly, setSelectedAssembly] = useState<
    string | undefined
  >();

  const [sortOrder, setSortOrder] = useState<"latest" | "ps_asc" | "ps_desc">(
    "latest",
  );

  const [surveyBoothId, setSurveyBoothId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const pageSize = 10;

  // Coordinator assignment modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    null,
  );
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([]);
  const [coordinators, setCoordinators] = useState<any[]>([]);
  const [assigning, setAssigning] = useState(false);
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState<
    string | null
  >(null);

  const [surveyStatusFilter, setSurveyStatusFilter] = useState<
    "all" | "Raised" | "Completed"
  >("all");

  // KPI counts
  const [raisedCount, setRaisedCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  // Fetch logged-in user to get created coordinators

  // const fetchCoordinators = async () => {
  //   try {
  //     // Get current user (to exclude self from the list)
  //     const userRes = await api.get("/users/me");
  //     const meDoc = userRes.data?.documentId;
  //     setUserId(meDoc);
  //     setUser(userRes.data);

  //     // Fetch all users with role and profile populated (server-side filtering by role type is flaky across environments)
  //     const res = await api.get("/users", {
  //       params: {
  //         "populate[role]": true,
  //         "populate[profile]": true,
  //         "pagination[pageSize]": 200,
  //       },
  //     });

  //     const users = res.data?.data || [];

  //     // Filter locally for role name/type matching Booth coordinator
  //     const boothUsers = users.filter((u: any) => {
  //       const roleName = u?.role?.name || "";
  //       const roleType = u?.role?.type || "";
  //       return (
  //         roleName.toLowerCase() === "booth coordinator" ||
  //         roleType.toLowerCase() === "booth_coordinator"
  //       );
  //     });

  //     // Optionally exclude the current logged-in user
  //     const boothCoordinators = boothUsers.filter(
  //       (u: any) => u.documentId !== meDoc,
  //     );

  //     // Map into a consistent shape (profile info if available)
  //     const mapped = boothCoordinators.map((u: any) => ({
  //       id: u.id,
  //       documentId: u.documentId,
  //       email: u.email,
  //       username: u.username,
  //       Full_Name: u.profile?.Full_Name || u.username || u.email,
  //       Phone_Number: u.profile?.Phone_Number || null,
  //       profileId: u.profile?.id || null,
  //     }));

  //     // If none found via /users, try /app-users linked to plugin users (fallback)
  //     if (!mapped || mapped.length === 0) {
  //       try {
  //         const appRes = await api.get("/app-users", {
  //           params: {
  //             populate: "*",
  //             "filters[user][role][name][$eq]": "Booth coordinator",
  //             "pagination[pageSize]": 200,
  //           },
  //         });
  //         const appUsers = appRes.data?.data || [];
  //         const mappedFallback = appUsers.map((a: any) => ({
  //           id: a.id,
  //           documentId: a.documentId,
  //           email: a.email,
  //           username: a.email,
  //           Full_Name: a.Full_Name || a.email,
  //           Phone_Number: a.Phone_Number || null,
  //         }));

  //         setCoordinators(mappedFallback);
  //         return;
  //       } catch (err) {
  //         // ignore fallback error and continue
  //         console.warn("Fallback /app-users fetch failed", err);
  //       }
  //     }

  //     setCoordinators(mapped);
  //   } catch (err) {
  //     console.error("Failed to fetch booth coordinators", err);
  //   }
  // };

  const fetchCoordinators = async () => {
    try {
      // 1️⃣ Logged-in user
      const meRes = await api.get("/users/me");
      const meDocId = meRes.data?.documentId;
      setUserId(meDocId);

      if (!meDocId) return;

      // 2️⃣ App-users CREATED BY this user
      const appRes = await api.get("/app-users", {
        params: {
          "filters[createdby][documentId][$eq]": meDocId,

          // ✅ populate linked users-permissions user
          "populate[user][populate][role]": true,
          "populate[user][populate][profile]": true,

          // optional fields
          "populate[user][fields][0]": "email",
          "populate[user][fields][1]": "username",

          "pagination[pageSize]": 200,
        },
      });

      const appUsers = appRes.data?.data || [];

      // 3️⃣ Only booth coordinators
      const boothCoordinators = appUsers.filter(
        (a: any) => a.user?.role?.type === "booth_coordinator",
      );

      // 4️⃣ Normalize
      const mapped = boothCoordinators.map((a: any) => ({
        documentId: a.user.documentId, // users-permissions user
        email: a.user.email,
        username: a.user.username,
        Full_Name: a.user.profile?.Full_Name || a.Full_Name || a.user.username,
        Phone_Number: a.user.profile?.Phone_Number || null,
        profileId: a.id, // app-user id
      }));

      setCoordinators(mapped);
    } catch (err) {
      console.error("Failed to fetch coordinators", err);
      message.error("Failed to load coordinators");
    }
  };

  // Fetch locations with all required relations - FIXED POPULATE SYNTAX
  const fetchLocations = async (page = 1) => {
    setLoading(true);
    try {
      const params: any = {
        "pagination[page]": page,
        "pagination[pageSize]": pageSize,

        // ✅ Explicitly populate ONLY required fields
        "populate[booth_coordinator][fields][0]": "documentId",
        "populate[booth_coordinator][fields][1]": "email",
        "populate[booth_coordinator][fields][2]": "username",

        "populate[assembly][fields][0]": "documentId",
        "populate[assembly][fields][1]": "Assembly_Name",
        "populate[assembly][populate][district][fields][0]": "documentId",
        "populate[assembly][populate][district][fields][1]": "district_name",
        // include survey relation (site_condition + date)
        "populate[survey][fields][0]": "documentId",
        "populate[survey][fields][1]": "site_condition",
        "populate[survey][fields][2]": "survey_date",
        "populate[survey][fields][3]": "state",

        // sort: "PS_No:asc",
      };

      // Apply filters
      if (selectedDistrict) {
        params["filters[assembly][district][documentId][$eq]"] =
          selectedDistrict;
      }
      if (selectedAssembly) {
        params["filters[assembly][documentId][$eq]"] = selectedAssembly;
      }

      // ✅ Survey status filter (server-side)
      if (surveyStatusFilter !== "all") {
        params["filters[survey][state][$eq]"] = surveyStatusFilter;
      }

      // ✅ Sorting
      if (sortOrder === "latest") {
        params["sort"] = "updatedAt:desc";
      } else if (sortOrder === "ps_asc") {
        params["sort"] = "PS_No:asc";
      } else if (sortOrder === "ps_desc") {
        params["sort"] = "PS_No:desc";
      }

      const res = await api.get("/locations", { params });

      setLocations(res.data.data || []);
      const meta = res.data.meta.pagination;
      setTotalPages(meta.pageCount);
      setTotalItems(meta.total);
      setCurrentPage(meta.page);
    } catch (err: any) {
      console.error("Failed to fetch locations", err);
      const errorMsg =
        err.response?.data?.error?.message || "Could not load booth locations";
      toast({
        variant: "destructive",
        title: "Error",
        description: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  // Districts and Assemblies for filters
  const [districts, setDistricts] = useState<any[]>([]);
  const [assemblies, setAssemblies] = useState<any[]>([]);

  useEffect(() => {
    // Fetch districts
    api
      .get(
        "/districts?fields[0]=district_name&fields[1]=documentId&pagination[pageSize]=100",
      )
      .then((res) => setDistricts(res.data.data))
      .catch((err) => {
        console.error("Failed to fetch districts", err);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load districts",
        });
      });
  }, []);

  useEffect(() => {
    if (!selectedDistrict) {
      setAssemblies([]);
      setSelectedAssembly(undefined);
      return;
    }

    api
      .get("/assemblies", {
        params: {
          "filters[district][documentId][$eq]": selectedDistrict,
          "fields[0]": "Assembly_Name",
          "fields[1]": "documentId",
          "pagination[pageSize]": 100,
        },
      })
      .then((res) => setAssemblies(res.data.data))
      .catch((err) => {
        console.error("Failed to fetch assemblies", err);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to load assemblies",
        });
      });
  }, [selectedDistrict]);

  // Initial load — fetch current user and their district first, then load coordinators. Locations will load when `selectedDistrict` is set.
  useEffect(() => {
    const init = async () => {
      try {
        const userRes = await api.get("/users/me?populate=* ");
        const meDoc = userRes.data?.documentId;

        if (meDoc) {
          // Find district(s) where the current user is district_coordinator
          const distRes = await api.get("/districts", {
            params: {
              "filters[district_coordinator][documentId][$eq]": meDoc,
              "populate[assemblies]": true,
              "pagination[pageSize]": 50,
            },
          });

          const districtsData = distRes.data?.data || [];
          if (districtsData.length > 0) {
            setDistricts(districtsData);
            // auto-select the first (most installs will have one)
            const myDistrict = districtsData[0];
            setSelectedDistrict(myDistrict.documentId);
            setAssemblies(myDistrict.assemblies || []);
          } else {
            message.warning("No district assigned to this user.");
          }
        }

        // still load coordinators for assignment dropdowns
        fetchCoordinators();
      } catch (err) {
        console.error("Failed to initialize district data", err);
      }
    };

    init();
  }, []);

  // Fetch KPI counts for the selected district
  const fetchKpis = async (districtDocId: string) => {
    try {
      const base: any = {
        "pagination[pageSize]": 1,
      };

      if (districtDocId) {
        base["filters[assembly][district][documentId][$eq]"] = districtDocId;
      }

      if (selectedAssembly) {
        base["filters[assembly][documentId][$eq]"] = selectedAssembly;
      }

      const [raised, completed] = await Promise.all([
        api.get("/locations", {
          params: { ...base, "filters[survey][state][$eq]": "Raised" },
        }),
        api.get("/locations", {
          params: { ...base, "filters[survey][state][$eq]": "Completed" },
        }),
      ]);

      setRaisedCount(raised.data.meta.pagination.total);
      setCompletedCount(completed.data.meta.pagination.total);
    } catch (err) {
      console.error("Failed to fetch KPIs", err);
    }
  };

  // When filters change, reload locations (only after district selection)
  useEffect(() => {
    if (selectedDistrict) {
      fetchLocations(1);
    }
  }, [selectedDistrict, selectedAssembly, surveyStatusFilter, sortOrder]);

  // Fetch KPIs when district or assembly changes
  useEffect(() => {
    if (selectedDistrict) {
      fetchKpis(selectedDistrict);
    }
  }, [selectedDistrict, selectedAssembly]);

  // Search filtering (client-side for simplicity)
  const filteredLocations = useMemo(() => {
    if (!searchTerm) return locations;
    const term = searchTerm.toLowerCase();
    return locations.filter(
      (loc) =>
        loc.PS_Name.toLowerCase().includes(term) ||
        loc.PS_No.toLowerCase().includes(term) ||
        loc.assembly?.Assembly_Name?.toLowerCase().includes(term) ||
        loc.assembly?.district?.district_name?.toLowerCase().includes(term),
    );
  }, [locations, searchTerm]);

  const allSelected = useMemo(() => {
    if (!filteredLocations || filteredLocations.length === 0) return false;
    return filteredLocations.every((l) =>
      selectedLocationIds.includes(l.documentId),
    );
  }, [filteredLocations, selectedLocationIds]);

  // Handle coordinator assignment
  const handleAssignCoordinator = async () => {
    // determine targets: either bulk selection or single selectedLocationId
    const targets =
      selectedLocationIds.length > 0
        ? selectedLocationIds
        : selectedLocationId
          ? [selectedLocationId]
          : [];
    if (targets.length === 0 || !selectedCoordinatorId) {
      message.error("Please select one or more locations and a coordinator");
      return;
    }

    setAssigning(true);
    try {
      // Determine selected coordinator object (could be a users-permissions user or an app-user fallback)
      const selectedCoord = coordinators.find(
        (c) => c.documentId === selectedCoordinatorId,
      );
      if (!selectedCoord) {
        message.error("Coordinator not found");
        return;
      }

      // If the coordinator entry is already a users-permissions user (we populate 'profileId' for /users results), use its documentId.
      // Otherwise (app-user fallback), try multiple strategies to find the linked users-permissions user:
      // 1) filter by profile id, 2) by app_users relation (id / documentId), 3) by email, 4) by username.
      let userDocumentId = selectedCoord.documentId;
      if (!selectedCoord.profileId) {
        let linkedUser: any = null;

        // Try lookup by profile id (recommended link)
        try {
          const byProfile = await api.get("/users", {
            params: {
              "filters[profile][id][$eq]": selectedCoord.id,
              "pagination[pageSize]": 1,
            },
          });
          linkedUser = byProfile.data.data?.[0] || null;
        } catch (err) {
          // ignore, we'll try other fallbacks
          console.warn("Lookup by profile id failed", err);
        }

        // Fallback: try to find a users-permissions user that has this app-user in its `app_users` relation (by id)
        if (!linkedUser) {
          try {
            const byAppUserId = await api.get("/users", {
              params: {
                "filters[app_users][id][$eq]": selectedCoord.id,
                "pagination[pageSize]": 1,
              },
            });
            linkedUser = byAppUserId.data.data?.[0] || null;
          } catch (err) {
            console.warn("Lookup by app_users id failed", err);
          }
        }

        // Fallback: try by app_users.documentId
        if (!linkedUser && selectedCoord.documentId) {
          try {
            const byAppUserDoc = await api.get("/users", {
              params: {
                "filters[app_users][documentId][$eq]": selectedCoord.documentId,
                "pagination[pageSize]": 1,
              },
            });
            linkedUser = byAppUserDoc.data.data?.[0] || null;
          } catch (err) {
            console.warn("Lookup by app_users.documentId failed", err);
          }
        }

        // Fallback: try by email
        if (!linkedUser && selectedCoord.email) {
          try {
            const byEmail = await api.get("/users", {
              params: {
                "filters[email][$eq]": selectedCoord.email,
                "pagination[pageSize]": 1,
              },
            });
            linkedUser = byEmail.data.data?.[0] || null;
          } catch (err) {
            console.warn("Lookup by email failed", err);
          }
        }

        // Fallback: try by username
        if (!linkedUser && selectedCoord.username) {
          try {
            const byUsername = await api.get("/users", {
              params: {
                "filters[username][$eq]": selectedCoord.username,
                "pagination[pageSize]": 1,
              },
            });
            linkedUser = byUsername.data?.[0] || null;
          } catch (err) {
            console.warn("Lookup by username failed", err);
          }
        }

        if (!linkedUser) {
          message.error(
            "No users-permissions user found for this coordinator. Please ensure a User account exists and is linked to the profile, or choose a different coordinator.",
          );
          return;
        }

        userDocumentId = linkedUser.documentId;
      }

      // Update each selected location
      for (const locId of targets) {
        await api.put(`/locations/${locId}`, {
          data: { booth_coordinator: userDocumentId },
        });
      }

      message.success("Coordinator assigned successfully!");
      setIsModalOpen(false);
      setSelectedCoordinatorId(null);
      setSelectedLocationIds([]);
      setSelectedLocationId(null);
      fetchLocations(currentPage); // Refresh current page
    } catch (err: any) {
      console.error("Failed to assign coordinator", err);
      console.error("Error details:", err.response?.data || err.message);

      const errorMsg =
        err.response?.data?.error?.message ||
        "Failed to assign coordinator. Please try again.";

      message.error(errorMsg);
    } finally {
      setAssigning(false);
    }
  };

  // Helpers for Raise Survey modal

  // Use browser geolocation to populate GPS fields

  // Selection helpers for bulk operations
  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      const ids = filteredLocations.map((l) => l.documentId);
      setSelectedLocationIds(ids);
    } else {
      setSelectedLocationIds([]);
    }
  };

  const toggleSelectOne = (docId: string, checked: boolean) => {
    setSelectedLocationIds((prev) => {
      if (checked) return [...prev, docId];
      return prev.filter((id) => id !== docId);
    });
  };

  console.log("Filtered Locations:", filteredLocations);
  // Table rendering
  const renderTable = () => (
    <div className="rounded-lg border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-blue-50">
            <tr>
              <th className="px-4 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => toggleSelectAll(e.target.checked)}
                  onClick={(e) => e.stopPropagation()}
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                PS No
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Polling Station
              </th>

              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Assembly
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                District
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Coordinator
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status & Action
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredLocations.map((loc) => {
              // Determine status using the populated `survey` relation if available
              const status = loc.survey
                ? loc.survey.state ||
                  (loc.survey.survey_date
                    ? `Raised on ${loc.survey.survey_date}`
                    : "Survey raised")
                : "Draft";

              const coordinator = loc.booth_coordinator;

              return (
                <tr key={loc.documentId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedLocationIds.includes(loc.documentId)}
                      onChange={(e) => {
                        e.stopPropagation();
                        toggleSelectOne(loc.documentId, e.target.checked);
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-gray-700">
                    {loc.PS_No}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-gray-900">
                      {loc.PS_Name}
                    </div>
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap text-gray-700">
                    {loc.assembly?.Assembly_Name || "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-gray-700">
                    {loc.assembly?.district?.district_name || "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {coordinator ? (
                      <div className="space-y-1">
                        <div className="font-medium text-gray-900">
                          {coordinator.email}
                        </div>
                        <div className="text-xs text-gray-500">
                          {coordinator.username}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLocationIds([]);
                            setSelectedLocationId(loc.documentId);
                            setSelectedCoordinatorId(coordinator.documentId);
                            setIsModalOpen(true);
                          }}
                        >
                          Change
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        className="bg-blue-400 hover:bg-blue-600"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLocationIds([]);
                          setSelectedLocationId(loc.documentId);
                          setIsModalOpen(true);
                        }}
                      >
                        <UserPlus className="w-3 h-3 mr-1" />
                        Assign Coordinator
                      </Button>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {!loc.survey?.documentId ? (
                      <Button
                        size="sm"
                        className="bg-blue-400 hover:bg-blue-600"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSurveyBoothId(loc.documentId);
                        }}
                      >
                        Raise Survey
                      </Button>
                    ) : (
                      <Badge
                        variant={status === "Draft" ? "secondary" : "default"}
                      >
                        {status}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      // disabled={!loc.survey?.documentId}
                      // onClick={(e) => {
                      //   e.stopPropagation();
                      //   if (loc.survey?.documentId)
                      //     router.push(
                      //       `/district/surveys/${loc.survey.documentId}`,
                      //     );
                      // }}
                      onClick={() => {
                        // if (!loc.survey?.documentId) {
                        //   router.push(`/district/locations/${loc.documentId}`);
                        //   return;
                        // }
                        router.push(`/district/surveys/${loc?.documentId}`);
                      }}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filteredLocations.length === 0 && !loading && (
        <div className="text-center py-8 text-gray-500">
          <p className="text-lg font-medium">No booth locations found</p>

          {surveyStatusFilter !== "all" && (
            <p className="mt-2 text-sm">
              No records match the selected survey status.
              <button
                onClick={() => setSurveyStatusFilter("all")}
                className="ml-2 text-blue-600 underline"
              >
                Clear filter
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );

  // Card view rendering
  const renderCards = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {filteredLocations.map((loc) => {
        const status = loc.survey
          ? loc.survey.state ||
            (loc.survey.survey_date
              ? `Raised on ${loc.survey.survey_date}`
              : "Survey raised")
          : "Survey Not Raised";
        const coordinator = loc.booth_coordinator;

        return (
          <Card
            key={loc.documentId}
            className="hover:shadow-lg transition-all duration-300 border-0 bg-gradient-to-br from-white to-blue-50/30 hover:scale-[1.02]"
          >
            <CardContent className="p-6">
              {/* Header Section */}
              <div className="space-y-2 mb-4">
                <div className="font-semibold text-xl text-gray-800">
                  {loc.PS_Name}
                </div>
                <div className="inline-block px-3 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                  PS No: {loc.PS_No}
                </div>
              </div>

              {/* Info Section */}
              <div className="mt-4 p-4 bg-white/60 rounded-lg space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">Assembly:</span>
                  <span className="text-gray-800 font-semibold">
                    {loc.assembly?.Assembly_Name || "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 font-medium">District:</span>
                  <span className="text-gray-800 font-semibold">
                    {loc.assembly?.district?.district_name || "—"}
                  </span>
                </div>
              </div>

              {/* Status and Coordinator Section */}
              <div className="mt-5 space-y-3">
                {/* Survey Status */}
                <div>
                  {!loc.survey?.documentId ? (
                    <Button
                      size="sm"
                      className="w-full bg-gradient-to-r from-blue-400 to-blue-600 hover:from-blue-400 hover:to-blue-700 text-white shadow-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSurveyBoothId(loc.documentId);
                      }}
                    >
                      Raise Survey
                    </Button>
                  ) : (
                    <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                      <span className="text-xs text-green-700 font-medium">
                        Status:
                      </span>
                      <Badge
                        variant={
                          status === "Survey Not Raised"
                            ? "secondary"
                            : "default"
                        }
                        className="bg-green-100 text-green-700 hover:bg-green-200 border-0"
                      >
                        {status}
                      </Badge>
                    </div>
                  )}
                </div>

                {/* Coordinator */}
                <div>
                  {coordinator ? (
                    <div className="p-3 bg-purple-50 rounded-lg">
                      <div className="text-xs text-purple-600 font-medium mb-1">
                        Coordinator
                      </div>
                      <div className="font-medium text-sm text-purple-900">
                        {coordinator.email}
                      </div>
                      <div className="text-xs text-purple-600 mt-0.5">
                        {coordinator.username}
                      </div>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      className="w-full bg-gradient-to-r from-slate-200 to-slate-300 hover:from-slate-300 hover:to-slate-400 text-black shadow-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLocationId(loc.documentId);
                        setIsModalOpen(true);
                      }}
                    >
                      Assign Coordinator
                    </Button>
                  )}
                </div>
              </div>

              {/* View Button */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-full hover:bg-blue-50 text-blue-600 hover:text-blue-700"
                  onClick={() => {
                    if (!loc.survey?.documentId) {
                      router.push(`/district/locations/${loc.documentId}`);
                      return;
                    }
                    router.push(`/district/surveys/${loc?.survey?.documentId}`);
                  }}
                >
                  <Eye className="w-4 h-4 mr-2" />
                  View Details
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {filteredLocations.length === 0 && !loading && (
        <div className="col-span-full text-center py-12">
          <div className="text-gray-400 text-lg">No booth locations found.</div>
        </div>
      )}
    </div>
  );
  // Pagination controls
  const renderPagination = () => (
    <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 sm:px-6">
      <div className="text-sm text-gray-700">
        Showing{" "}
        <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span>{" "}
        to{" "}
        <span className="font-medium">
          {Math.min(currentPage * pageSize, totalItems)}
        </span>{" "}
        of <span className="font-medium">{totalItems}</span> results
      </div>
      <div className="flex items-center space-x-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchLocations(currentPage - 1)}
          disabled={currentPage === 1}
        >
          Previous
        </Button>
        <span className="text-sm text-gray-700 min-w-[40px] text-center">
          {currentPage} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchLocations(currentPage + 1)}
          disabled={currentPage === totalPages}
        >
          Next
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Booth Locations</h1>
          <p className="text-sm text-gray-600 mt-1">
            Manage booth locations, survey status, and coordinator assignments
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      {selectedDistrict && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="border rounded-xl p-5 bg-white shadow-sm">
            <div className="text-sm text-gray-500">Total Polling Stations</div>
            <div className="text-3xl font-bold text-gray-800">{totalItems}</div>
          </div>
          {/* Raised */}
          <div className="border rounded-xl p-5 bg-white shadow-sm">
            <div className="text-sm text-gray-500">Raised</div>
            <div className="text-3xl font-bold text-blue-600">
              {raisedCount}
            </div>
          </div>
          {/* Completed */}
          <div className="border rounded-xl p-5 bg-white shadow-sm">
            <div className="text-sm text-gray-500">Completed</div>
            <div className="text-3xl font-bold text-green-600">
              {completedCount}
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative flex-grow max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search by booth name, PS number, assembly, or district..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-10"
          />
        </div>

        <Select
          value={sortOrder}
          onChange={(val) => {
            setSortOrder(val);
            setCurrentPage(1);
          }}
          style={{ width: 200 }}
        >
          <Select.Option value="latest">Latest Updated</Select.Option>
          <Select.Option value="ps_asc">PS No ↑ (Ascending)</Select.Option>
          <Select.Option value="ps_desc">PS No ↓ (Descending)</Select.Option>
        </Select>

        <Select
          placeholder="Filter by District"
          value={selectedDistrict}
          onChange={(val) => {
            setSelectedDistrict(val);
            setSelectedAssembly(undefined);
            setCurrentPage(1);
          }}
          style={{ width: 200 }}
        >
          {districts.map((d) => (
            <Select.Option key={d.documentId} value={d.documentId}>
              {d.district_name}
            </Select.Option>
          ))}
        </Select>

        <Select
          placeholder="Filter by Assembly"
          value={selectedAssembly}
          disabled={!selectedDistrict}
          allowClear
          onChange={(val) => {
            setSelectedAssembly(val);
            setCurrentPage(1);
          }}
          style={{ width: 200 }}
        >
          {assemblies.map((a) => (
            <Select.Option key={a.documentId} value={a.documentId}>
              {a.Assembly_Name}
            </Select.Option>
          ))}
        </Select>

        <Select
          placeholder="Survey Status"
          value={surveyStatusFilter === "all" ? undefined : surveyStatusFilter}
          onChange={(val) => {
            if (!val) {
              setSurveyStatusFilter("all"); // reset
            } else {
              setSurveyStatusFilter(val);
            }
            setCurrentPage(1);
          }}
          allowClear
          style={{ width: 180 }}
        >
          <Select.Option value="Raised">Raised</Select.Option>
          <Select.Option value="Completed">Completed</Select.Option>
        </Select>

        <div className="flex items-center space-x-2">
          <Button
            variant={selectedLocationIds.length > 0 ? "default" : "outline"}
            size="sm"
            onClick={() => {
              if (selectedLocationIds.length === 0)
                return message.info("Select locations first");
              setSelectedLocationId(null);
              setIsModalOpen(true);
            }}
            disabled={selectedLocationIds.length === 0}
          >
            <UserPlus className="w-4 h-4 mr-1" /> Bulk Assign
          </Button>
          <Button
            variant={viewMode === "table" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("table")}
          >
            <TableIcon className="w-4 h-4" />
          </Button>
          <Button
            variant={viewMode === "card" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("card")}
          >
            <Grid className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-white rounded-xl border border-gray-200 shadow-sm"
      >
        {loading ? (
          <div className="p-6 space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : viewMode === "table" ? (
          renderTable()
        ) : (
          renderCards()
        )}

        {!loading && totalItems > 0 && renderPagination()}
      </motion.div>

      {/* Coordinator Assignment Modal */}
      <Modal
        title="Assign Coordinator"
        open={isModalOpen}
        onOk={handleAssignCoordinator}
        onCancel={() => {
          setIsModalOpen(false);
          setSelectedCoordinatorId(null);
        }}
        confirmLoading={assigning}
        okText="Assign"
        cancelText="Cancel"
      >
        <div className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">
            {selectedLocationIds.length > 0
              ? `Select a coordinator to assign to ${selectedLocationIds.length} selected locations:`
              : `Select a coordinator to assign to this booth location:`}
          </p>
          <Select
            style={{ width: "100%" }}
            placeholder="Select coordinator"
            value={selectedCoordinatorId || undefined}
            onChange={setSelectedCoordinatorId}
            showSearch
            filterOption={(input, option) => {
              const label = option?.children?.toString().toLowerCase() || "";
              const email = option?.email?.toLowerCase() || "";
              return (
                label.includes(input.toLowerCase()) ||
                email.includes(input.toLowerCase())
              );
            }}
            // Pass email into option so filterOption can access it
            optionFilterProp="children"
          >
            {coordinators.map((coord) => (
              <Select.Option
                key={coord.documentId}
                value={coord.documentId}
                email={coord.email} // 👈 Add email here
              >
                {coord.Full_Name} {coord.email ? `(${coord.email})` : ""}
              </Select.Option>
            ))}
          </Select>

          <Button
            type="dashed"
            block
            className="mt-3"
            onClick={() => setCreateModalOpen(true)}
          >
            + Create New Coordinator
          </Button>

          {/* {selectedCoordinatorId && (
            <div className="mt-3 p-3 bg-blue-50 rounded-md">
              <p className="text-sm font-medium text-blue-800">Note:</p>
              <p className="text-xs text-blue-700 mt-1">
                This will replace any existing coordinator assigned to this booth location.
              </p>
            </div>
          )} */}
        </div>
      </Modal>

      {/* Raise Survey Modal */}
      {surveyBoothId && (
        <SurveyModal
          userId={userId}
          open={true}
          boothDocumentId={surveyBoothId}
          onClose={() => setSurveyBoothId(null)}
          onSuccess={() => {
            fetchLocations(currentPage);
            fetchKpis(selectedDistrict!);
          }}
        />
      )}

      <CreateCoordinatorModal
        open={createModalOpen}
        role={user?.role?.type || ""}
        onClose={() => setCreateModalOpen(false)}
        onCreated={() => {
          setCreateModalOpen(false);
          fetchCoordinators(); // ← this loads proper data from backend
        }}
      />
    </div>
  );
}
