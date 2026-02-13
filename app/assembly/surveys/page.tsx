"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { Input, Pagination, Modal, Button, message, Select, Empty } from "antd";
import bpi from "@/lib/bpi";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import SurveyModal from "@/components/survey/Surveymodal";
import CreateCoordinatorModal from "@/components/coordinator/Createcoordinator";
import Link from "next/link";

const Page = () => {
  const [user, setUser] = useState<any>(null);
  const [assembly, setAssembly] = useState<any>(null);
  const [locations, setLocations] = useState<any[]>([]);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [searchPSNo, setSearchPSNo] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [surveyBoothId, setSurveyBoothId] = useState<string | null>(null);

  // Assign coordinator modal state
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [assigningLocation, setAssigningLocation] = useState<any | null>(null);
  const [eligibleCoordinators, setEligibleCoordinators] = useState<any[]>([]);
  const [selectedCoordinator, setSelectedCoordinator] = useState<any | null>(
    null,
  );
  const [assignLoading, setAssignLoading] = useState(false);
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([]);
  const [quickSelectModal, setQuickSelectModal] = useState(false);
  const [quickSelectSearch, setQuickSelectSearch] = useState<string>("");
  const [createCoordinatorOpen, setCreateCoordinatorOpen] = useState(false);

  // KPI counts
  const [raisedCount, setRaisedCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [sortOrder, setSortOrder] = useState<
    "latest" | "psno_asc" | "psno_desc"
  >("latest");

  // Filter
  const [surveyStatusFilter, setSurveyStatusFilter] = useState<
    "all" | "Raised" | "Completed"
  >("all");

  const baseurl = process.env.NEXT_PUBLIC_API_URL;

  const router = useRouter();

  // KPI counts are now fetched via fetchKpis() in the useEffect below

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          setError("No token found. Please log in again.");
          setLoading(false);
          return;
        }

        // 1️⃣ Fetch the logged-in user
        const userRes = await axios.get(`${baseurl}/users/me?populate=*`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        console.log("🟢 Fetched logged-in user data:", userRes.data);

        // ✅ CORRECT - user data is directly in .data
        const currentUser = userRes.data;
        setUser(currentUser);

        // Get assembly from user's assemblies relation
        const userAssemblyNo = currentUser?.assemblies?.[0]?.Assembly_No;

        if (!userAssemblyNo) {
          setError("No Assembly assigned to this user.");
          setLoading(false);
          return;
        }

        const assemblyRes = await api.get("/assemblies", {
          params: {
            "filters[Assembly_No][$eq]": userAssemblyNo,
            "populate[district]": true,
          },
        });

        const matchedAssembly = assemblyRes.data.data?.[0];

        if (!matchedAssembly) {
          setError("No assembly found for this Assembly_No.");
          return;
        }

        setAssembly(matchedAssembly);

        console.log("🟢 Logged-in user's Assembly_No:", userAssemblyNo);

        // 3️⃣ Fetch all assemblies with locations and coordinator.profile and assembly.district populated

        // Fetch surveys for this assembly and map by booth.documentId for quick lookup
        try {
        } catch (err) {
          console.warn("Could not fetch surveys for assembly", err);
        }
      } catch (err: any) {
        console.error("❌ Error fetching data:", err);
        setError("Failed to fetch assembly or user data.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const fetchLocationsForAssembly = async (
    assemblyDocId: string,
    page = currentPage,
    size = pageSize,
  ) => {
    setLoading(true);
    try {
      const params: any = {
        "filters[assembly][documentId][$eq]": assemblyDocId,

        // ✅ SERVER PAGINATION
        "pagination[page]": page,
        "pagination[pageSize]": size,

        // sort: "PS_No:asc",

        // populate
        "populate[survey][fields][0]": "state",
        "populate[survey][fields][2]": "documentId",
        "populate[survey][populate][raised_by][fields][0]": "documentId",

        "populate[survey][fields][1]": "survey_date",

        "populate[booth_coordinator][fields][0]": "username",
        "populate[booth_coordinator][fields][1]": "email",
        "populate[booth_coordinator][populate][profile][fields][0]":
          "Full_Name",

        "populate[assembly][fields][0]": "Assembly_Name",
        "populate[assembly][populate][district][fields][0]": "district_name",
      };

      // params["sort"] = "updatedAt:desc";
      if (sortOrder === "latest") {
        params["sort"] = "updatedAt:desc";
      } else if (sortOrder === "psno_asc") {
        params["sort"] = "PS_No:asc";
      } else if (sortOrder === "psno_desc") {
        params["sort"] = "PS_No:desc";
      }

      // ✅ SERVER-SIDE SEARCH
      if (searchPSNo) {
        params["filters[$or][0][PS_No][$containsi]"] = searchPSNo;
        params["filters[$or][1][PS_Name][$containsi]"] = searchPSNo;
      }

      // ✅ SERVER-SIDE SURVEY FILTER
      if (surveyStatusFilter !== "all") {
        params["filters[survey][state][$eq]"] = surveyStatusFilter;
      }

      const res = await api.get("/locations", { params });

      setLocations(res.data.data || []);
      setTotalCount(res.data.meta.pagination.total);
    } catch (err) {
      console.error("Failed to fetch locations", err);
      setError("Failed to load locations");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsCompleted = async (surveyDocumentId: string) => {
    try {
      await api.put(`/surveys/${surveyDocumentId}`, {
        data: {
          state: "Completed",
        },
      });

      message.success("Survey marked as completed");

      await reloadAssemblyAndSurveys(); // refresh table + KPIs
    } catch (err: any) {
      console.error("Failed to mark completed", err);
      message.error(
        err?.response?.data?.error?.message ||
          "Failed to mark survey as completed",
      );
    }
  };

  const fetchKpis = async (assemblyDocId: string) => {
    const base = {
      "filters[assembly][documentId][$eq]": assemblyDocId,
      "pagination[pageSize]": 1,
    };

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
  };

  // Fetch table data
  useEffect(() => {
    if (!assembly?.documentId) return;
    fetchLocationsForAssembly(assembly.documentId, currentPage, pageSize);
  }, [
    assembly,
    currentPage,
    pageSize,
    searchPSNo,
    surveyStatusFilter,
    sortOrder,
  ]);

  // Fetch KPIs once
  useEffect(() => {
    if (!assembly?.documentId) return;
    fetchKpis(assembly.documentId);
  }, [assembly]);

  const fetchEligibleCoordinators = async () => {
    if (!user?.documentId) return;

    try {
      // 1️⃣ app_users created by logged-in user
      const appUsersRes = await api.get("/app-users", {
        params: {
          populate: "user",
          "filters[createdby][documentId][$eq]": user.documentId,
          "pagination[pageSize]": 1000,
        },
      });

      const appUsers = appUsersRes.data.data || [];

      // 2️⃣ linked user IDs
      const linkedUserIds = appUsers
        .map((au: any) => au.user?.id)
        .filter(Boolean);

      if (!linkedUserIds.length) {
        setEligibleCoordinators([]);
        return;
      }

      // 3️⃣ fetch all users with roles
      const usersRes = await api.get("/users", {
        params: {
          populate: "role",
          "pagination[pageSize]": 1000,
        },
      });

      const allUsers = usersRes.data || [];

      // 4️⃣ booth coordinators only
      const boothUsers = allUsers.filter(
        (u: any) =>
          linkedUserIds.includes(u.id) && u.role?.type === "booth_coordinator",
      );

      // 5️⃣ map back to app_users
      const boothCoordinators = appUsers.filter((au: any) =>
        boothUsers.some((u: any) => u.id === au.user?.id),
      );

      console.log("✅ Booth coordinators:", boothCoordinators);
      setEligibleCoordinators(boothCoordinators);
    } catch (err) {
      console.error("Failed to load booth coordinators", err);
      setEligibleCoordinators([]);
    }
  };

  // Replace your fetchEligibleCoordinators useEffect with this:
  useEffect(() => {
    fetchEligibleCoordinators();
  }, [user?.documentId]);

  // Helper: reload locations and surveys for current assembly
  const reloadAssemblyAndSurveys = async () => {
    if (!assembly?.documentId) return;

    await fetchLocationsForAssembly(assembly.documentId, currentPage, pageSize);

    await fetchKpis(assembly.documentId);
  };

  // No longer needed: findUserByEmail

  // Assign the found user as booth coordinator for the selected location
  const handleConfirmAssign = async () => {
    if (!selectedCoordinator) {
      return message.warning("Select a coordinator first");
    }

    const coordinatorDocId = selectedCoordinator?.user?.documentId;

    if (!coordinatorDocId) {
      return message.error("Selected coordinator has no linked user");
    }

    const targetIds = assigningLocation
      ? [assigningLocation.documentId]
      : selectedLocationIds;

    if (!targetIds || targetIds.length === 0) {
      return message.warning("Select at least one location to assign");
    }

    setAssignLoading(true);
    try {
      for (const id of targetIds) {
        await api.put(`/locations/${id}`, {
          data: {
            booth_coordinator: coordinatorDocId,
          },
        });
      }

      message.success("Coordinator assigned successfully");

      setAssignModalVisible(false);
      setAssigningLocation(null);
      setSelectedCoordinator(null);
      setSelectedLocationIds([]);

      await reloadAssemblyAndSurveys();
    } catch (err: any) {
      console.error("Error assigning coordinator", err);
      message.error(
        err?.response?.data?.error?.message ||
          err?.message ||
          "Assignment failed",
      );
    } finally {
      setAssignLoading(false);
    }
  };

  if (loading)
    return (
      <div className="flex h-[calc(100vh-200px)] items-center justify-center text-gray-500">
        Loading data...
      </div>
    );

  if (error)
    return (
      <div className="flex h-screen items-center justify-center text-red-600 font-medium">
        {error}
      </div>
    );

  if (!assembly)
    return (
      <div className="flex h-screen items-center justify-center text-gray-500">
        No assembly data available.
      </div>
    );

  // Computed variables for filtering and selection

  const toggleSelectOne = (id: string) => {
    setSelectedLocationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = (visibleIds: string[]) => {
    const allSelected = visibleIds.every((id) =>
      selectedLocationIds.includes(id),
    );
    if (allSelected) setSelectedLocationIds((_) => []);
    else setSelectedLocationIds(visibleIds.slice());
  };

  const addAllFilteredToSelection = () => {
    const filteredIds = locations.map((l: any) => l.documentId);
    const newSelected = Array.from(
      new Set([...selectedLocationIds, ...filteredIds]),
    );
    setSelectedLocationIds(newSelected);
    message.success(`Added ${filteredIds.length} locations to selection`);
  };

  const confirmMarkCompleted = (surveyDocumentId: string) => {
    Modal.confirm({
      title: "Mark Survey as Completed?",
      content: "Are you sure you want to complete this survey?",
      okText: "Yes, Complete",
      cancelText: "Cancel",
      okButtonProps: {
        style: { backgroundColor: "#16a34a" }, // green
      },
      onOk: async () => {
        await handleMarkAsCompleted(surveyDocumentId);
      },
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 ">
      <div className="w-full mx-auto bg-white shadow-xl rounded-xl p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
          <div className="border rounded-xl p-5 bg-white shadow-sm">
            <div className="text-sm text-gray-500">Total Polling Stations</div>
            <div className="text-3xl font-bold text-gray-800">{totalCount}</div>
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

        <h2 className="text-2xl font-bold text-gray-800 mb-4">
          {user?.Full_Name} — {assembly?.Assembly_Name || "—"} (
          {assembly?.State || "—"})
        </h2>

        {surveyStatusFilter !== "all" && (
          <div className="mb-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm bg-blue-50 text-blue-700">
              Filter: {surveyStatusFilter}
              <button
                onClick={() => setSurveyStatusFilter("all")}
                className="text-blue-600 hover:text-blue-900"
              >
                ✕
              </button>
            </span>
          </div>
        )}

        <div className="overflow-x-auto border rounded-lg">
          {/* Search input */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 flex-1">
                <Input
                  placeholder={`Search by PS Number or Booth Name (showing ${locations.length})`}
                  value={searchPSNo}
                  onChange={(e) => {
                    setSearchPSNo(e.target.value || "");
                    setCurrentPage(1);
                  }}
                  style={{ width: 320 }}
                  allowClear
                />

                <Select
                  value={sortOrder}
                  onChange={(value) => {
                    setSortOrder(value);
                    setCurrentPage(1);
                  }}
                  style={{ width: 180 }}
                >
                  <Select.Option value="latest">Latest Updated</Select.Option>
                  <Select.Option value="psno_asc">
                    PS No ↑ (Ascending)
                  </Select.Option>
                  <Select.Option value="psno_desc">
                    PS No ↓ (Descending)
                  </Select.Option>
                </Select>

                <Select
                  placeholder="Survey Status"
                  value={
                    surveyStatusFilter === "all"
                      ? undefined
                      : surveyStatusFilter
                  }
                  onChange={(value) => {
                    if (!value) {
                      setSurveyStatusFilter("all"); // 🔥 reset properly
                    } else {
                      setSurveyStatusFilter(value);
                    }
                    setCurrentPage(1);
                  }}
                  allowClear
                  style={{ width: 180 }}
                >
                  <Select.Option value="Raised">Raised</Select.Option>
                  <Select.Option value="Completed">Completed</Select.Option>
                </Select>

                <Button type="dashed" onClick={addAllFilteredToSelection}>
                  + Add All{" "}
                  {locations.length > 0 ? `(${locations.length})` : ""}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-blue-600">
                  Selected: {selectedLocationIds.length} / {locations.length}
                </span>
                {/* <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuickSelectModal(true);
                  }}
                  type="dashed"
                >
                  Quick Select
                </Button> */}
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (selectedLocationIds.length === 0) {
                      message.warning(
                        "Select at least one location to bulk assign",
                      );
                      return;
                    }
                    setAssigningLocation(null);
                    setSelectedCoordinator(null);
                    setAssignModalVisible(true);
                  }}
                  type="primary"
                >
                  Bulk Assign ({selectedLocationIds.length})
                </Button>
              </div>
            </div>
            {selectedLocationIds.length > 0 && (
              <div className="flex items-center gap-2 text-sm bg-blue-50 p-2 rounded">
                <span className="font-medium">
                  {selectedLocationIds.length} location(s) selected
                </span>
                <button
                  onClick={() => setSelectedLocationIds([])}
                  className="text-xs text-red-600 hover:text-red-800 underline"
                >
                  Clear selection
                </button>
              </div>
            )}
          </div>
          <table className="min-w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gradient-to-b from-blue-50 to-blue-50 text-gray-800 font-semibold text-left">
                <th className="px-4 py-2">
                  <input
                    type="checkbox"
                    checked={
                      locations.length > 0 &&
                      locations.every((l: any) =>
                        selectedLocationIds.includes(l.documentId),
                      )
                    }
                    onChange={() =>
                      toggleSelectAll(locations.map((l: any) => l.documentId))
                    }
                  />
                </th>
                <th
                  className="px-4 py-2 cursor-pointer select-none"
                  onClick={(e) => {
                    e.stopPropagation();

                    if (sortOrder === "psno_asc") {
                      setSortOrder("psno_desc");
                    } else {
                      setSortOrder("psno_asc");
                    }

                    setCurrentPage(1);
                  }}
                >
                  <div className="flex items-center gap-1">
                    PS No
                    {/* Sort indicator */}
                    {sortOrder === "psno_asc" && (
                      <span className="text-xs text-blue-600">▲</span>
                    )}
                    {sortOrder === "psno_desc" && (
                      <span className="text-xs text-blue-600">▼</span>
                    )}
                  </div>
                </th>

                <th className="px-4 py-2">Polling Station</th>
                <th className="px-4 py-2">Assembly</th>
                <th className="px-4 py-2">District</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Coordinator</th>
              </tr>
            </thead>
            <tbody>
              {locations.length > 0 ? (
                locations.map((loc: any, idx: number) => (
                  <tr
                    key={loc.documentId || idx}
                    className="border-b  hover:bg-gray-50"
                  >
                    <td className="px-4 py-2">
                      <input
                        type="checkbox"
                        checked={selectedLocationIds.includes(loc.documentId)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelectOne(loc.documentId)}
                      />
                    </td>
                    <td className="px-4 py-2">{loc.PS_No}</td>

                    <Link href={`/assembly/surveys/${loc.documentId}`}>
                      <td
                        className="px-4 py-2 font-medium cursor-pointer text-blue-600 hover:underline"
                        // onClick={() => {
                        //   // if (!loc.survey?.documentId) {
                        //   //   message.warning("Survey not raised yet");
                        //   //   return;
                        //   // }
                        //   router.push(`/assembly/surveys/${loc?.documentId}`);
                        // }}
                      >
                        {loc.PS_Name}
                      </td>
                    </Link>
                    <td className="px-4 py-2">
                      {loc.assembly?.Assembly_Name || "—"}
                    </td>
                    <td className="px-4 py-2">
                      {loc.assembly?.district?.district_name || "—"}
                    </td>

                    <td className="px-4 py-2">
                      {!loc.survey?.documentId ? (
                        <Button
                          size="sm"
                          className="bg-blue-500 hover:bg-blue-600 text-white"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSurveyBoothId(loc.documentId);
                          }}
                        >
                          Raise Survey
                        </Button>
                      ) : loc.survey.state === "Raised" ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-blue-600 font-medium">
                            Raised
                          </span>

                          {/* ✅ Only show if NOT raised by logged-in user */}
                          {loc.survey.raised_by?.documentId !==
                            user?.documentId && (
                            <Button
                              size="small"
                              className="bg-green-600 hover:bg-green-700 text-white"
                              onClick={(e) => {
                                e.stopPropagation();
                                confirmMarkCompleted(loc.survey.documentId);
                              }}
                            >
                              Mark as Completed
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-green-600 font-semibold">
                          Completed
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-2">
                      {loc.booth_coordinator ? (
                        <div className="flex items-center gap-2">
                          <div className="text-sm">
                            <div className="font-medium">
                              {loc.booth_coordinator.profile?.Full_Name ||
                                loc.booth_coordinator.username ||
                                "Coordinator"}
                            </div>
                            <div className="text-xs text-gray-600">
                              {loc.booth_coordinator.email}
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setAssigningLocation(loc);
                              setSelectedCoordinator(null);
                              setAssignModalVisible(true);
                            }}
                            className="text-xs px-2 py-1 bg-yellow-100 rounded"
                          >
                            Change
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setAssigningLocation(loc);
                            setSelectedCoordinator(null);
                            setAssignModalVisible(true);
                          }}
                          className="text-sm px-3 py-1 bg-blue-600 text-white rounded"
                        >
                          Assign coordinator
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center">
                    <Empty
                      description={
                        surveyStatusFilter !== "all"
                          ? "No records match the selected filter"
                          : "No data"
                      }
                    >
                      {surveyStatusFilter !== "all" && (
                        <Button
                          type="primary"
                          onClick={() => setSurveyStatusFilter("all")}
                          size="small"
                        >
                          Clear filter
                        </Button>
                      )}
                    </Empty>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {/* Pagination */}
          <div className="p-4 flex justify-end">
            <Pagination
              current={currentPage}
              pageSize={pageSize}
              total={totalCount}
              showSizeChanger
              showQuickJumper
              onChange={(page, size) => {
                setCurrentPage(page);
                if (size && size !== pageSize) {
                  setPageSize(size);
                  setCurrentPage(1);
                }
              }}
            />
          </div>
        </div>

        <Modal
          open={assignModalVisible}
          title={
            assigningLocation
              ? `Assign Coordinator — ${assigningLocation.PS_Name || assigningLocation.documentId}`
              : `Assign Coordinator to ${selectedLocationIds.length} Location${selectedLocationIds.length !== 1 ? "s" : ""}`
          }
          onCancel={() => {
            setAssignModalVisible(false);
            setAssigningLocation(null);
            setSelectedCoordinator(null);
          }}
          okText="Assign"
          onOk={handleConfirmAssign}
          confirmLoading={assignLoading}
        >
          <div className="space-y-3">
            {eligibleCoordinators.length === 0 && (
              <Empty description="No booth coordinators found">
                <Button
                  type="primary"
                  onClick={() => setCreateCoordinatorOpen(true)}
                >
                  + Create Coordinator
                </Button>
              </Empty>
            )}

            {eligibleCoordinators.length > 0 && (
              <>
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select booth coordinator"
                  value={selectedCoordinator?.documentId || undefined}
                  onChange={(value) => {
                    const selected = eligibleCoordinators.find(
                      (c) => c.documentId === value,
                    );
                    setSelectedCoordinator(selected || null);
                  }}
                  showSearch
                  optionFilterProp="searchValue"
                >
                  {eligibleCoordinators.map((coord: any) => (
                    <Select.Option
                      key={coord.documentId}
                      value={coord.documentId}
                      searchValue={`${coord.Full_Name} ${coord.user?.email || ""}`} // 👈 searchable
                    >
                      {coord.Full_Name}{" "}
                      {coord.user?.email ? `(${coord.user.email})` : ""}
                    </Select.Option>
                  ))}
                </Select>

                <Button
                  type="link"
                  onClick={() => setCreateCoordinatorOpen(true)}
                >
                  + Create new coordinator
                </Button>
              </>
            )}

            {selectedCoordinator && (
              <div className="p-2 border rounded">
                <div className="font-medium">
                  {selectedCoordinator.Full_Name}
                </div>
                <div className="text-sm text-gray-600">
                  {selectedCoordinator.user?.email}
                </div>
              </div>
            )}
          </div>
        </Modal>
      </div>

      {surveyBoothId && (
        <SurveyModal
          open={true}
          boothDocumentId={surveyBoothId}
          onClose={() => setSurveyBoothId(null)}
          onSuccess={async () => {
            await reloadAssemblyAndSurveys();
            setSurveyBoothId(null);
          }}
          userId={user?.documentId}
        />
      )}

      <CreateCoordinatorModal
        role={user?.role?.type}
        open={createCoordinatorOpen}
        onClose={() => setCreateCoordinatorOpen(false)}
        onCreated={() => {
          // 1️⃣ Add to coordinator list
          fetchEligibleCoordinators();

          // 3️⃣ Close create modal
          setCreateCoordinatorOpen(false);

          message.success("Coordinator created and selected");
        }}
      />
    </div>
  );
};

export default Page;
