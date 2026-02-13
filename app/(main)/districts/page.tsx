"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spin, Select, message, Modal, Skeleton, Input } from "antd";
import { useRouter } from "next/navigation";
import bpi from "@/lib/api";
import { Eye, Search, UserMinus, UserPlus } from "lucide-react";
import Link from "next/link";

const { Option } = Select;

export default function DistrictsPage() {
  const [districts, setDistricts] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]); // All eligible district coordinators
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingTable, setLoadingTable] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const router = useRouter();

  // Modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState<any>(null);
  const [selectedUser, setSelectedUser] = useState<number | null>(null);

  // 🔹 Fetch districts and users
  const fetchData = async () => {
    try {
      setLoadingTable(true);
      // const [districtRes, userRes] = await Promise.all([
      //   bpi.get(
      //     "/districts?populate[district_coordinator][populate][profile]=true",
      //   ),
      //   bpi.get(
      //     "/users?filters[role][name][$eq]=District Coordinator&populate[profile]=true",
      //   ),
      // ]);

      const [districtRes, userRes] = await Promise.all([
        bpi.get(
          "/districts?populate[district_coordinator][populate][profile]=true&sort=updatedAt:desc",
        ),
        bpi.get(
          "/users?filters[role][name][$eq]=District Coordinator&populate[profile]=true&sort=updatedAt:desc",
        ),
      ]);

      // Normalize districts to a flat shape: ensure district_coordinator is an object with id, email, profile
      const rawDistricts = districtRes.data.data || [];
      const normalizedDistricts = rawDistricts.map((d: any) => {
        const attrs = d?.attributes ?? d;
        const rawCoord =
          attrs?.district_coordinator?.data ??
          attrs?.district_coordinator ??
          null;
        const coordAttrs = rawCoord?.attributes ?? rawCoord ?? null;
        const coordProfile =
          coordAttrs?.profile?.data?.attributes ??
          coordAttrs?.profile ??
          coordAttrs?.profile?.attributes ??
          null;
        const coordinator = rawCoord
          ? {
              id: rawCoord.id ?? coordAttrs?.id,
              documentId: coordAttrs?.documentId ?? rawCoord?.documentId,
              email: coordAttrs?.email ?? rawCoord?.email,
              username: coordAttrs?.username ?? rawCoord?.username,
              profile: coordProfile ?? null,
              ...coordAttrs,
            }
          : null;

        return {
          id: d.id ?? attrs.id,
          documentId: attrs.documentId ?? attrs.document_id ?? attrs.documentId,
          district_name:
            attrs.district_name ?? attrs.name ?? attrs.district_name,
          state: attrs.state ?? attrs.State,
          district_coordinator: coordinator,
          ...attrs,
        };
      });

      // Normalize users to a flat shape: ensure profile is at .profile
      // Normalize users to a flat shape: ensure profile is at .profile
      const rawUsers = Array.isArray(userRes.data)
        ? userRes.data
        : userRes.data?.data || [];

      const normalizedUsers = rawUsers.map((u: any) => {
        const attrs = u?.attributes ?? u;

        const profile =
          attrs?.profile?.data?.attributes ??
          attrs?.profile ??
          attrs?.profile?.attributes ??
          null;

        return {
          id: u.id ?? attrs?.id,
          username: attrs?.username,
          email: attrs?.email,
          profile,
        };
      });

      setAllUsers(normalizedUsers);

      setDistricts(normalizedDistricts);
    } catch (err) {
      console.error("Error fetching data:", err);
      message.error("Failed to load data");
    } finally {
      setLoadingTable(false);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoadingInitial(true);
      await fetchData();
      setLoadingInitial(false);
    };
    loadData();
  }, []);

  // 🔹 Filter districts based on search
  const filteredDistricts = districts.filter((d) =>
    d.district_name?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // 🔹 Get available users for a given district (exclude already assigned to any district)
  // const getAvailableUsers = (currentCoordinatorId: number | null) => {
  //   return allUsers.filter((u) => {
  //     const assignedDistricts = u.districts || [];

  //     // user not assigned anywhere → allow
  //     if (assignedDistricts.length === 0) return true;

  //     // user is already assigned to THIS district → allow (edit case)
  //     if (currentCoordinatorId && u.id === currentCoordinatorId) {
  //       return true;
  //     }

  //     // otherwise user is assigned somewhere else → block
  //     return false;
  //   });
  // };

  const getAvailableUsers = () => {
    return allUsers;
  };

  // 🔹 Assign or Change Coordinator
  const handleAssignCoordinator = async () => {
    if (!selectedDistrict || selectedUser === null) {
      message.warning("Please select a coordinator");
      return;
    }

    try {
      await bpi.put(`/districts/${selectedDistrict.documentId}`, {
        data: {
          district_coordinator: selectedUser,
        },
      });

      message.success("Coordinator assigned successfully");
      setAssignModalOpen(false);
      setSelectedDistrict(null);
      setSelectedUser(null);
      fetchData(); // refresh
    } catch (err) {
      console.error(err);
      message.error("Failed to assign coordinator");
    }
  };

  // 🔹 Remove Coordinator
  const handleRemoveCoordinator = async (districtId: string) => {
    try {
      await bpi.put(`/districts/${districtId}`, {
        data: {
          district_coordinator: null,
        },
      });
      message.success("Coordinator removed");
      fetchData();
    } catch (err) {
      console.error(err);
      message.error("Failed to remove coordinator");
    }
  };

  if (loadingInitial) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="w-full max-w-7xl mx-auto bg-white shadow-lg rounded-2xl p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <h2 className="text-2xl font-semibold text-gray-800">
            Districts & Coordinators
          </h2>
          <Input
            prefix={<Search className="w-4 h-4 text-gray-400" />}
            placeholder="Search districts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: 300 }}
          />
        </div>

        <div className="overflow-x-auto border rounded-lg">
          <table className="min-w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gradient-to-b from-blue-50 to-blue-50 text-gray-800 font-semibold text-left">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">District Name</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Coordinator</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loadingTable ? (
                [...Array(5)].map((_, i) => (
                  <tr key={`skeleton-${i}`} className="border-b">
                    <td className="px-4 py-3">
                      <Skeleton active paragraph={{ rows: 0 }} />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton active paragraph={{ rows: 0 }} />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton active paragraph={{ rows: 0 }} />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton active paragraph={{ rows: 1 }} />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton active paragraph={{ rows: 0 }} />
                    </td>
                  </tr>
                ))
              ) : filteredDistricts.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-gray-500"
                  >
                    No districts found.
                  </td>
                </tr>
              ) : (
                filteredDistricts.map((d, index) => (
                  <tr
                    key={d.id}
                    className="border-b hover:bg-gradient-to-b hover:from-blue-50 hover:to-blue-50"
                  >
                    <td className="px-4 py-3">{index + 1}</td>
                    <td className="px-4 py-3 font-medium">{d.district_name}</td>
                    <td className="px-4 py-3">{d.state || "—"}</td>
                    <td className="px-4 py-3">
                      {d.district_coordinator?.profile?.Full_Name ? (
                        <>
                          <div className="font-medium">
                            {d.district_coordinator.profile.Full_Name}
                          </div>
                          <div className="text-xs text-gray-500">
                            {d.district_coordinator.email}
                          </div>
                          <div className="text-xs text-gray-500">
                            {d.district_coordinator.profile.Phone_Number || "—"}
                          </div>
                        </>
                      ) : (
                        <span className="text-gray-400 italic">
                          Not assigned
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 flex flex-wrap gap-2">
                      {/* Assign / Change */}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedDistrict(d);
                          setSelectedUser(d.district_coordinator?.id || null);
                          setAssignModalOpen(true);
                        }}
                        className="flex items-center gap-1"
                      >
                        {d.district_coordinator ? (
                          <UserPlus className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        {d.district_coordinator ? "Change" : "Assign"}
                      </Button>

                      {/* Remove (only if assigned) */}
                      {/* {d.district_coordinator && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleRemoveCoordinator(d.documentId)}
                          className="flex items-center gap-1 bg-red-500 hover:bg-red-600 text-white"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          Remove
                        </Button>
                      )} */}

                      {/* View Assemblies */}
                      <Link href={`/districts/${d.documentId}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Coordinator Modal */}
      <Modal
        title={
          <span>
            {selectedDistrict?.district_coordinator
              ? "Change Coordinator"
              : "Assign Coordinator"}{" "}
            — {selectedDistrict?.district_name}
          </span>
        }
        open={assignModalOpen}
        onCancel={() => {
          setAssignModalOpen(false);
          setSelectedDistrict(null);
          setSelectedUser(null);
        }}
        onOk={handleAssignCoordinator}
        okText={selectedDistrict?.district_coordinator ? "Update" : "Assign"}
        cancelText="Cancel"
        okButtonProps={{ disabled: selectedUser === null }}
      >
        <Select
          className="h-12"
          style={{ width: "100%" }}
          placeholder="Select a District Coordinator"
          value={selectedUser}
          onChange={(val) => setSelectedUser(val)}
          showSearch
          allowClear
          filterOption={(input, option) => {
            const user = allUsers.find((u) => u.id === option?.value);
            if (!user) return false;

            const name = user.profile?.Full_Name || user.username || "";
            const email = user.email || "";

            return (
              name.toLowerCase().includes(input.toLowerCase()) ||
              email.toLowerCase().includes(input.toLowerCase())
            );
          }}
        >
          {getAvailableUsers().map((u) => (
            <Option key={u.id} value={u.id}>
              <div className="flex flex-col">
                <span className="font-medium">
                  {u.profile?.Full_Name || u.username}
                </span>
                <span className="text-xs text-gray-500">{u.email}</span>
              </div>
            </Option>
          ))}
        </Select>
        {selectedDistrict?.district_coordinator && (
          <p className="mt-2 text-sm text-gray-500">
            Current coordinator will be replaced.
          </p>
        )}
      </Modal>
    </div>
  );
}
